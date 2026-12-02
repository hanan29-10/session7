import bcrypt from 'bcryptjs';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { createTokenPair, verifyRefreshToken, hashToken } from '../lib/token.js';
import type { Role } from '../types/auth.js';

export class DuplicateAccountError extends Error { constructor() { super('An account with this email already exists.'); } }
export class InvalidCredentialsError extends Error { constructor() { super('Invalid email or password.'); } }
export class InvalidSetupTokenError extends Error { constructor() { super('Invalid or expired setup token.'); } }
const legacyPlaceholder = '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinval';

export async function issueCredentialSetup(userId: number) {
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { id: true, isActive: true, passwordHash: true } });
    if (!user || !user.isActive || (user.passwordHash !== null && user.passwordHash !== legacyPlaceholder)) throw new Error('User is unavailable or already has credentials.');
    await tx.credentialSetup.upsert({ where: { userId }, create: { userId, tokenHash: hashToken(token), expiresAt }, update: { tokenHash: hashToken(token), expiresAt } });
  });
  return { token, expiresAt };
}

function publicUser(user: { id: number; memberNumber: string; fullName: string; email: string; phone: string | null; role: string; createdAt?: Date }) {
  return { id: user.id, memberNumber: user.memberNumber, fullName: user.fullName, email: user.email, phone: user.phone, role: user.role };
}

function isRole(role: string): role is Role { return role === 'USER' || role === 'ADMIN'; }

async function newSession(user: { id: number; email: string; role: Role }) {
  const sessionId = randomUUID();
  const tokens = createTokenPair(user, sessionId);
  const claims = verifyRefreshToken(tokens.refreshToken);
  await prisma.authSession.create({ data: { id: sessionId, userId: user.id, tokens: { create: { id: claims.tokenId!, tokenHash: hashToken(tokens.refreshToken), expiresAt: new Date(claims.expiresAt! * 1000) } } } });
  return tokens;
}

async function nextMemberNumber() {
  // Collision-resistant, format-compatible member number for public registrations.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const memberNumber = `MEM-${randomInt(10_000_000, 100_000_000)}`;
    if (!(await prisma.user.findUnique({ where: { memberNumber }, select: { id: true } }))) return memberNumber;
  }
  throw new Error('Unable to allocate a member number.');
}

export const authService = {
  async register(data: { fullName: string; email: string; password: string; phone?: string }) {
    if (await prisma.user.findUnique({ where: { email: data.email }, select: { id: true } })) throw new DuplicateAccountError();
    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await prisma.user.create({ data: { fullName: data.fullName, email: data.email, phone: data.phone, passwordHash, role: 'USER', memberNumber: await nextMemberNumber() } });
    return { user: publicUser(user), tokens: await newSession({ id: user.id, email: user.email, role: 'USER' }) };
  },

  async login(email: string, password: string) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive || !isRole(user.role) || !user.passwordHash || user.passwordHash === legacyPlaceholder || !(await bcrypt.compare(password, user.passwordHash))) throw new InvalidCredentialsError();
    return { user: publicUser(user), tokens: await newSession({ id: user.id, email: user.email, role: user.role }) };
  },

  async refresh(refreshToken: string) {
    const tokenUser = verifyRefreshToken(refreshToken);
    const result = await prisma.$transaction(async (tx) => {
      const session = await tx.authSession.findUnique({ where: { id: tokenUser.sessionId }, include: { user: true } });
      const record = await tx.refreshToken.findUnique({ where: { tokenHash: hashToken(refreshToken) } });
      if (!session || !record || record.sessionId !== session.id || session.userId !== tokenUser.id || session.revokedAt || !session.user.isActive || !isRole(session.user.role)) return null;
      const consumed = await tx.refreshToken.updateMany({ where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
      if (consumed.count !== 1) {
        await tx.authSession.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
        return null;
      }
      const tokens = createTokenPair({ id: session.user.id, email: session.user.email, role: session.user.role }, session.id);
      const claims = verifyRefreshToken(tokens.refreshToken);
      await tx.refreshToken.create({ data: { id: claims.tokenId!, sessionId: session.id, tokenHash: hashToken(tokens.refreshToken), expiresAt: new Date(claims.expiresAt! * 1000) } });
      return tokens;
    });
    if (!result) throw new InvalidCredentialsError();
    return result;
  },

  async logout(sessionId: string) {
    await prisma.authSession.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: new Date() } });
  },

  async setupCredentials(token: string, password: string) {
    const passwordHash = await bcrypt.hash(password, 12);
    const success = await prisma.$transaction(async (tx) => {
      const setup = await tx.credentialSetup.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
      if (!setup || !setup.user.isActive || setup.expiresAt <= new Date() || (setup.user.passwordHash !== null && setup.user.passwordHash !== legacyPlaceholder)) return false;
      const consumed = await tx.credentialSetup.deleteMany({ where: { userId: setup.userId, tokenHash: setup.tokenHash, expiresAt: { gt: new Date() } } });
      if (consumed.count !== 1) return false;
      const updated = await tx.user.updateMany({ where: { id: setup.userId, isActive: true, OR: [{ passwordHash: null }, { passwordHash: legacyPlaceholder }] }, data: { passwordHash } });
      return updated.count === 1;
    });
    if (!success) throw new InvalidSetupTokenError();
  }
};

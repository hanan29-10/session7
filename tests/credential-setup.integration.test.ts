import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { hashToken } from '../src/lib/token.js';
import { issueCredentialSetup } from '../src/services/auth.service.js';

const describeDatabase = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = randomUUID().replace(/-/g, '');
const email = `setup-${suffix}@example.com`;
let userId: number;

describeDatabase('Existing member credential setup', () => {
  afterAll(async () => { if (userId) await prisma.user.delete({ where: { id: userId } }); await prisma.$disconnect(); });

  it('preserves member identity and role, issues a hashed token, and allows exactly one use', async () => {
    const member = await prisma.user.create({ data: { memberNumber: `MEM-${Date.now().toString().slice(-8)}`, fullName: 'Existing Member', email, role: 'ADMIN', passwordHash: null } });
    userId = member.id;
    expect((await request(app).post('/api/auth/login').send({ email, password: 'placeholder-password' })).status).toBe(401);
    const { token } = await issueCredentialSetup(userId);
    const stored = await prisma.credentialSetup.findUniqueOrThrow({ where: { userId } });
    expect(stored.tokenHash).toBe(hashToken(token));
    expect(stored.tokenHash).not.toBe(token);
    expect((await request(app).post('/api/auth/credential-setup').send({ token, password: 'secure-password-123' })).status).toBe(204);
    expect((await request(app).post('/api/auth/credential-setup').send({ token, password: 'other-password-123' })).status).toBe(400);
    const updated = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(updated.role).toBe('ADMIN');
    expect(updated.email).toBe(email);
    expect(updated.memberNumber).toBe(member.memberNumber);
    expect(await bcrypt.compare('secure-password-123', updated.passwordHash!)).toBe(true);
    expect((await request(app).post('/api/auth/login').send({ email, password: 'secure-password-123' })).status).toBe(200);
    await expect(issueCredentialSetup(userId)).rejects.toThrow();
  });

  it('rejects expired, invalid, and replaced tokens', async () => {
    await prisma.user.update({ where: { id: userId }, data: { passwordHash: null } });
    const first = await issueCredentialSetup(userId);
    const second = await issueCredentialSetup(userId);
    expect((await request(app).post('/api/auth/credential-setup').send({ token: first.token, password: 'secure-password-123' })).status).toBe(400);
    expect((await request(app).post('/api/auth/credential-setup').send({ token: '0'.repeat(64), password: 'secure-password-123' })).status).toBe(400);
    await prisma.credentialSetup.update({ where: { userId }, data: { expiresAt: new Date(0) } });
    expect((await request(app).post('/api/auth/credential-setup').send({ token: second.token, password: 'secure-password-123' })).status).toBe(400);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: userId } })).passwordHash).toBeNull();
  });

  it('rejects the legacy placeholder explicitly', async () => {
    await prisma.user.update({ where: { id: userId }, data: { passwordHash: '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinval' } });
    expect((await request(app).post('/api/auth/login').send({ email, password: 'any-password' })).status).toBe(401);
  });
});

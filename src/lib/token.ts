import jwt from 'jsonwebtoken';
import { randomUUID, createHash } from 'node:crypto';
import type { AuthenticatedUser } from '../types/auth.js';

export function validateSecrets() {
  const access = process.env.ACCESS_TOKEN_SECRET;
  const refresh = process.env.REFRESH_TOKEN_SECRET;
  if (!access || !refresh || access === refresh) throw new Error('Distinct ACCESS_TOKEN_SECRET and REFRESH_TOKEN_SECRET are required.');
  return { access, refresh };
}

export function createTokenPair(user: AuthenticatedUser, sessionId: string = randomUUID()) {
  const { access, refresh } = validateSecrets();
  const id = randomUUID();
  const payload = { sub: String(user.id), email: user.email, role: user.role, sid: sessionId };
  return { accessToken: jwt.sign(payload, access, { expiresIn: '15m', algorithm: 'HS256' }), refreshToken: jwt.sign(payload, refresh, { expiresIn: '7d', jwtid: id, algorithm: 'HS256' }) };
}

export function hashToken(token: string) { return createHash('sha256').update(token).digest('hex'); }
export function verifyAccessToken(token: string) { return tokenUser(jwt.verify(token, validateSecrets().access, { algorithms: ['HS256'] })); }
export function verifyRefreshToken(token: string) { return tokenUser(jwt.verify(token, validateSecrets().refresh, { algorithms: ['HS256'] })); }

function tokenUser(payload: string | jwt.JwtPayload): AuthenticatedUser & { sessionId: string; tokenId?: string; expiresAt?: number } {
  if (typeof payload === 'string' || !payload.sub || typeof payload.email !== 'string' || (payload.role !== 'USER' && payload.role !== 'ADMIN') || typeof payload.sid !== 'string') throw new jwt.JsonWebTokenError('Invalid token payload.');
  const id = Number(payload.sub);
  if (!Number.isSafeInteger(id) || id < 1) throw new jwt.JsonWebTokenError('Invalid token subject.');
  return { id, email: payload.email, role: payload.role, sessionId: payload.sid, tokenId: payload.jti, expiresAt: payload.exp };
}

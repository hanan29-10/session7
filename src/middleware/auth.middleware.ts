import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { verifyAccessToken } from '../lib/token.js';
import type { Role } from '../types/auth.js';
import { prisma } from '../lib/prisma.js';

export async function authenticate(request: Request, response: Response, next: NextFunction) {
  const header = request.header('authorization');
  if (!header?.startsWith('Bearer ')) return response.status(401).json({ error: { message: 'Authentication is required.' } });
  try {
    const claims = verifyAccessToken(header.slice(7));
    const session = await prisma.authSession.findUnique({ where: { id: claims.sessionId }, include: { user: true } });
    if (!session || session.revokedAt || session.userId !== claims.id || !session.user.isActive || (session.user.role !== 'USER' && session.user.role !== 'ADMIN')) return response.status(401).json({ error: { message: 'Invalid or expired access token.' } });
    request.user = { id: session.user.id, email: session.user.email, role: session.user.role, sessionId: session.id };
    next();
  }
  catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) return response.status(401).json({ error: { message: 'Invalid or expired access token.' } });
    next(error);
  }
}

export function authorize(...allowedRoles: Role[]) {
  return (request: Request, response: Response, next: NextFunction) => {
    if (!request.user) return response.status(401).json({ error: { message: 'Authentication is required.' } });
    if (!allowedRoles.includes(request.user.role)) return response.status(403).json({ error: { message: 'Insufficient permissions.' } });
    next();
  };
}

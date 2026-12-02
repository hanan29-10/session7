import { z } from 'zod';

const password = z.string().min(8, 'Password must be at least 8 characters.').refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be at most 72 bytes.');

export const registerSchema = z.object({
  fullName: z.string().trim().min(1, 'Full name is required.').max(120),
  email: z.string().trim().email('A valid email is required.').max(150).transform((value) => value.toLowerCase()),
  password,
  phone: z.string().trim().min(1).max(25).optional()
}).strict();

export const loginSchema = z.object({
  email: z.string().trim().email('A valid email is required.').max(150).transform((value) => value.toLowerCase()),
  password: z.string().min(1, 'Password is required.').max(72)
}).strict();

export const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required.') }).strict();

export const credentialSetupSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
  password
}).strict();

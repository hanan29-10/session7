import type { NextFunction, Request, Response } from 'express';
import { authService } from '../services/auth.service.js';
import { credentialSetupSchema, loginSchema, refreshSchema, registerSchema } from '../schemas/auth.schema.js';

export const authController = {
  async register(request: Request, response: Response, next: NextFunction) {
    try { response.status(201).json({ data: await authService.register(registerSchema.parse(request.body)) }); } catch (error) { next(error); }
  },
  async login(request: Request, response: Response, next: NextFunction) {
    try {
      const data = loginSchema.parse(request.body);
      response.status(200).json({ data: await authService.login(data.email, data.password) });
    } catch (error) { next(error); }
  },
  async refresh(request: Request, response: Response, next: NextFunction) {
    try { response.status(200).json({ data: await authService.refresh(refreshSchema.parse(request.body).refreshToken) }); } catch (error) { next(error); }
  },
  async logout(request: Request, response: Response, next: NextFunction) {
    try { await authService.logout(request.user!.sessionId!); response.status(204).send(); } catch (error) { next(error); }
  },
  async setupCredentials(request: Request, response: Response, next: NextFunction) {
    try { const data = credentialSetupSchema.parse(request.body); await authService.setupCredentials(data.token, data.password); response.status(204).send(); } catch (error) { next(error); }
  }
};

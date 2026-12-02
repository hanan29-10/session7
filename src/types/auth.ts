export const roles = ['USER', 'ADMIN'] as const;
export type Role = (typeof roles)[number];

export interface AuthenticatedUser {
  id: number;
  email: string;
  role: Role;
  sessionId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

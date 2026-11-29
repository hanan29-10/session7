import type { ErrorRequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { BookNotFoundError, InvalidBookStateError } from '../services/book.service.js';

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ZodError) {
    return response.status(400).json({ error: { message: 'Validation failed.', details: error.flatten() } });
  }
  if (error instanceof BookNotFoundError) {
    return response.status(404).json({ error: { message: error.message } });
  }
  if (error instanceof InvalidBookStateError) {
    return response.status(400).json({ error: { message: error.message } });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') return response.status(409).json({ error: { message: 'A book with this ISBN already exists.' } });
    if (error.code === 'P2003') return response.status(400).json({ error: { message: 'The category does not exist.' } });
  }
  console.error(error);
  return response.status(500).json({ error: { message: 'Internal server error.' } });
};

import type { Request, Response, NextFunction } from 'express';
import { createBookSchema, updateBookSchema } from '../schemas/book.schema.js';
import { bookService } from '../services/book.service.js';

function parseId(value: string): number | null {
  return /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : null;
}

function getIdParameter(value: string | string[] | undefined): number | null {
  return typeof value === 'string' ? parseId(value) : null;
}

export const bookController = {
  async list(_request: Request, response: Response, next: NextFunction) {
    try { response.status(200).json({ data: await bookService.list() }); } catch (error) { next(error); }
  },

  async create(request: Request, response: Response, next: NextFunction) {
    try {
      const data = createBookSchema.parse(request.body);
      response.status(201).json({ data: await bookService.create(data) });
    } catch (error) { next(error); }
  },

  async getById(request: Request, response: Response, next: NextFunction) {
    try {
      const id = getIdParameter(request.params.id);
      if (!id) return response.status(400).json({ error: { message: 'Book ID must be a positive integer.' } });
      response.status(200).json({ data: await bookService.getById(id) });
    } catch (error) { next(error); }
  },

  async update(request: Request, response: Response, next: NextFunction) {
    try {
      const id = getIdParameter(request.params.id);
      if (!id) return response.status(400).json({ error: { message: 'Book ID must be a positive integer.' } });
      const data = updateBookSchema.parse(request.body);
      response.status(200).json({ data: await bookService.update(id, data) });
    } catch (error) { next(error); }
  },

  async remove(request: Request, response: Response, next: NextFunction) {
    try {
      const id = getIdParameter(request.params.id);
      if (!id) return response.status(400).json({ error: { message: 'Book ID must be a positive integer.' } });
      await bookService.remove(id);
      response.status(204).send();
    } catch (error) { next(error); }
  }
};

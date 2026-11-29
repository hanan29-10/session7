import { prisma } from '../lib/prisma.js';
import type { BookInput, BookUpdateInput } from '../types/book.js';

export class BookNotFoundError extends Error {
  constructor() {
    super('Book not found.');
  }
}

export class InvalidBookStateError extends Error {
  constructor() {
    super('Available copies cannot exceed total copies.');
  }
}

export const bookService = {
  list: () => prisma.book.findMany({ orderBy: { addedAt: 'desc' } }),

  create: (data: BookInput) => prisma.book.create({ data }),

  async getById(id: number) {
    const book = await prisma.book.findUnique({ where: { id } });
    if (!book) throw new BookNotFoundError();
    return book;
  },

  async update(id: number, data: BookUpdateInput) {
    await this.getById(id);
    const existing = await prisma.book.findUniqueOrThrow({ where: { id } });
    const totalCopies = data.totalCopies ?? existing.totalCopies;
    const availableCopies = data.availableCopies ?? existing.availableCopies;

    if (availableCopies > totalCopies) {
      throw new InvalidBookStateError();
    }

    return prisma.book.update({ where: { id }, data });
  },

  async remove(id: number) {
    await this.getById(id);
    await prisma.book.delete({ where: { id } });
  }
};

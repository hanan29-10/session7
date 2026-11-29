import { z } from 'zod';

const isbn = z.string().regex(/^\d{13}$/, 'ISBN must contain exactly 13 digits.');
const positiveInteger = z.number().int().positive();

const bookFields = {
  categoryId: positiveInteger,
  title: z.string().trim().min(1, 'Title is required.').max(250),
  author: z.string().trim().min(1, 'Author is required.').max(150),
  isbn,
  publishedYear: z.number().int().min(1000).max(2100).optional(),
  totalCopies: positiveInteger.optional(),
  availableCopies: z.number().int().min(0).optional()
};

export const createBookSchema = z.object(bookFields).superRefine((book, context) => {
  if (book.availableCopies !== undefined && book.totalCopies !== undefined && book.availableCopies > book.totalCopies) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['availableCopies'], message: 'Available copies cannot exceed total copies.' });
  }
});

export const updateBookSchema = z.object(bookFields).partial().refine(
  (book) => Object.keys(book).length > 0,
  { message: 'Provide at least one field to update.' }
).superRefine((book, context) => {
  if (book.availableCopies !== undefined && book.totalCopies !== undefined && book.availableCopies > book.totalCopies) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['availableCopies'], message: 'Available copies cannot exceed total copies.' });
  }
});

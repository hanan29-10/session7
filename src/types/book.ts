export interface BookInput {
  categoryId: number;
  title: string;
  author: string;
  isbn: string;
  publishedYear?: number;
  totalCopies?: number;
  availableCopies?: number;
}

export type BookUpdateInput = Partial<BookInput>;

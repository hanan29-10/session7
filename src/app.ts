import express from 'express';
import { errorHandler } from './middleware/error-handler.js';
import { bookRouter } from './routes/book.routes.js';

export const app = express();

app.use(express.json());
app.use('/api/books', bookRouter);
app.use(errorHandler);

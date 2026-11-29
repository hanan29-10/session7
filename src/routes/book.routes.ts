import { Router } from 'express';
import { bookController } from '../controllers/book.controller.js';

export const bookRouter = Router();

bookRouter.route('/')
  .get(bookController.list)
  .post(bookController.create);

bookRouter.route('/:id')
  .get(bookController.getById)
  .patch(bookController.update)
  .delete(bookController.remove);

import { Router } from 'express';
import { bookController } from '../controllers/book.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

export const bookRouter = Router();

bookRouter.route('/')
  .get(authenticate, authorize('USER', 'ADMIN'), bookController.list)
  .post(authenticate, authorize('ADMIN'), bookController.create);

bookRouter.route('/:id')
  .get(authenticate, authorize('USER', 'ADMIN'), bookController.getById)
  .patch(authenticate, authorize('ADMIN'), bookController.update)
  .delete(authenticate, authorize('ADMIN'), bookController.remove);

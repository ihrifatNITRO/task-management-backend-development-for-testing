import { Router, Request, Response, NextFunction } from 'express';
import {
  createCommentSchema,
  updateCommentSchema,
  getCommentSchema,
  deleteCommentSchema,
  listCommentsSchema,
  createReplySchema,
  listRepliesSchema,
} from '../validators/comment.validators';
import {
  createCommentController,
  getCommentController,
  listCommentsController,
  updateCommentController,
  deleteCommentController,
  createReplyController,
  listRepliesController,
} from '../controllers/comment.controller';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';

export const commentRouter = Router();

commentRouter.get('/', authMiddleware, validate(listCommentsSchema), async (req: Request, res: Response, next: NextFunction) => {
  await listCommentsController(req, res, next);
});

commentRouter.post('/', authMiddleware, validate(createCommentSchema), async (req: Request, res: Response, next: NextFunction) => {
  await createCommentController(req, res, next);
});

commentRouter.get('/:commentId', validate(getCommentSchema), async (req: Request, res: Response, next: NextFunction) => {
  await getCommentController(req, res, next);
});

commentRouter.patch('/:commentId', authMiddleware, validate(updateCommentSchema), async (req: Request, res: Response, next: NextFunction) => {
  await updateCommentController(req, res, next);
});

commentRouter.delete('/:commentId', authMiddleware, validate(deleteCommentSchema), async (req: Request, res: Response, next: NextFunction) => {
  await deleteCommentController(req, res, next);
});

commentRouter.post('/:commentId/replies', authMiddleware, validate(createReplySchema), async (req: Request, res: Response, next: NextFunction) => {
  await createReplyController(req, res, next);
});

commentRouter.get('/:commentId/replies', validate(listRepliesSchema), async (req: Request, res: Response, next: NextFunction) => {
  await listRepliesController(req, res, next);
});
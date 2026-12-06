import { Router, Request, Response, NextFunction } from 'express';
import {
  createAttachmentSchema,
  getAttachmentSchema,
  deleteAttachmentSchema,
  listAttachmentsSchema,
} from '../validators/attachment.validators';
import {
  createAttachmentController,
  getAttachmentController,
  listAttachmentsController,
  deleteAttachmentController,
} from '../controllers/attachment.controller';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';

export const attachmentRouter = Router();

attachmentRouter.get('/', authMiddleware, validate(listAttachmentsSchema), async (req: Request, res: Response, next: NextFunction) => {
  await listAttachmentsController(req, res, next);
});

attachmentRouter.post('/', authMiddleware, validate(createAttachmentSchema), async (req: Request, res: Response, next: NextFunction) => {
  await createAttachmentController(req, res, next);
});

attachmentRouter.get('/:attachmentId', validate(getAttachmentSchema), async (req: Request, res: Response, next: NextFunction) => {
  await getAttachmentController(req, res, next);
});

attachmentRouter.delete('/:attachmentId', authMiddleware, validate(deleteAttachmentSchema), async (req: Request, res: Response, next: NextFunction) => {
  await deleteAttachmentController(req, res, next);
});
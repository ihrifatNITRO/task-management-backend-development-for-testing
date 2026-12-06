import { Request, Response, NextFunction } from 'express';
import {
  createAttachment,
  getAttachmentById,
  listAttachments,
  deleteAttachment,
} from '../services/attachment.service';
import { logger } from '../lib/logger';
import { getRequestId } from '../middleware/request-id';
import { AuthenticatedRequest } from '../middleware/auth';
import {
  CreateAttachmentInput,
  GetAttachmentInput,
  DeleteAttachmentInput,
  ListAttachmentsInput,
} from '../validators/attachment.validators';

export async function createAttachmentController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const input = req.body as CreateAttachmentInput;
    const attachment = await createAttachment(input, requestId);
    logger.info({ requestId, attachmentId: attachment.id, taskId: attachment.taskId }, 'Attachment created');
    res.status(201).json({ attachment });
  } catch (err) {
    next(err);
  }
}

export async function getAttachmentController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.params as GetAttachmentInput;
    const attachment = await getAttachmentById(input);
    res.json({ attachment });
  } catch (err) {
    next(err);
  }
}

export async function listAttachmentsController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.query as unknown as ListAttachmentsInput;
    const result = await listAttachments(userId, input);
    logger.info({ requestId, userId, count: result.attachments.length }, 'Attachments listed');
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function deleteAttachmentController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.params as DeleteAttachmentInput;
    await deleteAttachment(userId, input);
    logger.info({ requestId, attachmentId: input.attachmentId, userId }, 'Attachment deleted');
    res.json({ message: 'Attachment deleted' });
  } catch (err) {
    next(err);
  }
}
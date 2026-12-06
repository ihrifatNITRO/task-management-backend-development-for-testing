import { Request, Response, NextFunction } from 'express';
import {
  createComment,
  getCommentById,
  listComments,
  updateComment,
  deleteComment,
  createReply,
  listReplies,
} from '../services/comment.service';
import { logger } from '../lib/logger';
import { getRequestId } from '../middleware/request-id';
import { AuthenticatedRequest } from '../middleware/auth';
import {
  CreateCommentInput,
  UpdateCommentInput,
  GetCommentInput,
  DeleteCommentInput,
  ListCommentsInput,
  CreateReplyInput,
  ListRepliesInput,
} from '../validators/comment.validators';

export async function createCommentController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.body as CreateCommentInput;
    const comment = await createComment(userId, input, requestId);
    logger.info({ requestId, commentId: comment.id, taskId: comment.taskId, userId }, 'Comment created');
    res.status(201).json({ comment });
  } catch (err) {
    next(err);
  }
}

export async function getCommentController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.params as GetCommentInput;
    const comment = await getCommentById(input);
    res.json({ comment });
  } catch (err) {
    next(err);
  }
}

export async function listCommentsController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.query as unknown as ListCommentsInput;
    const result = await listComments(userId, input);
    logger.info({ requestId, userId, count: result.comments.length }, 'Comments listed');
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function updateCommentController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const params = req.params as GetCommentInput;
    const input = req.body as UpdateCommentInput;
    const comment = await updateComment(userId, { ...input, commentId: params.commentId }, requestId);
    logger.info({ requestId, commentId: comment.id, userId }, 'Comment updated');
    res.json({ comment });
  } catch (err) {
    next(err);
  }
}

export async function deleteCommentController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.params as DeleteCommentInput;
    await deleteComment(userId, input);
    logger.info({ requestId, commentId: input.commentId, userId }, 'Comment deleted');
    res.json({ message: 'Comment deleted' });
  } catch (err) {
    next(err);
  }
}

export async function createReplyController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const params = req.params as GetCommentInput;
    const input = req.body as CreateReplyInput;
    const reply = await createReply(userId, { ...input, commentId: params.commentId }, requestId);
    logger.info({ requestId, commentId: reply.id, parentId: params.commentId, userId }, 'Reply created');
    res.status(201).json({ reply });
  } catch (err) {
    next(err);
  }
}

export async function listRepliesController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const params = req.params as GetCommentInput;
    const input = req.query as unknown as ListRepliesInput;
    const result = await listReplies({ ...input, commentId: params.commentId });
    res.json(result);
  } catch (err) {
    next(err);
  }
}
import { Request, Response, NextFunction } from 'express';
import {
  createNotification,
  getNotificationById,
  listNotifications,
  updateNotification,
  markAllAsRead,
} from '../services/notification.service';
import { logger } from '../lib/logger';
import { getRequestId } from '../middleware/request-id';
import { AuthenticatedRequest } from '../middleware/auth';
import {
  CreateNotificationInput,
  GetNotificationInput,
  UpdateNotificationInput,
  ListNotificationsInput,
  MarkAllReadInput,
} from '../validators/notification.validators';

export async function createNotificationController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const input = req.body as CreateNotificationInput;
    const notification = await createNotification(input);
    logger.info({ requestId, notificationId: notification.id, type: notification.type }, 'Notification created');
    res.status(201).json({ notification });
  } catch (err) {
    next(err);
  }
}

export async function getNotificationController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.params as GetNotificationInput;
    const notification = await getNotificationById(input);
    res.json({ notification });
  } catch (err) {
    next(err);
  }
}

export async function listNotificationsController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.query as unknown as ListNotificationsInput;
    const result = await listNotifications(userId, input);
    logger.info({ requestId, userId, count: result.notifications.length }, 'Notifications listed');
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function updateNotificationController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const params = req.params as GetNotificationInput;
    const input = req.body as UpdateNotificationInput;
    const notification = await updateNotification(userId, { ...input, notificationId: params.notificationId });
    logger.info({ requestId, notificationId: notification.id, userId }, 'Notification updated');
    res.json({ notification });
  } catch (err) {
    next(err);
  }
}

export async function markAllReadController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.body as MarkAllReadInput;
    const count = await markAllAsRead(userId, input);
    logger.info({ requestId, userId, count }, 'All notifications marked as read');
    res.json({ count });
  } catch (err) {
    next(err);
  }
}
import { Router, Request, Response, NextFunction } from 'express';
import {
  createNotificationSchema,
  getNotificationSchema,
  updateNotificationSchema,
  listNotificationsSchema,
  markAllReadSchema,
} from '../validators/notification.validators';
import {
  createNotificationController,
  getNotificationController,
  listNotificationsController,
  updateNotificationController,
  markAllReadController,
} from '../controllers/notification.controller';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';

export const notificationRouter = Router();

notificationRouter.get('/', authMiddleware, validate(listNotificationsSchema), async (req: Request, res: Response, next: NextFunction) => {
  await listNotificationsController(req, res, next);
});

notificationRouter.post('/', authMiddleware, validate(createNotificationSchema), async (req: Request, res: Response, next: NextFunction) => {
  await createNotificationController(req, res, next);
});

notificationRouter.get('/:notificationId', validate(getNotificationSchema), async (req: Request, res: Response, next: NextFunction) => {
  await getNotificationController(req, res, next);
});

notificationRouter.patch('/:notificationId', authMiddleware, validate(updateNotificationSchema), async (req: Request, res: Response, next: NextFunction) => {
  await updateNotificationController(req, res, next);
});

notificationRouter.post('/mark-all-read', authMiddleware, validate(markAllReadSchema), async (req: Request, res: Response, next: NextFunction) => {
  await markAllReadController(req, res, next);
});
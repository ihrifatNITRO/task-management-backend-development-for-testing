import { Router, Request, Response, NextFunction } from 'express';
import {
  createWebhookSchema,
  updateWebhookSchema,
  getWebhookSchema,
  deleteWebhookSchema,
  listWebhooksSchema,
  listDeliveriesSchema,
  retryDeliverySchema,
} from '../validators/webhook.validators';
import {
  createWebhookController,
  getWebhookController,
  listWebhooksController,
  updateWebhookController,
  deleteWebhookController,
  listDeliveriesController,
  retryDeliveryController,
} from '../controllers/webhook.controller';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';

export const webhookRouter = Router();

webhookRouter.get('/', authMiddleware, validate(listWebhooksSchema), async (req: Request, res: Response, next: NextFunction) => {
  await listWebhooksController(req, res, next);
});

webhookRouter.post('/', authMiddleware, validate(createWebhookSchema), async (req: Request, res: Response, next: NextFunction) => {
  await createWebhookController(req, res, next);
});

webhookRouter.get('/:webhookId', validate(getWebhookSchema), async (req: Request, res: Response, next: NextFunction) => {
  await getWebhookController(req, res, next);
});

webhookRouter.patch('/:webhookId', authMiddleware, validate(updateWebhookSchema), async (req: Request, res: Response, next: NextFunction) => {
  await updateWebhookController(req, res, next);
});

webhookRouter.delete('/:webhookId', authMiddleware, validate(deleteWebhookSchema), async (req: Request, res: Response, next: NextFunction) => {
  await deleteWebhookController(req, res, next);
});

webhookRouter.get('/:webhookId/deliveries', authMiddleware, validate(listDeliveriesSchema), async (req: Request, res: Response, next: NextFunction) => {
  await listDeliveriesController(req, res, next);
});

webhookRouter.post('/:webhookId/deliveries/:deliveryId/retry', authMiddleware, validate(retryDeliverySchema), async (req: Request, res: Response, next: NextFunction) => {
  await retryDeliveryController(req, res, next);
});
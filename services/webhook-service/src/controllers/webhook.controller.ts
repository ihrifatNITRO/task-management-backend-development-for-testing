import { Request, Response, NextFunction } from 'express';
import {
  createWebhook,
  getWebhookById,
  listWebhooks,
  updateWebhook,
  deleteWebhook,
  listDeliveries,
  retryDelivery,
} from '../services/webhook.service';
import { logger } from '../lib/logger';
import { getRequestId } from '../middleware/request-id';
import { AuthenticatedRequest } from '../middleware/auth';
import {
  CreateWebhookInput,
  UpdateWebhookInput,
  GetWebhookInput,
  DeleteWebhookInput,
  ListWebhooksInput,
  ListDeliveriesInput,
} from '../validators/webhook.validators';

export async function createWebhookController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.body as CreateWebhookInput;
    const webhook = await createWebhook(input);
    logger.info({ requestId, webhookId: webhook.id, userId }, 'Webhook created');
    res.status(201).json({ webhook });
  } catch (err) {
    next(err);
  }
}

export async function getWebhookController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.params as GetWebhookInput;
    const webhook = await getWebhookById(input);
    res.json({ webhook });
  } catch (err) {
    next(err);
  }
}

export async function listWebhooksController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.query as unknown as ListWebhooksInput;
    const result = await listWebhooks(userId, input);
    logger.info({ requestId, userId, count: result.webhooks.length }, 'Webhooks listed');
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function updateWebhookController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const params = req.params as GetWebhookInput;
    const input = req.body as UpdateWebhookInput;
    const webhook = await updateWebhook({ ...input, webhookId: params.webhookId });
    logger.info({ requestId, webhookId: webhook.id, userId }, 'Webhook updated');
    res.json({ webhook });
  } catch (err) {
    next(err);
  }
}

export async function deleteWebhookController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.params as DeleteWebhookInput;
    await deleteWebhook(input);
    logger.info({ requestId, webhookId: input.webhookId, userId }, 'Webhook deleted');
    res.json({ message: 'Webhook deleted' });
  } catch (err) {
    next(err);
  }
}

export async function listDeliveriesController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const params = req.params as GetWebhookInput;
    const input = req.query as unknown as ListDeliveriesInput;
    const result = await listDeliveries({ ...input, webhookId: params.webhookId });
    logger.info({ requestId, userId, webhookId: params.webhookId, count: result.deliveries.length }, 'Deliveries listed');
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function retryDeliveryController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const params = req.params as GetWebhookInput & { deliveryId: string };
    const delivery = await retryDelivery({ webhookId: params.webhookId, deliveryId: params.deliveryId });
    logger.info({ requestId, webhookId: params.webhookId, deliveryId: params.deliveryId, userId }, 'Delivery retry queued');
    res.json({ delivery });
  } catch (err) {
    next(err);
  }
}
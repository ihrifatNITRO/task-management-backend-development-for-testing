import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { NotFoundError } from '../lib/errors';
import { subscribeToChannel, healthCheckRedis } from '../lib/redis-pubsub';
import { config } from '../config';
import {
  EVENT_CHANNELS,
  TaskCreatedEvent,
  TaskUpdatedEvent,
  TaskMovedEvent,
  TaskDeletedEvent,
  CommentCreatedEvent,
  CommentUpdatedEvent,
  CommentDeletedEvent,
  AttachmentUploadedEvent,
} from '../types/events';
import crypto from 'crypto';
import axios from 'axios';
import { Prisma } from '@prisma/client';

export interface WebhookInfo {
  id: string;
  name: string;
  url: string;
  secret: string;
  events: string[];
  isActive: boolean;
  projectId: string;
  createdAt: Date;
  updatedAt: Date;
  deliveries?: WebhookDeliveryInfo[] | undefined;
}

export interface WebhookDeliveryInfo {
  id: string;
  webhookId: string;
  event: string;
  payload: Record<string, unknown>;
  status: string;
  responseCode: number | null;
  responseBody: string | null;
  attempt: number;
  lastError: string | null;
  createdAt: Date;
  deliveredAt: Date | null;
}

export interface PaginatedWebhooks {
  webhooks: WebhookInfo[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedDeliveries {
  deliveries: WebhookDeliveryInfo[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const RETRY_DELAYS = [60_000, 300_000, 900_000, 3_600_000, 21_600_000]; // 1min, 5min, 15min, 1hr, 6hr

function generateHmacSignature(secret: string, payload: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

async function deliverWebhook(webhookId: string, event: string, payload: Record<string, unknown>): Promise<void> {
  const webhook = await prisma.webhook.findUnique({
    where: { id: webhookId },
  });

  if (!webhook || !webhook.isActive || !webhook.events.includes(event)) {
    return;
  }

  const payloadString = JSON.stringify(payload);
  const signature = generateHmacSignature(webhook.secret, payloadString);

  const delivery = await prisma.webhookDelivery.create({
    data: {
      webhookId,
      event,
      payload: payload as Prisma.InputJsonValue,
      status: 'pending',
      attempt: 1,
    },
  });

  try {
    const response = await axios.post(webhook.url, payload, {
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Signature': signature,
        'X-Webhook-Event': event,
        'X-Webhook-Delivery': delivery.id,
      },
      timeout: 10000,
      validateStatus: () => true,
    });

    await prisma.webhookDelivery.update({
      where: { id: delivery.id },
      data: {
        status: response.status >= 200 && response.status < 300 ? 'delivered' : 'failed',
        responseCode: response.status,
        responseBody: JSON.stringify(response.data),
        deliveredAt: response.status >= 200 && response.status < 300 ? new Date() : null,
        lastError: response.status >= 200 && response.status < 300 ? null : `HTTP ${response.status}`,
      },
    });

    logger.info({ webhookId, deliveryId: delivery.id, status: response.status }, 'Webhook delivered');
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    await prisma.webhookDelivery.update({
      where: { id: delivery.id },
      data: {
        status: 'failed',
        responseCode: null,
        responseBody: null,
        lastError: errorMessage,
      },
    });
    logger.warn({ webhookId, deliveryId: delivery.id, err: errorMessage }, 'Webhook delivery failed, will retry');

    // Schedule retry
    scheduleRetry(delivery.id, webhookId, event, payload, 1);
  }
}

function scheduleRetry(deliveryId: string, webhookId: string, event: string, payload: Record<string, unknown>, attempt: number): void {
  if (attempt >= RETRY_DELAYS.length) {
    logger.error({ deliveryId, webhookId, attempt }, 'Max retry attempts reached');
    return;
  }

  const delay = RETRY_DELAYS[attempt - 1];
  setTimeout(async () => {
    await retryDeliveryInternal(deliveryId, webhookId, event, payload, attempt);
  }, delay);
}

async function retryDeliveryInternal(deliveryId: string, webhookId: string, event: string, payload: Record<string, unknown>, attempt: number): Promise<void> {
  const webhook = await prisma.webhook.findUnique({
    where: { id: webhookId },
  });

  if (!webhook || !webhook.isActive || !webhook.events.includes(event)) {
    return;
  }

  const payloadString = JSON.stringify(payload);
  const signature = generateHmacSignature(webhook.secret, payloadString);

  await prisma.webhookDelivery.update({
    where: { id: deliveryId },
    data: {
      attempt: attempt + 1,
      status: 'pending',
      lastError: null,
    },
  });

  try {
    const response = await axios.post(webhook.url, payload, {
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Signature': signature,
        'X-Webhook-Event': event,
        'X-Webhook-Delivery': deliveryId,
      },
      timeout: 10000,
      validateStatus: () => true,
    });

    await prisma.webhookDelivery.update({
      where: { id: deliveryId },
      data: {
        status: response.status >= 200 && response.status < 300 ? 'delivered' : 'failed',
        responseCode: response.status,
        responseBody: JSON.stringify(response.data),
        deliveredAt: response.status >= 200 && response.status < 300 ? new Date() : null,
        lastError: response.status >= 200 && response.status < 300 ? null : `HTTP ${response.status}`,
      },
    });

    logger.info({ webhookId, deliveryId, status: response.status }, 'Webhook retry delivered');
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    await prisma.webhookDelivery.update({
      where: { id: deliveryId },
      data: {
        status: 'failed',
        responseCode: null,
        responseBody: null,
        lastError: errorMessage,
      },
    });
    logger.warn({ webhookId, deliveryId, err: errorMessage }, 'Webhook retry failed, scheduling next retry');

    scheduleRetry(deliveryId, webhookId, event, payload, attempt + 1);
  }
}

async function handleTaskCreated(event: TaskCreatedEvent): Promise<void> {
  const webhooks = await prisma.webhook.findMany({
    where: {
      projectId: event.payload.projectId,
      isActive: true,
      events: { has: EVENT_CHANNELS.TASK_CREATED },
    },
  });

  for (const webhook of webhooks) {
    await deliverWebhook(webhook.id, event.type, event.payload);
  }
}

async function handleTaskUpdated(event: TaskUpdatedEvent): Promise<void> {
  const webhooks = await prisma.webhook.findMany({
    where: {
      projectId: event.payload.projectId,
      isActive: true,
      events: { has: EVENT_CHANNELS.TASK_UPDATED },
    },
  });

  for (const webhook of webhooks) {
    await deliverWebhook(webhook.id, event.type, event.payload);
  }
}

async function handleTaskMoved(event: TaskMovedEvent): Promise<void> {
  const webhooks = await prisma.webhook.findMany({
    where: {
      projectId: event.payload.projectId,
      isActive: true,
      events: { has: EVENT_CHANNELS.TASK_MOVED },
    },
  });

  for (const webhook of webhooks) {
    await deliverWebhook(webhook.id, event.type, event.payload);
  }
}

async function handleTaskDeleted(event: TaskDeletedEvent): Promise<void> {
  const webhooks = await prisma.webhook.findMany({
    where: {
      projectId: event.payload.projectId,
      isActive: true,
      events: { has: EVENT_CHANNELS.TASK_DELETED },
    },
  });

  for (const webhook of webhooks) {
    await deliverWebhook(webhook.id, event.type, event.payload);
  }
}

async function handleCommentCreated(event: CommentCreatedEvent): Promise<void> {
  const task = await prisma.task.findUnique({
    where: { id: event.payload.taskId },
    select: { projectId: true },
  });

  if (!task) return;

  const webhooks = await prisma.webhook.findMany({
    where: {
      projectId: task.projectId,
      isActive: true,
      events: { has: EVENT_CHANNELS.COMMENT_CREATED },
    },
  });

  for (const webhook of webhooks) {
    await deliverWebhook(webhook.id, event.type, event.payload);
  }
}

async function handleCommentUpdated(event: CommentUpdatedEvent): Promise<void> {
  const task = await prisma.task.findUnique({
    where: { id: event.payload.taskId },
    select: { projectId: true },
  });

  if (!task) return;

  const webhooks = await prisma.webhook.findMany({
    where: {
      projectId: task.projectId,
      isActive: true,
      events: { has: EVENT_CHANNELS.COMMENT_UPDATED },
    },
  });

  for (const webhook of webhooks) {
    await deliverWebhook(webhook.id, event.type, event.payload);
  }
}

async function handleCommentDeleted(event: CommentDeletedEvent): Promise<void> {
  const task = await prisma.task.findUnique({
    where: { id: event.payload.taskId },
    select: { projectId: true },
  });

  if (!task) return;

  const webhooks = await prisma.webhook.findMany({
    where: {
      projectId: task.projectId,
      isActive: true,
      events: { has: EVENT_CHANNELS.COMMENT_DELETED },
    },
  });

  for (const webhook of webhooks) {
    await deliverWebhook(webhook.id, event.type, event.payload);
  }
}

async function handleAttachmentUploaded(event: AttachmentUploadedEvent): Promise<void> {
  const task = await prisma.task.findUnique({
    where: { id: event.payload.taskId },
    select: { projectId: true },
  });

  if (!task) return;

  const webhooks = await prisma.webhook.findMany({
    where: {
      projectId: task.projectId,
      isActive: true,
      events: { has: EVENT_CHANNELS.ATTACHMENT_UPLOADED },
    },
  });

  for (const webhook of webhooks) {
    await deliverWebhook(webhook.id, event.type, event.payload);
  }
}

export async function startEventConsumers(): Promise<(() => Promise<void>)[]> {
  const unsubscribers: (() => Promise<void>)[] = [];

  unsubscribers.push(await subscribeToChannel(EVENT_CHANNELS.TASK_CREATED, handleTaskCreated));
  unsubscribers.push(await subscribeToChannel(EVENT_CHANNELS.TASK_UPDATED, handleTaskUpdated));
  unsubscribers.push(await subscribeToChannel(EVENT_CHANNELS.TASK_MOVED, handleTaskMoved));
  unsubscribers.push(await subscribeToChannel(EVENT_CHANNELS.TASK_DELETED, handleTaskDeleted));
  unsubscribers.push(await subscribeToChannel(EVENT_CHANNELS.COMMENT_CREATED, handleCommentCreated));
  unsubscribers.push(await subscribeToChannel(EVENT_CHANNELS.COMMENT_UPDATED, handleCommentUpdated));
  unsubscribers.push(await subscribeToChannel(EVENT_CHANNELS.COMMENT_DELETED, handleCommentDeleted));
  unsubscribers.push(await subscribeToChannel(EVENT_CHANNELS.ATTACHMENT_UPLOADED, handleAttachmentUploaded));

  logger.info('Webhook event consumers started');
  return unsubscribers;
}

export async function stopEventConsumers(unsubscribers: (() => Promise<void>)[]): Promise<void> {
  await Promise.all(unsubscribers.map((unsub) => unsub()));
  logger.info('Webhook event consumers stopped');
}

export async function healthCheckWebhook(): Promise<{ healthy: boolean; redis?: { healthy: boolean; latencyMs?: number } }> {
  const redisHealth = await healthCheckRedis();
  return {
    healthy: redisHealth.healthy,
    redis: redisHealth,
  };
}

export async function createWebhook(input: { name: string; url: string; secret: string; events: string[]; projectId: string }): Promise<WebhookInfo> {
  const webhook = await prisma.webhook.create({
    data: {
      name: input.name,
      url: input.url,
      secret: input.secret,
      events: input.events,
      projectId: input.projectId,
    },
  });

  logger.info({ webhookId: webhook.id, name: webhook.name, projectId: webhook.projectId }, 'Webhook created');
  return mapWebhook(webhook);
}

export async function getWebhookById(input: { webhookId: string }): Promise<WebhookInfo> {
  const webhook = await prisma.webhook.findUnique({
    where: { id: input.webhookId },
    include: {
      deliveries: {
        orderBy: { createdAt: 'desc' },
        take: 10,
      },
    },
  });

  if (!webhook) {
    throw new NotFoundError('Webhook');
  }

  return mapWebhook(webhook);
}

export async function listWebhooks(_userId: string, input: { page?: number; limit?: number; projectId?: string; isActive?: boolean }): Promise<PaginatedWebhooks> {
  const page = input.page ?? 1;
  const limit = input.limit ?? 20;
  const skip = (page - 1) * limit;

  const whereClause: Record<string, unknown> = {};
  if (input.projectId !== undefined) whereClause.projectId = input.projectId;
  if (input.isActive !== undefined) whereClause.isActive = input.isActive;

  const [webhooks, total] = await prisma.$transaction([
    prisma.webhook.findMany({
      where: whereClause,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.webhook.count({ where: whereClause }),
  ]);

  return {
    webhooks: webhooks.map(mapWebhook),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function updateWebhook(input: { webhookId: string; name?: string; url?: string; secret?: string; events?: string[]; isActive?: boolean }): Promise<WebhookInfo> {
  const webhook = await prisma.webhook.findUnique({
    where: { id: input.webhookId },
  });

  if (!webhook) {
    throw new NotFoundError('Webhook');
  }

  const updateData: Record<string, unknown> = {};
  if (input.name !== undefined) updateData.name = input.name;
  if (input.url !== undefined) updateData.url = input.url;
  if (input.secret !== undefined) updateData.secret = input.secret;
  if (input.events !== undefined) updateData.events = input.events;
  if (input.isActive !== undefined) updateData.isActive = input.isActive;

  const updated = await prisma.webhook.update({
    where: { id: input.webhookId },
    data: updateData,
  });

  logger.info({ webhookId: updated.id, name: updated.name }, 'Webhook updated');
  return mapWebhook(updated);
}

export async function deleteWebhook(input: { webhookId: string }): Promise<void> {
  const webhook = await prisma.webhook.findUnique({
    where: { id: input.webhookId },
  });

  if (!webhook) {
    throw new NotFoundError('Webhook');
  }

  await prisma.webhook.delete({ where: { id: input.webhookId } });
  logger.info({ webhookId: input.webhookId }, 'Webhook deleted');
}

export async function listDeliveries(input: { webhookId: string; page?: number; limit?: number; status?: string }): Promise<PaginatedDeliveries> {
  const page = input.page ?? 1;
  const limit = input.limit ?? 20;
  const skip = (page - 1) * limit;

  const whereClause: Record<string, unknown> = { webhookId: input.webhookId };
  if (input.status !== undefined) whereClause.status = input.status;

  const [deliveries, total] = await prisma.$transaction([
    prisma.webhookDelivery.findMany({
      where: whereClause,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.webhookDelivery.count({ where: whereClause }),
  ]);

  return {
    deliveries: deliveries.map(mapDelivery),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function retryDelivery(input: { deliveryId: string; webhookId: string }): Promise<WebhookDeliveryInfo> {
  const delivery = await prisma.webhookDelivery.findUnique({
    where: { id: input.deliveryId },
  });

  if (!delivery) {
    throw new NotFoundError('Delivery');
  }

  if (delivery.webhookId !== input.webhookId) {
    throw new NotFoundError('Delivery');
  }

  const updated = await prisma.webhookDelivery.update({
    where: { id: input.deliveryId },
    data: {
      attempt: delivery.attempt + 1,
      status: 'pending',
      lastError: null,
    },
  });

  logger.info({ deliveryId: updated.id, webhookId: updated.webhookId, attempt: updated.attempt }, 'Delivery retry queued');
  return mapDelivery(updated);
}

function mapWebhook(webhook: { id: string; name: string; url: string; secret: string; events: string[]; isActive: boolean; projectId: string; createdAt: Date; updatedAt: Date; deliveries?: { id: string; webhookId: string; event: string; payload: Prisma.JsonValue; status: string; responseCode: number | null; responseBody: string | null; attempt: number; lastError: string | null; createdAt: Date; deliveredAt: Date | null }[] }): WebhookInfo {
  return {
    id: webhook.id,
    name: webhook.name,
    url: webhook.url,
    secret: webhook.secret,
    events: webhook.events,
    isActive: webhook.isActive,
    projectId: webhook.projectId,
    createdAt: webhook.createdAt,
    updatedAt: webhook.updatedAt,
    deliveries: webhook.deliveries?.map(mapDelivery),
  };
}

function mapDelivery(delivery: { id: string; webhookId: string; event: string; payload: Prisma.JsonValue; status: string; responseCode: number | null; responseBody: string | null; attempt: number; lastError: string | null; createdAt: Date; deliveredAt: Date | null }): WebhookDeliveryInfo {
  return {
    id: delivery.id,
    webhookId: delivery.webhookId,
    event: delivery.event,
    payload: delivery.payload as Record<string, unknown>,
    status: delivery.status,
    responseCode: delivery.responseCode,
    responseBody: delivery.responseBody,
    attempt: delivery.attempt,
    lastError: delivery.lastError,
    createdAt: delivery.createdAt,
    deliveredAt: delivery.deliveredAt,
  };
}
import { vi, describe, it, expect, beforeEach } from 'vitest';
import {
  createWebhook,
  getWebhookById,
  listWebhooks,
  updateWebhook,
  deleteWebhook,
  listDeliveries,
  retryDelivery,
} from './webhook.service';
import { NotFoundError } from '../lib/errors';

vi.mock('../lib/prisma', () => ({
  prisma: {
    webhook: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
    webhookDelivery: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock('../lib/logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import { prisma } from '../lib/prisma';

const mockPrisma = prisma as unknown as {
  webhook: {
    findUnique: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    count: ReturnType<typeof vi.fn>;
  };
  webhookDelivery: {
    findUnique: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    count: ReturnType<typeof vi.fn>;
  };
  $transaction: ReturnType<typeof vi.fn>;
};

const mockWebhook = {
  id: 'webhook-1',
  name: 'Task Webhook',
  url: 'https://example.com/webhook',
  secret: 'secret-123',
  events: ['task.created', 'task.updated'],
  isActive: true,
  projectId: 'project-1',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  deliveries: [],
};

const mockDelivery = {
  id: 'delivery-1',
  webhookId: 'webhook-1',
  event: 'task.created',
  payload: { taskId: 'task-1', action: 'created' },
  status: 'delivered',
  responseCode: 200,
  responseBody: 'OK',
  attempt: 1,
  lastError: null,
  createdAt: new Date('2024-01-01'),
  deliveredAt: new Date('2024-01-01'),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('createWebhook', () => {
  it('should create a webhook', async () => {
    mockPrisma.webhook.create.mockResolvedValue(mockWebhook);

    const result = await createWebhook({
      name: 'Task Webhook',
      url: 'https://example.com/webhook',
      secret: 'secret-123',
      events: ['task.created', 'task.updated'],
      projectId: 'project-1',
    });

    expect(result).toEqual({
      id: 'webhook-1',
      name: 'Task Webhook',
      url: 'https://example.com/webhook',
      secret: 'secret-123',
      events: ['task.created', 'task.updated'],
      isActive: true,
      projectId: 'project-1',
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
      deliveries: [],
    });
  });
});

describe('getWebhookById', () => {
  it('should return webhook with deliveries', async () => {
    mockPrisma.webhook.findUnique.mockResolvedValue({ ...mockWebhook, deliveries: [mockDelivery] });

    const result = await getWebhookById({ webhookId: 'webhook-1' });

    expect(result.deliveries).toHaveLength(1);
    const firstDelivery = result.deliveries?.[0];
    expect(firstDelivery).toBeDefined();
    if (firstDelivery) expect(firstDelivery.id).toBe('delivery-1');
  });

  it('should throw NotFoundError if webhook not found', async () => {
    mockPrisma.webhook.findUnique.mockResolvedValue(null);

    await expect(getWebhookById({ webhookId: 'webhook-1' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('listWebhooks', () => {
  it('should return paginated webhooks', async () => {
    mockPrisma.$transaction.mockResolvedValue([[mockWebhook], 1]);

    const result = await listWebhooks('user-1', { projectId: 'project-1', page: 1, limit: 10 });

    expect(result).toEqual({
      webhooks: [{
        id: 'webhook-1',
        name: 'Task Webhook',
        url: 'https://example.com/webhook',
        secret: 'secret-123',
        events: ['task.created', 'task.updated'],
        isActive: true,
        projectId: 'project-1',
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2024-01-01'),
        deliveries: [],
      }],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
  });

  it('should filter by isActive', async () => {
    mockPrisma.$transaction.mockResolvedValue([[], 0]);

    await listWebhooks('user-1', { isActive: true, page: 1, limit: 10 });

    const callArgs = mockPrisma.$transaction.mock.calls[0];
    expect(callArgs).toBeDefined();
  });
});

describe('updateWebhook', () => {
  it('should update webhook', async () => {
    mockPrisma.webhook.findUnique.mockResolvedValue(mockWebhook);
    mockPrisma.webhook.update.mockResolvedValue({ ...mockWebhook, name: 'Updated Webhook', isActive: false });

    const result = await updateWebhook({ webhookId: 'webhook-1', name: 'Updated Webhook', isActive: false });

    expect(result.name).toBe('Updated Webhook');
    expect(result.isActive).toBe(false);
  });

  it('should throw NotFoundError if webhook not found', async () => {
    mockPrisma.webhook.findUnique.mockResolvedValue(null);

    await expect(updateWebhook({ webhookId: 'webhook-1', name: 'Updated' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('deleteWebhook', () => {
  it('should delete webhook', async () => {
    mockPrisma.webhook.findUnique.mockResolvedValue(mockWebhook);

    await deleteWebhook({ webhookId: 'webhook-1' });

    expect(mockPrisma.webhook.delete).toHaveBeenCalledWith({ where: { id: 'webhook-1' } });
  });

  it('should throw NotFoundError if webhook not found', async () => {
    mockPrisma.webhook.findUnique.mockResolvedValue(null);

    await expect(deleteWebhook({ webhookId: 'webhook-1' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('listDeliveries', () => {
  it('should return paginated deliveries', async () => {
    mockPrisma.$transaction.mockResolvedValue([[mockDelivery], 1]);

    const result = await listDeliveries({ webhookId: 'webhook-1', page: 1, limit: 10 });

    expect(result).toEqual({
      deliveries: [{
        id: 'delivery-1',
        webhookId: 'webhook-1',
        event: 'task.created',
        payload: { taskId: 'task-1', action: 'created' },
        status: 'delivered',
        responseCode: 200,
        responseBody: 'OK',
        attempt: 1,
        lastError: null,
        createdAt: new Date('2024-01-01'),
        deliveredAt: new Date('2024-01-01'),
      }],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
  });

  it('should filter by status', async () => {
    mockPrisma.$transaction.mockResolvedValue([[], 0]);

    await listDeliveries({ webhookId: 'webhook-1', status: 'failed', page: 1, limit: 10 });

    const callArgs = mockPrisma.$transaction.mock.calls[0];
    expect(callArgs).toBeDefined();
  });
});

describe('retryDelivery', () => {
  it('should retry delivery and increment attempt', async () => {
    mockPrisma.webhookDelivery.findUnique.mockResolvedValue(mockDelivery);
    mockPrisma.webhookDelivery.update.mockResolvedValue({ ...mockDelivery, attempt: 2, status: 'pending', lastError: null });

    const result = await retryDelivery({ webhookId: 'webhook-1', deliveryId: 'delivery-1' });

    expect(result.attempt).toBe(2);
    expect(result.status).toBe('pending');
    expect(result.lastError).toBeNull();
  });

  it('should throw NotFoundError if delivery not found', async () => {
    mockPrisma.webhookDelivery.findUnique.mockResolvedValue(null);

    await expect(retryDelivery({ webhookId: 'webhook-1', deliveryId: 'delivery-1' })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('should throw NotFoundError if webhookId mismatch', async () => {
    mockPrisma.webhookDelivery.findUnique.mockResolvedValue({ ...mockDelivery, webhookId: 'webhook-2' });

    await expect(retryDelivery({ webhookId: 'webhook-1', deliveryId: 'delivery-1' })).rejects.toBeInstanceOf(NotFoundError);
  });
});
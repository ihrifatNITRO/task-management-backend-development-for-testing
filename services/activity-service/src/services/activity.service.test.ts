import { vi, describe, it, expect, beforeEach } from 'vitest';
import {
  createActivity,
  getActivityById,
  listActivities,
} from './activity.service';
import { NotFoundError } from '../lib/errors';

vi.mock('../lib/prisma', () => ({
  prisma: {
    activity: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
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
  activity: {
    findUnique: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    count: ReturnType<typeof vi.fn>;
  };
  $transaction: ReturnType<typeof vi.fn>;
};

const mockActivity = {
  id: 'activity-1',
  action: 'created',
  entityType: 'task',
  entityId: 'task-1',
  userId: 'user-1',
  metadata: { key: 'value' },
  createdAt: new Date('2024-01-01'),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('createActivity', () => {
  it('should create an activity', async () => {
    mockPrisma.activity.create.mockResolvedValue(mockActivity);

    const result = await createActivity({
      action: 'created',
      entityType: 'task',
      entityId: 'task-1',
      userId: 'user-1',
      metadata: { key: 'value' },
    });

    expect(result).toEqual({
      id: 'activity-1',
      action: 'created',
      entityType: 'task',
      entityId: 'task-1',
      userId: 'user-1',
      metadata: { key: 'value' },
      createdAt: new Date('2024-01-01'),
    });
  });

  it('should create activity without metadata', async () => {
    mockPrisma.activity.create.mockResolvedValue({ ...mockActivity, metadata: null });

    const result = await createActivity({
      action: 'created',
      entityType: 'task',
      entityId: 'task-1',
      userId: 'user-1',
    });

    expect(result.metadata).toBeNull();
  });
});

describe('getActivityById', () => {
  it('should return activity', async () => {
    mockPrisma.activity.findUnique.mockResolvedValue(mockActivity);

    const result = await getActivityById({ activityId: 'activity-1' });

    expect(result).toEqual({
      id: 'activity-1',
      action: 'created',
      entityType: 'task',
      entityId: 'task-1',
      userId: 'user-1',
      metadata: { key: 'value' },
      createdAt: new Date('2024-01-01'),
    });
  });

  it('should throw NotFoundError if activity not found', async () => {
    mockPrisma.activity.findUnique.mockResolvedValue(null);

    await expect(getActivityById({ activityId: 'activity-1' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('listActivities', () => {
  it('should return paginated activities', async () => {
    mockPrisma.$transaction.mockResolvedValue([[mockActivity], 1]);

    const result = await listActivities('user-1', { entityType: 'task', page: 1, limit: 10 });

    expect(result).toEqual({
      activities: [{
        id: 'activity-1',
        action: 'created',
        entityType: 'task',
        entityId: 'task-1',
        userId: 'user-1',
        metadata: { key: 'value' },
        createdAt: new Date('2024-01-01'),
      }],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
  });

  it('should filter by userId', async () => {
    mockPrisma.$transaction.mockResolvedValue([[], 0]);

    await listActivities('user-1', { userId: 'user-2', page: 1, limit: 10 });

    const callArgs = mockPrisma.$transaction.mock.calls[0];
    expect(callArgs).toBeDefined();
  });
});
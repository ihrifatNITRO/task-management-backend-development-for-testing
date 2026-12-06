import { vi, describe, it, expect, beforeEach } from 'vitest';
import {
  createNotification,
  getNotificationById,
  listNotifications,
  updateNotification,
  markAllAsRead,
} from './notification.service';
import { NotFoundError } from '../lib/errors';

vi.mock('../lib/prisma', () => ({
  prisma: {
    notification: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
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
  notification: {
    findUnique: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    updateMany: ReturnType<typeof vi.fn>;
    count: ReturnType<typeof vi.fn>;
  };
  $transaction: ReturnType<typeof vi.fn>;
};

const mockNotification = {
  id: 'notification-1',
  type: 'task_assigned',
  title: 'Task Assigned',
  message: 'You have been assigned to task PROJ-1',
  userId: 'user-1',
  isRead: false,
  data: { taskId: 'task-1' },
  createdAt: new Date('2024-01-01'),
  readAt: null,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('createNotification', () => {
  it('should create a notification', async () => {
    mockPrisma.notification.create.mockResolvedValue(mockNotification);

    const result = await createNotification({
      type: 'task_assigned',
      title: 'Task Assigned',
      message: 'You have been assigned to task PROJ-1',
      userId: 'user-1',
      data: { taskId: 'task-1' },
    });

    expect(result).toEqual({
      id: 'notification-1',
      type: 'task_assigned',
      title: 'Task Assigned',
      message: 'You have been assigned to task PROJ-1',
      userId: 'user-1',
      isRead: false,
      data: { taskId: 'task-1' },
      createdAt: new Date('2024-01-01'),
      readAt: null,
    });
  });

  it('should create notification without data', async () => {
    mockPrisma.notification.create.mockResolvedValue({ ...mockNotification, data: null });

    const result = await createNotification({
      type: 'task_assigned',
      title: 'Task Assigned',
      message: 'You have been assigned to task PROJ-1',
      userId: 'user-1',
    });

    expect(result.data).toBeNull();
  });
});

describe('getNotificationById', () => {
  it('should return notification', async () => {
    mockPrisma.notification.findUnique.mockResolvedValue(mockNotification);

    const result = await getNotificationById({ notificationId: 'notification-1' });

    expect(result).toEqual({
      id: 'notification-1',
      type: 'task_assigned',
      title: 'Task Assigned',
      message: 'You have been assigned to task PROJ-1',
      userId: 'user-1',
      isRead: false,
      data: { taskId: 'task-1' },
      createdAt: new Date('2024-01-01'),
      readAt: null,
    });
  });

  it('should throw NotFoundError if notification not found', async () => {
    mockPrisma.notification.findUnique.mockResolvedValue(null);

    await expect(getNotificationById({ notificationId: 'notification-1' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('listNotifications', () => {
  it('should return paginated notifications', async () => {
    mockPrisma.$transaction.mockResolvedValue([[mockNotification], 1]);

    const result = await listNotifications('user-1', { userId: 'user-1', page: 1, limit: 10 });

    expect(result).toEqual({
      notifications: [{
        id: 'notification-1',
        type: 'task_assigned',
        title: 'Task Assigned',
        message: 'You have been assigned to task PROJ-1',
        userId: 'user-1',
        isRead: false,
        data: { taskId: 'task-1' },
        createdAt: new Date('2024-01-01'),
        readAt: null,
      }],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
  });

  it('should filter by isRead', async () => {
    mockPrisma.$transaction.mockResolvedValue([[], 0]);

    await listNotifications('user-1', { isRead: true, page: 1, limit: 10 });

    const callArgs = mockPrisma.$transaction.mock.calls[0];
    expect(callArgs).toBeDefined();
  });
});

describe('updateNotification', () => {
  it('should update notification and set readAt when marking as read', async () => {
    mockPrisma.notification.findUnique.mockResolvedValue(mockNotification);
    mockPrisma.notification.update.mockResolvedValue({ ...mockNotification, isRead: true, readAt: new Date('2024-01-02') });

    const result = await updateNotification('user-1', { notificationId: 'notification-1', isRead: true });

    expect(result.isRead).toBe(true);
    expect(result.readAt).toBeDefined();
  });

  it('should clear readAt when marking as unread', async () => {
    const readNotification = { ...mockNotification, isRead: true, readAt: new Date('2024-01-02') };
    mockPrisma.notification.findUnique.mockResolvedValue(readNotification);
    mockPrisma.notification.update.mockResolvedValue({ ...readNotification, isRead: false, readAt: null });

    const result = await updateNotification('user-1', { notificationId: 'notification-1', isRead: false });

    expect(result.isRead).toBe(false);
    expect(result.readAt).toBeNull();
  });

  it('should throw NotFoundError if notification not found', async () => {
    mockPrisma.notification.findUnique.mockResolvedValue(null);

    await expect(updateNotification('user-1', { notificationId: 'notification-1', isRead: true })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('should throw NotFoundError if user is not the owner', async () => {
    mockPrisma.notification.findUnique.mockResolvedValue({ ...mockNotification, userId: 'user-2' });

    await expect(updateNotification('user-1', { notificationId: 'notification-1', isRead: true })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('markAllAsRead', () => {
  it('should mark all unread notifications as read', async () => {
    mockPrisma.notification.updateMany.mockResolvedValue({ count: 5 });

    const count = await markAllAsRead('user-1', { userId: 'user-1' });

    expect(count).toBe(5);
    expect(mockPrisma.notification.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', isRead: false },
      data: { isRead: true, readAt: expect.any(Date) },
    });
  });
});
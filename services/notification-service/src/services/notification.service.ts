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
  WorkspaceMemberAddedEvent,
  UserRegisteredEvent,
} from '../types/events';
import * as nodemailer from 'nodemailer';
import { Prisma } from '@prisma/client';

export interface NotificationInfo {
  id: string;
  type: string;
  title: string;
  message: string;
  userId: string;
  isRead: boolean;
  data: Record<string, unknown> | null;
  createdAt: Date;
  readAt: Date | null;
}

export interface PaginatedNotifications {
  notifications: NotificationInfo[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

let emailTransporter: nodemailer.Transporter | null = null;

function getEmailTransporter(): nodemailer.Transporter {
  if (!emailTransporter) {
    emailTransporter = nodemailer.createTransport({
      host: process.env.MAILPIT_HOST ?? 'localhost',
      port: parseInt(process.env.MAILPIT_PORT ?? '1025', 10),
      secure: false,
    });
  }
  return emailTransporter;
}

async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  try {
    const transporter = getEmailTransporter();
    await transporter.sendMail({
      from: process.env.MAIL_FROM ?? 'noreply@example.com',
      to,
      subject,
      html,
    });
    logger.debug({ to, subject }, 'Email sent');
  } catch (err) {
    logger.error({ to, subject, err }, 'Failed to send email');
  }
}

async function createNotificationAndEmail(
  userId: string,
  type: string,
  title: string,
  message: string,
  data: Record<string, unknown>,
  email?: string
): Promise<void> {
  await prisma.notification.create({
    data: {
      type,
      title,
      message,
      userId,
      data: data as Prisma.InputJsonValue,
    },
  });

  logger.info({ userId, type, title }, 'Notification created');

  if (email) {
    const html = `
      <h1>${title}</h1>
      <p>${message}</p>
      <pre>${JSON.stringify(data, null, 2)}</pre>
    `;
    await sendEmail(email, title, html);
  }
}

async function getUserEmail(userId: string): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true },
  });
  return user?.email ?? null;
}

async function handleTaskCreated(event: TaskCreatedEvent): Promise<void> {
  const { taskId, key, title, assigneeId, reporterId } = event.payload;

  if (assigneeId) {
    const email = await getUserEmail(assigneeId);
    await createNotificationAndEmail(
      assigneeId,
      'task.created',
      `New task assigned: ${key}`,
      `You have been assigned to task "${title}" (${key})`,
      { taskId, key, title, status: event.payload.status },
      email ?? undefined
    );
  }

  if (reporterId && reporterId !== assigneeId) {
    const email = await getUserEmail(reporterId);
    await createNotificationAndEmail(
      reporterId,
      'task.created',
      `Task created: ${key}`,
      `Task "${title}" (${key}) has been created`,
      { taskId, key, title, status: event.payload.status },
      email ?? undefined
    );
  }
}

async function handleTaskUpdated(event: TaskUpdatedEvent): Promise<void> {
  const { taskId, key, title, assigneeId, changedFields } = event.payload;

  // Notify on significant changes
  const significantFields = ['status', 'priority', 'assigneeId', 'title', 'description'];
  const hasSignificantChange = changedFields.some((f) => significantFields.includes(f));

  if (hasSignificantChange && assigneeId) {
    const email = await getUserEmail(assigneeId);
    await createNotificationAndEmail(
      assigneeId,
      'task.updated',
      `Task updated: ${key}`,
      `Task "${title}" (${key}) has been updated. Changed: ${changedFields.join(', ')}`,
      { taskId, key, title, changedFields, status: event.payload.status, priority: event.payload.priority },
      email ?? undefined
    );
  }
}

async function handleTaskMoved(event: TaskMovedEvent): Promise<void> {
  // Get task details to find assignee
  const task = await prisma.task.findUnique({
    where: { id: event.payload.taskId },
    select: { assigneeId: true, title: true, key: true },
  });

  if (task?.assigneeId) {
    const email = await getUserEmail(task.assigneeId);
    await createNotificationAndEmail(
      task.assigneeId,
      'task.moved',
      `Task moved: ${event.payload.key}`,
      `Task "${task.title}" (${event.payload.key}) has been moved to a new column`,
      { taskId: event.payload.taskId, key: event.payload.key, fromColumnId: event.payload.fromColumnId, toColumnId: event.payload.toColumnId },
      email ?? undefined
    );
  }
}

async function handleTaskDeleted(event: TaskDeletedEvent): Promise<void> {
  // Notifications for deleted tasks might not be needed
  logger.debug({ taskId: event.payload.taskId }, 'Task deleted event received');
}

async function handleCommentCreated(event: CommentCreatedEvent): Promise<void> {
  const { commentId, content, taskId, authorId } = event.payload;

  // Get task to find assignee and reporter
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { assigneeId: true, reporterId: true, title: true, key: true },
  });

  if (!task) return;

  // Notify assignee
  if (task.assigneeId && task.assigneeId !== authorId) {
    const email = await getUserEmail(task.assigneeId);
    await createNotificationAndEmail(
      task.assigneeId,
      'comment.created',
      `New comment on ${task.key}`,
      `New comment on task "${task.title}" (${task.key})`,
      { commentId, taskId, taskKey: task.key, content: content.substring(0, 200) },
      email ?? undefined
    );
  }

  // Notify reporter
  if (task.reporterId && task.reporterId !== authorId && task.reporterId !== task.assigneeId) {
    const email = await getUserEmail(task.reporterId);
    await createNotificationAndEmail(
      task.reporterId,
      'comment.created',
      `New comment on ${task.key}`,
      `New comment on task "${task.title}" (${task.key})`,
      { commentId, taskId, taskKey: task.key, content: content.substring(0, 200) },
      email ?? undefined
    );
  }

  // TODO: Parse @mentions and notify mentioned users
}

async function handleCommentUpdated(event: CommentUpdatedEvent): Promise<void> {
  logger.debug({ commentId: event.payload.commentId }, 'Comment updated event received');
}

async function handleCommentDeleted(event: CommentDeletedEvent): Promise<void> {
  logger.debug({ commentId: event.payload.commentId }, 'Comment deleted event received');
}

async function handleAttachmentUploaded(event: AttachmentUploadedEvent): Promise<void> {
  const { attachmentId, filename, taskId, uploadedBy } = event.payload;

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { assigneeId: true, reporterId: true, title: true, key: true },
  });

  if (!task) return;

  if (task.assigneeId && task.assigneeId !== uploadedBy) {
    const email = await getUserEmail(task.assigneeId);
    await createNotificationAndEmail(
      task.assigneeId,
      'attachment.uploaded',
      `New attachment on ${task.key}`,
      `File "${filename}" was uploaded to task "${task.title}" (${task.key})`,
      { attachmentId, taskId, taskKey: task.key, filename },
      email ?? undefined
    );
  }

  if (task.reporterId && task.reporterId !== uploadedBy && task.reporterId !== task.assigneeId) {
    const email = await getUserEmail(task.reporterId);
    await createNotificationAndEmail(
      task.reporterId,
      'attachment.uploaded',
      `New attachment on ${task.key}`,
      `File "${filename}" was uploaded to task "${task.title}" (${task.key})`,
      { attachmentId, taskId, taskKey: task.key, filename },
      email ?? undefined
    );
  }
}

async function handleWorkspaceMemberAdded(event: WorkspaceMemberAddedEvent): Promise<void> {
  const { userId, workspaceId, role } = event.payload;
  const email = await getUserEmail(userId);
  await createNotificationAndEmail(
    userId,
    'workspace.member.added',
    'Added to workspace',
    `You have been added to a workspace as ${role}`,
    { workspaceId, role },
    email ?? undefined
  );
}

async function handleUserRegistered(event: UserRegisteredEvent): Promise<void> {
  const { userId, email, name } = event.payload;
  if (email) {
    await sendEmail(
      email,
      'Welcome!',
      `<h1>Welcome${name ? `, ${name}` : ''}!</h1><p>Thanks for registering.</p>`
    );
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
  unsubscribers.push(await subscribeToChannel(EVENT_CHANNELS.WORKSPACE_MEMBER_ADDED, handleWorkspaceMemberAdded));
  unsubscribers.push(await subscribeToChannel(EVENT_CHANNELS.USER_REGISTERED, handleUserRegistered));

  logger.info('Notification event consumers started');
  return unsubscribers;
}

export async function stopEventConsumers(unsubscribers: (() => Promise<void>)[]): Promise<void> {
  await Promise.all(unsubscribers.map((unsub) => unsub()));
  logger.info('Notification event consumers stopped');
}

export async function healthCheckNotification(): Promise<{ healthy: boolean; redis?: { healthy: boolean; latencyMs?: number } }> {
  const redisHealth = await healthCheckRedis();
  return {
    healthy: redisHealth.healthy,
    redis: redisHealth,
  };
}

export async function createNotification(input: { type: string; title: string; message: string; userId: string; data?: Record<string, unknown> }): Promise<NotificationInfo> {
  const notification = await prisma.notification.create({
    data: {
      type: input.type,
      title: input.title,
      message: input.message,
      userId: input.userId,
      data: (input.data ?? Prisma.JsonNull) as Prisma.InputJsonValue,
    },
  });

  logger.info({ notificationId: notification.id, type: notification.type, userId: notification.userId }, 'Notification created');
  return mapNotification(notification);
}

export async function getNotificationById(input: { notificationId: string }): Promise<NotificationInfo> {
  const notification = await prisma.notification.findUnique({
    where: { id: input.notificationId },
  });

  if (!notification) {
    throw new NotFoundError('Notification');
  }

  return mapNotification(notification);
}

export async function listNotifications(_userId: string, input: { page?: number; limit?: number; userId?: string; isRead?: boolean; type?: string }): Promise<PaginatedNotifications> {
  const page = input.page ?? 1;
  const limit = input.limit ?? 20;
  const skip = (page - 1) * limit;

  const whereClause: Record<string, unknown> = {};
  if (input.userId !== undefined) whereClause.userId = input.userId;
  if (input.isRead !== undefined) whereClause.isRead = input.isRead;
  if (input.type !== undefined) whereClause.type = input.type;

  const [notifications, total] = await prisma.$transaction([
    prisma.notification.findMany({
      where: whereClause,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.notification.count({ where: whereClause }),
  ]);

  return {
    notifications: notifications.map(mapNotification),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function updateNotification(userId: string, input: { notificationId: string; isRead?: boolean }): Promise<NotificationInfo> {
  const notification = await prisma.notification.findUnique({
    where: { id: input.notificationId },
  });

  if (!notification) {
    throw new NotFoundError('Notification');
  }

  if (notification.userId !== userId) {
    throw new NotFoundError('Notification');
  }

  const updated = await prisma.notification.update({
    where: { id: input.notificationId },
    data: {
      isRead: input.isRead ?? notification.isRead,
      readAt: input.isRead === true ? new Date() : (input.isRead === false ? null : notification.readAt),
    },
  });

  logger.info({ notificationId: updated.id, userId, isRead: updated.isRead }, 'Notification updated');
  return mapNotification(updated);
}

export async function markAllAsRead(userId: string, _input: unknown): Promise<number> {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });

  logger.info({ userId, count: result.count }, 'All notifications marked as read');
  return result.count;
}

function mapNotification(notification: { id: string; type: string; title: string; message: string; userId: string; isRead: boolean; data: Prisma.JsonValue | null; createdAt: Date; readAt: Date | null }): NotificationInfo {
  return {
    id: notification.id,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    userId: notification.userId,
    isRead: notification.isRead,
    data: notification.data as Record<string, unknown> | null,
    createdAt: notification.createdAt,
    readAt: notification.readAt,
  };
}
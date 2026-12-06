import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { NotFoundError } from '../lib/errors';
import { subscribeToChannel, healthCheckRedis } from '../lib/redis-pubsub';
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
  WorkspaceMemberRemovedEvent,
  WorkspaceMemberRoleChangedEvent,
  UserRegisteredEvent,
} from '../types/events';
import { Prisma } from '@prisma/client';

export interface ActivityInfo {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  userId: string;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

export interface PaginatedActivities {
  activities: ActivityInfo[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const processedEvents = new Set<string>();

function generateEventId(event: { type: string; payload: { taskId?: string; commentId?: string; attachmentId?: string; userId?: string; workspaceId?: string } }): string {
  const payload = event.payload as Record<string, unknown>;
  const entityId = payload.taskId ?? payload.commentId ?? payload.attachmentId ?? payload.userId ?? payload.workspaceId ?? 'unknown';
  return `${event.type}:${entityId}:${event.timestamp}`;
}

async function createActivityRecord(action: string, entityType: string, entityId: string, userId: string, metadata: Record<string, unknown>): Promise<void> {
  try {
    await prisma.activity.create({
      data: {
        action,
        entityType,
        entityId,
        userId,
        metadata: metadata as Prisma.InputJsonValue,
      },
    });
  } catch (err) {
    logger.error({ action, entityType, entityId, userId, err }, 'Failed to create activity record');
  }
}

async function handleTaskCreated(event: TaskCreatedEvent): Promise<void> {
  const eventId = generateEventId(event);
  if (processedEvents.has(eventId)) return;
  processedEvents.add(eventId);

  await createActivityRecord(
    'task.created',
    'task',
    event.payload.taskId,
    event.payload.reporterId,
    {
      key: event.payload.key,
      title: event.payload.title,
      status: event.payload.status,
      priority: event.payload.priority,
      projectId: event.payload.projectId,
      boardId: event.payload.boardId,
      columnId: event.payload.columnId,
      assigneeId: event.payload.assigneeId,
    },
  );
  logger.debug({ taskId: event.payload.taskId }, 'Activity recorded for task.created');
}

async function handleTaskUpdated(event: TaskUpdatedEvent): Promise<void> {
  const eventId = generateEventId(event);
  if (processedEvents.has(eventId)) return;
  processedEvents.add(eventId);

  await createActivityRecord(
    'task.updated',
    'task',
    event.payload.taskId,
    event.payload.assigneeId ?? event.payload.reporterId,
    {
      key: event.payload.key,
      title: event.payload.title,
      changedFields: event.payload.changedFields,
      status: event.payload.status,
      priority: event.payload.priority,
    },
  );
  logger.debug({ taskId: event.payload.taskId }, 'Activity recorded for task.updated');
}

async function handleTaskMoved(event: TaskMovedEvent): Promise<void> {
  const eventId = generateEventId(event);
  if (processedEvents.has(eventId)) return;
  processedEvents.add(eventId);

  await createActivityRecord(
    'task.moved',
    'task',
    event.payload.taskId,
    'system',
    {
      key: event.payload.key,
      fromColumnId: event.payload.fromColumnId,
      toColumnId: event.payload.toColumnId,
      fromPosition: event.payload.fromPosition,
      toPosition: event.payload.toPosition,
      boardId: event.payload.boardId,
    },
  );
  logger.debug({ taskId: event.payload.taskId }, 'Activity recorded for task.moved');
}

async function handleTaskDeleted(event: TaskDeletedEvent): Promise<void> {
  const eventId = generateEventId(event);
  if (processedEvents.has(eventId)) return;
  processedEvents.add(eventId);

  await createActivityRecord(
    'task.deleted',
    'task',
    event.payload.taskId,
    'system',
    {
      projectId: event.payload.projectId,
    },
  );
  logger.debug({ taskId: event.payload.taskId }, 'Activity recorded for task.deleted');
}

async function handleCommentCreated(event: CommentCreatedEvent): Promise<void> {
  const eventId = generateEventId(event);
  if (processedEvents.has(eventId)) return;
  processedEvents.add(eventId);

  await createActivityRecord(
    'comment.created',
    'comment',
    event.payload.commentId,
    event.payload.authorId,
    {
      taskId: event.payload.taskId,
      content: event.payload.content.substring(0, 200),
      parentId: event.payload.parentId,
    },
  );
  logger.debug({ commentId: event.payload.commentId }, 'Activity recorded for comment.created');
}

async function handleCommentUpdated(event: CommentUpdatedEvent): Promise<void> {
  const eventId = generateEventId(event);
  if (processedEvents.has(eventId)) return;
  processedEvents.add(eventId);

  await createActivityRecord(
    'comment.updated',
    'comment',
    event.payload.commentId,
    event.payload.authorId,
    {
      taskId: event.payload.taskId,
      content: event.payload.content.substring(0, 200),
    },
  );
  logger.debug({ commentId: event.payload.commentId }, 'Activity recorded for comment.updated');
}

async function handleCommentDeleted(event: CommentDeletedEvent): Promise<void> {
  const eventId = generateEventId(event);
  if (processedEvents.has(eventId)) return;
  processedEvents.add(eventId);

  await createActivityRecord(
    'comment.deleted',
    'comment',
    event.payload.commentId,
    'system',
    {
      taskId: event.payload.taskId,
    },
  );
  logger.debug({ commentId: event.payload.commentId }, 'Activity recorded for comment.deleted');
}

async function handleAttachmentUploaded(event: AttachmentUploadedEvent): Promise<void> {
  const eventId = generateEventId(event);
  if (processedEvents.has(eventId)) return;
  processedEvents.add(eventId);

  await createActivityRecord(
    'attachment.uploaded',
    'attachment',
    event.payload.attachmentId,
    event.payload.uploadedBy,
    {
      taskId: event.payload.taskId,
      filename: event.payload.filename,
      originalName: event.payload.originalName,
      mimeType: event.payload.mimeType,
      size: event.payload.size,
    },
  );
  logger.debug({ attachmentId: event.payload.attachmentId }, 'Activity recorded for attachment.uploaded');
}

async function handleWorkspaceMemberAdded(event: WorkspaceMemberAddedEvent): Promise<void> {
  const eventId = generateEventId(event);
  if (processedEvents.has(eventId)) return;
  processedEvents.add(eventId);

  await createActivityRecord(
    'workspace.member.added',
    'workspace_member',
    event.payload.userId,
    event.payload.addedBy,
    {
      workspaceId: event.payload.workspaceId,
      role: event.payload.role,
    },
  );
  logger.debug({ workspaceId: event.payload.workspaceId, userId: event.payload.userId }, 'Activity recorded for workspace.member.added');
}

async function handleWorkspaceMemberRemoved(event: WorkspaceMemberRemovedEvent): Promise<void> {
  const eventId = generateEventId(event);
  if (processedEvents.has(eventId)) return;
  processedEvents.add(eventId);

  await createActivityRecord(
    'workspace.member.removed',
    'workspace_member',
    event.payload.userId,
    event.payload.removedBy,
    {
      workspaceId: event.payload.workspaceId,
    },
  );
  logger.debug({ workspaceId: event.payload.workspaceId, userId: event.payload.userId }, 'Activity recorded for workspace.member.removed');
}

async function handleWorkspaceMemberRoleChanged(event: WorkspaceMemberRoleChangedEvent): Promise<void> {
  const eventId = generateEventId(event);
  if (processedEvents.has(eventId)) return;
  processedEvents.add(eventId);

  await createActivityRecord(
    'workspace.member.role_changed',
    'workspace_member',
    event.payload.userId,
    event.payload.changedBy,
    {
      workspaceId: event.payload.workspaceId,
      oldRole: event.payload.oldRole,
      newRole: event.payload.newRole,
    },
  );
  logger.debug({ workspaceId: event.payload.workspaceId, userId: event.payload.userId }, 'Activity recorded for workspace.member.role_changed');
}

async function handleUserRegistered(event: UserRegisteredEvent): Promise<void> {
  const eventId = generateEventId(event);
  if (processedEvents.has(eventId)) return;
  processedEvents.add(eventId);

  await createActivityRecord(
    'user.registered',
    'user',
    event.payload.userId,
    event.payload.userId,
    {
      email: event.payload.email,
      name: event.payload.name,
    },
  );
  logger.debug({ userId: event.payload.userId }, 'Activity recorded for user.registered');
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
  unsubscribers.push(await subscribeToChannel(EVENT_CHANNELS.WORKSPACE_MEMBER_REMOVED, handleWorkspaceMemberRemoved));
  unsubscribers.push(await subscribeToChannel(EVENT_CHANNELS.WORKSPACE_MEMBER_ROLE_CHANGED, handleWorkspaceMemberRoleChanged));
  unsubscribers.push(await subscribeToChannel(EVENT_CHANNELS.USER_REGISTERED, handleUserRegistered));

  logger.info('All event consumers started');
  return unsubscribers;
}

export async function stopEventConsumers(unsubscribers: (() => Promise<void>)[]): Promise<void> {
  await Promise.all(unsubscribers.map((unsub) => unsub()));
  logger.info('All event consumers stopped');
}

export async function healthCheckActivity(): Promise<{ healthy: boolean; redis?: { healthy: boolean; latencyMs?: number } }> {
  const redisHealth = await healthCheckRedis();
  return {
    healthy: redisHealth.healthy,
    redis: redisHealth,
  };
}

export async function createActivity(input: { action: string; entityType: string; entityId: string; userId: string; metadata?: Record<string, unknown> }): Promise<ActivityInfo> {
  const activity = await prisma.activity.create({
    data: {
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      userId: input.userId,
      metadata: (input.metadata ?? Prisma.JsonNull) as Prisma.InputJsonValue,
    },
  });

  logger.info({ activityId: activity.id, action: activity.action, entityType: activity.entityType, entityId: activity.entityId, userId: activity.userId }, 'Activity created');
  return mapActivity(activity);
}

export async function getActivityById(input: { activityId: string }): Promise<ActivityInfo> {
  const activity = await prisma.activity.findUnique({
    where: { id: input.activityId },
  });

  if (!activity) {
    throw new NotFoundError('Activity');
  }

  return mapActivity(activity);
}

export async function listActivities(_userId: string, input: { page?: number; limit?: number; entityType?: string; entityId?: string; userId?: string; action?: string }): Promise<PaginatedActivities> {
  const page = input.page ?? 1;
  const limit = input.limit ?? 20;
  const skip = (page - 1) * limit;

  const whereClause: Record<string, unknown> = {};
  if (input.entityType !== undefined) whereClause.entityType = input.entityType;
  if (input.entityId !== undefined) whereClause.entityId = input.entityId;
  if (input.userId !== undefined) whereClause.userId = input.userId;
  if (input.action !== undefined) whereClause.action = input.action;

  const [activities, total] = await prisma.$transaction([
    prisma.activity.findMany({
      where: whereClause,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.activity.count({ where: whereClause }),
  ]);

  return {
    activities: activities.map(mapActivity),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

function mapActivity(activity: { id: string; action: string; entityType: string; entityId: string; userId: string; metadata: Prisma.JsonValue | null; createdAt: Date }): ActivityInfo {
  return {
    id: activity.id,
    action: activity.action,
    entityType: activity.entityType,
    entityId: activity.entityId,
    userId: activity.userId,
    metadata: activity.metadata as Record<string, unknown> | null,
    createdAt: activity.createdAt,
  };
}
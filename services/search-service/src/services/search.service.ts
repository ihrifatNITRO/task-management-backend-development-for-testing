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
import { Prisma } from '@prisma/client';

export interface SearchResult {
  id: string;
  entityType: string;
  entityId: string;
  title: string;
  content: string;
  projectId: string;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
  rank?: number;
}

export interface PaginatedSearchResults {
  results: SearchResult[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SavedSearchInfo {
  id: string;
  name: string;
  query: string;
  filters: Record<string, unknown>;
  userId: string;
  projectId: string | null;
  isShared: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginatedSavedSearches {
  savedSearches: SavedSearchInfo[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

async function handleTaskCreated(event: TaskCreatedEvent): Promise<void> {
  const { taskId, key, title, description, status, priority, projectId, assigneeId, reporterId, dueDate, startDate } = event.payload;

  const content = [
    title,
    description ?? '',
    `Key: ${key}`,
    `Status: ${status}`,
    `Priority: ${priority}`,
    assigneeId ? `Assignee: ${assigneeId}` : '',
    `Reporter: ${reporterId}`,
    dueDate ? `Due: ${dueDate}` : '',
    startDate ? `Start: ${startDate}` : '',
  ].filter(Boolean).join(' ');

  await prisma.searchIndex.upsert({
    where: { entityType_entityId: { entityType: 'task', entityId: taskId } },
    create: {
      entityType: 'task',
      entityId: taskId,
      title: `${key}: ${title}`,
      content,
      projectId,
      metadata: { status, priority, assigneeId, reporterId, dueDate, startDate } as Prisma.InputJsonValue,
    },
    update: {
      title: `${key}: ${title}`,
      content,
      projectId,
      metadata: { status, priority, assigneeId, reporterId, dueDate, startDate } as Prisma.InputJsonValue,
    },
  });

  logger.debug({ taskId, key }, 'Search index created/updated for task.created');
}

async function handleTaskUpdated(event: TaskUpdatedEvent): Promise<void> {
  const { taskId, key, title, description, status, priority, projectId, assigneeId, reporterId, dueDate, startDate, completedAt } = event.payload;

  const existing = await prisma.searchIndex.findUnique({
    where: { entityType_entityId: { entityType: 'task', entityId: taskId } },
  });

  if (!existing) return;

  const content = [
    title,
    description ?? '',
    `Key: ${key}`,
    `Status: ${status}`,
    `Priority: ${priority}`,
    assigneeId ? `Assignee: ${assigneeId}` : '',
    `Reporter: ${reporterId}`,
    dueDate ? `Due: ${dueDate}` : '',
    startDate ? `Start: ${startDate}` : '',
    completedAt ? `Completed: ${completedAt}` : '',
  ].filter(Boolean).join(' ');

  await prisma.searchIndex.update({
    where: { entityType_entityId: { entityType: 'task', entityId: taskId } },
    data: {
      title: `${key}: ${title}`,
      content,
      projectId,
      metadata: { status, priority, assigneeId, reporterId, dueDate, startDate, completedAt } as Prisma.InputJsonValue,
    },
  });

  logger.debug({ taskId, key }, 'Search index updated for task.updated');
}

async function handleTaskMoved(event: TaskMovedEvent): Promise<void> {
  const { taskId, key, toColumnId } = event.payload;

  const existing = await prisma.searchIndex.findUnique({
    where: { entityType_entityId: { entityType: 'task', entityId: taskId } },
  });

  if (!existing) return;

  const metadata = existing.metadata as Record<string, unknown> | null;
  const newMetadata = {
    ...metadata,
    columnId: toColumnId,
  } as Prisma.InputJsonValue;

  await prisma.searchIndex.update({
    where: { entityType_entityId: { entityType: 'task', entityId: taskId } },
    data: { metadata: newMetadata },
  });

  logger.debug({ taskId, key, toColumnId }, 'Search index updated for task.moved');
}

async function handleTaskDeleted(event: TaskDeletedEvent): Promise<void> {
  const { taskId } = event.payload;

  await prisma.searchIndex.delete({
    where: { entityType_entityId: { entityType: 'task', entityId: taskId } },
  }).catch(() => {}); // Ignore if not found

  logger.debug({ taskId }, 'Search index deleted for task.deleted');
}

async function handleCommentCreated(event: CommentCreatedEvent): Promise<void> {
  const { commentId, content, taskId, authorId } = event.payload;

  await updateTaskSearchContent(taskId, content);
  logger.debug({ commentId, taskId }, 'Search index updated for comment.created');
}

async function handleCommentUpdated(event: CommentUpdatedEvent): Promise<void> {
  const { commentId, content, taskId } = event.payload;

  await updateTaskSearchContent(taskId, content);
  logger.debug({ commentId, taskId }, 'Search index updated for comment.updated');
}

async function handleCommentDeleted(event: CommentDeletedEvent): Promise<void> {
  const { taskId } = event.payload;

  await updateTaskSearchContent(taskId);
  logger.debug({ taskId }, 'Search index updated for comment.deleted');
}

async function handleAttachmentUploaded(event: AttachmentUploadedEvent): Promise<void> {
  const { attachmentId, filename, originalName, mimeType, size, taskId } = event.payload;

  await updateTaskSearchContent(taskId, `${filename} ${originalName} ${mimeType}`);
  logger.debug({ attachmentId, taskId }, 'Search index updated for attachment.uploaded');
}

async function updateTaskSearchContent(taskId: string, additionalContent?: string): Promise<void> {
  const existing = await prisma.searchIndex.findUnique({
    where: { entityType_entityId: { entityType: 'task', entityId: taskId } },
  });

  if (!existing) return;

  let newContent = existing.content;
  if (additionalContent) {
    newContent = `${existing.content} ${additionalContent}`;
  }

  await prisma.searchIndex.update({
    where: { entityType_entityId: { entityType: 'task', entityId: taskId } },
    data: { content: newContent },
  });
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

  logger.info('Search event consumers started');
  return unsubscribers;
}

export async function stopEventConsumers(unsubscribers: (() => Promise<void>)[]): Promise<void> {
  await Promise.all(unsubscribers.map((unsub) => unsub()));
  logger.info('Search event consumers stopped');
}

export async function healthCheckSearch(): Promise<{ healthy: boolean; redis?: { healthy: boolean; latencyMs?: number } }> {
  const redisHealth = await healthCheckRedis();
  return {
    healthy: redisHealth.healthy,
    redis: redisHealth,
  };
}

export async function search(input: { q: string; page?: number; limit?: number; entityType?: string; projectId?: string }): Promise<PaginatedSearchResults> {
  const page = input.page ?? 1;
  const limit = input.limit ?? 10;
  const skip = (page - 1) * limit;

  const whereClause: Record<string, unknown> = {
    OR: [
      { title: { contains: input.q, mode: 'insensitive' } },
      { content: { contains: input.q, mode: 'insensitive' } },
    ],
  };
  if (input.entityType !== undefined) whereClause.entityType = input.entityType;
  if (input.projectId !== undefined) whereClause.projectId = input.projectId;

  const [results, total] = await prisma.$transaction([
    prisma.searchIndex.findMany({
      where: whereClause,
      skip,
      take: limit,
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.searchIndex.count({ where: whereClause }),
  ]);

  return {
    results: results.map(mapSearchResult),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function indexEntity(input: { entityType: string; entityId: string; title: string; content: string; projectId: string; metadata?: Record<string, unknown> }): Promise<SearchResult> {
  const existing = await prisma.searchIndex.findUnique({
    where: { entityType_entityId: { entityType: input.entityType, entityId: input.entityId } },
  });

  let result;
  if (existing) {
    result = await prisma.searchIndex.update({
      where: { entityType_entityId: { entityType: input.entityType, entityId: input.entityId } },
      data: {
        title: input.title,
        content: input.content,
        projectId: input.projectId,
        metadata: (input.metadata ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      },
    });
    logger.info({ indexId: result.id, entityType: result.entityType, entityId: result.entityId }, 'Search index updated');
  } else {
    result = await prisma.searchIndex.create({
      data: {
        entityType: input.entityType,
        entityId: input.entityId,
        title: input.title,
        content: input.content,
        projectId: input.projectId,
        metadata: (input.metadata ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      },
    });
    logger.info({ indexId: result.id, entityType: result.entityType, entityId: result.entityId }, 'Search index created');
  }

  return mapSearchResult(result);
}

export async function updateIndex(input: { indexId: string; title?: string; content?: string; metadata?: Record<string, unknown> }): Promise<SearchResult> {
  const existing = await prisma.searchIndex.findUnique({
    where: { id: input.indexId },
  });

  if (!existing) {
    throw new NotFoundError('Search index');
  }

  const updateData: Record<string, unknown> = {};
  if (input.title !== undefined) updateData.title = input.title;
  if (input.content !== undefined) updateData.content = input.content;
  if (input.metadata !== undefined) updateData.metadata = (input.metadata ?? Prisma.JsonNull) as Prisma.InputJsonValue;

  const result = await prisma.searchIndex.update({
    where: { id: input.indexId },
    data: updateData,
  });

  logger.info({ indexId: result.id, entityType: result.entityType, entityId: result.entityId }, 'Search index updated');
  return mapSearchResult(result);
}

export async function deleteIndex(input: { indexId: string }): Promise<void> {
  const existing = await prisma.searchIndex.findUnique({
    where: { id: input.indexId },
  });

  if (!existing) {
    throw new NotFoundError('Search index');
  }

  await prisma.searchIndex.delete({ where: { id: input.indexId } });
  logger.info({ indexId: input.indexId }, 'Search index deleted');
}

export async function createSavedSearch(userId: string, input: { name: string; query: string; filters?: Record<string, unknown>; projectId?: string; isShared?: boolean }): Promise<SavedSearchInfo> {
  const savedSearch = await prisma.savedSearch.create({
    data: {
      name: input.name,
      query: input.query,
      filters: (input.filters ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      userId,
      projectId: input.projectId ?? null,
      isShared: input.isShared ?? false,
    },
  });

  logger.info({ savedSearchId: savedSearch.id, userId, name: savedSearch.name }, 'Saved search created');
  return mapSavedSearch(savedSearch);
}

export async function getSavedSearchById(input: { savedSearchId: string }): Promise<SavedSearchInfo> {
  const savedSearch = await prisma.savedSearch.findUnique({
    where: { id: input.savedSearchId },
  });

  if (!savedSearch) {
    throw new NotFoundError('Saved search');
  }

  return mapSavedSearch(savedSearch);
}

export async function updateSavedSearch(userId: string, input: { savedSearchId: string; name?: string; query?: string; filters?: Record<string, unknown>; isShared?: boolean }): Promise<SavedSearchInfo> {
  const savedSearch = await prisma.savedSearch.findUnique({
    where: { id: input.savedSearchId },
  });

  if (!savedSearch) {
    throw new NotFoundError('Saved search');
  }

  if (savedSearch.userId !== userId) {
    throw new NotFoundError('Saved search');
  }

  const updateData: Record<string, unknown> = {};
  if (input.name !== undefined) updateData.name = input.name;
  if (input.query !== undefined) updateData.query = input.query;
  if (input.filters !== undefined) updateData.filters = input.filters as Prisma.InputJsonValue | null;
  if (input.isShared !== undefined) updateData.isShared = input.isShared;

  const result = await prisma.savedSearch.update({
    where: { id: input.savedSearchId },
    data: updateData,
  });

  logger.info({ savedSearchId: result.id, userId }, 'Saved search updated');
  return mapSavedSearch(result);
}

export async function deleteSavedSearch(userId: string, input: { savedSearchId: string }): Promise<void> {
  const savedSearch = await prisma.savedSearch.findUnique({
    where: { id: input.savedSearchId },
  });

  if (!savedSearch) {
    throw new NotFoundError('Saved search');
  }

  if (savedSearch.userId !== userId) {
    throw new NotFoundError('Saved search');
  }

  await prisma.savedSearch.delete({ where: { id: input.savedSearchId } });
  logger.info({ savedSearchId: input.savedSearchId, userId }, 'Saved search deleted');
}

export async function listSavedSearches(userId: string, input: { page?: number; limit?: number; userId?: string; projectId?: string }): Promise<PaginatedSavedSearches> {
  const page = input.page ?? 1;
  const limit = input.limit ?? 10;
  const skip = (page - 1) * limit;

  const whereClause: Record<string, unknown> = {
    OR: [
      { userId },
      { isShared: true },
    ],
  };
  if (input.userId !== undefined) whereClause.userId = input.userId;
  if (input.projectId !== undefined) whereClause.projectId = input.projectId;

  const [savedSearches, total] = await prisma.$transaction([
    prisma.savedSearch.findMany({
      where: whereClause,
      skip,
      take: limit,
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.savedSearch.count({ where: whereClause }),
  ]);

  return {
    savedSearches: savedSearches.map(mapSavedSearch),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

function mapSearchResult(result: { id: string; entityType: string; entityId: string; title: string; content: string; projectId: string; metadata: Prisma.JsonValue | null; createdAt: Date; updatedAt: Date }): SearchResult {
  return {
    id: result.id,
    entityType: result.entityType,
    entityId: result.entityId,
    title: result.title,
    content: result.content,
    projectId: result.projectId,
    metadata: result.metadata as Record<string, unknown> | null,
    createdAt: result.createdAt,
    updatedAt: result.updatedAt,
  };
}

function mapSavedSearch(savedSearch: { id: string; name: string; query: string; filters: Prisma.JsonValue; userId: string; projectId: string | null; isShared: boolean; createdAt: Date; updatedAt: Date }): SavedSearchInfo {
  return {
    id: savedSearch.id,
    name: savedSearch.name,
    query: savedSearch.query,
    filters: savedSearch.filters as Record<string, unknown>,
    userId: savedSearch.userId,
    projectId: savedSearch.projectId,
    isShared: savedSearch.isShared,
    createdAt: savedSearch.createdAt,
    updatedAt: savedSearch.updatedAt,
  };
}
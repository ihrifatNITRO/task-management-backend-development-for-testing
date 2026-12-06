import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { NotFoundError } from '../lib/errors';
import { verifyTaskExists } from './task-integration';
import { createEventPublisher } from '../lib/redis-pubsub';
import {
  CommentCreatedEvent,
  CommentUpdatedEvent,
  CommentDeletedEvent,
  EVENT_CHANNELS,
} from '../types/events';
import {
  CreateCommentInput,
  UpdateCommentInput,
  GetCommentInput,
  DeleteCommentInput,
  ListCommentsInput,
  CreateReplyInput,
  ListRepliesInput,
} from '../validators/comment.validators';

export interface CommentWithReplies {
  id: string;
  content: string;
  taskId: string;
  authorId: string;
  parentId: string | null;
  isEdited: boolean;
  createdAt: Date;
  updatedAt: Date;
  replies: CommentWithReplies[];
  replyCount: number;
}

export interface PaginatedComments {
  comments: CommentWithReplies[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface PrismaComment {
  id: string;
  content: string;
  taskId: string;
  authorId: string;
  parentId: string | null;
  isEdited: boolean;
  createdAt: Date;
  updatedAt: Date;
  replies?: PrismaComment[];
}

function mapCommentWithReplies(comment: PrismaComment): CommentWithReplies {
  return {
    id: comment.id,
    content: comment.content,
    taskId: comment.taskId,
    authorId: comment.authorId,
    parentId: comment.parentId,
    isEdited: comment.isEdited,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
    replies: (comment.replies ?? []).map(mapCommentWithReplies),
    replyCount: (comment.replies ?? []).length,
  };
}

export async function createComment(authorId: string, input: CreateCommentInput, requestId?: string): Promise<CommentWithReplies> {
  await verifyTaskExists(input.taskId, requestId);

  const comment = await prisma.comment.create({
    data: {
      content: input.content,
      taskId: input.taskId,
      authorId,
      parentId: input.parentId ?? null,
    },
    include: {
      replies: { orderBy: { createdAt: 'asc' } },
    },
  });

  logger.info({ commentId: comment.id, taskId: comment.taskId, authorId }, 'Comment created');

  // Publish comment.created event
  const publisher = createEventPublisher();
  const commentCreatedEvent: CommentCreatedEvent = {
    type: EVENT_CHANNELS.COMMENT_CREATED,
    payload: {
      commentId: comment.id,
      content: comment.content,
      taskId: comment.taskId,
      authorId: comment.authorId,
      parentId: comment.parentId,
      createdAt: comment.createdAt.toISOString(),
    },
  };
  await publisher.publish(EVENT_CHANNELS.COMMENT_CREATED, commentCreatedEvent).catch((err) => {
    logger.error({ commentId: comment.id, err }, 'Failed to publish comment.created event');
  });

  return mapCommentWithReplies(comment);
}

export async function getCommentById(input: GetCommentInput): Promise<CommentWithReplies> {
  const comment = await prisma.comment.findUnique({
    where: { id: input.commentId },
    include: {
      replies: {
        orderBy: { createdAt: 'asc' },
        include: {
          replies: { orderBy: { createdAt: 'asc' } },
        },
      },
    },
  });

  if (!comment) {
    throw new NotFoundError('Comment');
  }

  return mapCommentWithReplies(comment);
}

export async function listComments(_authorId: string, input: ListCommentsInput): Promise<PaginatedComments> {
  const page = input.page ?? 1;
  const limit = input.limit ?? 20;
  const skip = (page - 1) * limit;

  const whereClause: Record<string, unknown> = {};
  if (input.taskId !== undefined) whereClause.taskId = input.taskId;
  whereClause.parentId = null;

  const [comments, total] = await prisma.$transaction([
    prisma.comment.findMany({
      where: whereClause,
      include: {
        replies: {
          orderBy: { createdAt: 'asc' },
          include: {
            replies: { orderBy: { createdAt: 'asc' } },
          },
        },
      },
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.comment.count({ where: whereClause }),
  ]);

  const mappedComments = comments.map(mapCommentWithReplies);

  return {
    comments: mappedComments,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function updateComment(authorId: string, input: UpdateCommentInput & { commentId: string }, requestId?: string): Promise<CommentWithReplies> {
  const comment = await prisma.comment.findUnique({
    where: { id: input.commentId },
  });

  if (!comment) {
    throw new NotFoundError('Comment');
  }

  if (comment.authorId !== authorId) {
    throw new NotFoundError('Comment');
  }

  await verifyTaskExists(comment.taskId, requestId);

  const updated = await prisma.comment.update({
    where: { id: input.commentId },
    data: {
      content: input.content ?? comment.content,
      isEdited: true,
    },
    include: {
      replies: { orderBy: { createdAt: 'asc' } },
    },
  });

  logger.info({ commentId: updated.id, authorId }, 'Comment updated');

  // Publish comment.updated event
  const publisher = createEventPublisher();
  const commentUpdatedEvent: CommentUpdatedEvent = {
    type: EVENT_CHANNELS.COMMENT_UPDATED,
    payload: {
      commentId: updated.id,
      content: updated.content,
      taskId: updated.taskId,
      authorId: updated.authorId,
      updatedAt: updated.updatedAt.toISOString(),
    },
  };
  await publisher.publish(EVENT_CHANNELS.COMMENT_UPDATED, commentUpdatedEvent).catch((err) => {
    logger.error({ commentId: updated.id, err }, 'Failed to publish comment.updated event');
  });

  return mapCommentWithReplies(updated);
}

export async function deleteComment(authorId: string, input: DeleteCommentInput): Promise<void> {
  const comment = await prisma.comment.findUnique({
    where: { id: input.commentId },
    include: { replies: true },
  });

  if (!comment) {
    throw new NotFoundError('Comment');
  }

  if (comment.authorId !== authorId) {
    throw new NotFoundError('Comment');
  }

  await prisma.comment.delete({ where: { id: input.commentId } });
  logger.info({ commentId: input.commentId, authorId }, 'Comment deleted');

  // Publish comment.deleted event
  const publisher = createEventPublisher();
  const commentDeletedEvent: CommentDeletedEvent = {
    type: EVENT_CHANNELS.COMMENT_DELETED,
    payload: {
      commentId: comment.id,
      taskId: comment.taskId,
      deletedAt: new Date().toISOString(),
    },
  };
  await publisher.publish(EVENT_CHANNELS.COMMENT_DELETED, commentDeletedEvent).catch((err) => {
    logger.error({ commentId: comment.id, err }, 'Failed to publish comment.deleted event');
  });
}

export async function createReply(authorId: string, input: CreateReplyInput & { commentId: string }, requestId?: string): Promise<CommentWithReplies> {
  const parentComment = await prisma.comment.findUnique({
    where: { id: input.commentId },
  });

  if (!parentComment) {
    throw new NotFoundError('Parent comment');
  }

  if (parentComment.taskId !== input.taskId) {
    throw new NotFoundError('Parent comment');
  }

  await verifyTaskExists(input.taskId, requestId);

  const reply = await prisma.comment.create({
    data: {
      content: input.content,
      taskId: input.taskId,
      authorId,
      parentId: input.commentId,
    },
    include: {
      replies: { orderBy: { createdAt: 'asc' } },
    },
  });

  logger.info({ commentId: reply.id, parentId: input.commentId, taskId: input.taskId, authorId }, 'Reply created');

  // Publish comment.created event for reply
  const publisher = createEventPublisher();
  const commentCreatedEvent: CommentCreatedEvent = {
    type: EVENT_CHANNELS.COMMENT_CREATED,
    payload: {
      commentId: reply.id,
      content: reply.content,
      taskId: reply.taskId,
      authorId: reply.authorId,
      parentId: reply.parentId,
      createdAt: reply.createdAt.toISOString(),
    },
  };
  await publisher.publish(EVENT_CHANNELS.COMMENT_CREATED, commentCreatedEvent).catch((err) => {
    logger.error({ commentId: reply.id, err }, 'Failed to publish comment.created event for reply');
  });

  return mapCommentWithReplies(reply);
}

export async function listReplies(input: ListRepliesInput & { commentId: string }): Promise<PaginatedComments> {
  const page = input.page ?? 1;
  const limit = input.limit ?? 20;
  const skip = (page - 1) * limit;

  const [replies, total] = await prisma.$transaction([
    prisma.comment.findMany({
      where: { parentId: input.commentId },
      include: {
        replies: {
          orderBy: { createdAt: 'asc' },
          include: {
            replies: { orderBy: { createdAt: 'asc' } },
          },
        },
      },
      skip,
      take: limit,
      orderBy: { createdAt: 'asc' },
    }),
    prisma.comment.count({ where: { parentId: input.commentId } }),
  ]);

  const mappedReplies = replies.map(mapCommentWithReplies);

  return {
    comments: mappedReplies,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}
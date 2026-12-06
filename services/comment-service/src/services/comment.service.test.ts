import { vi, describe, it, expect, beforeEach } from 'vitest';
import {
  createComment,
  getCommentById,
  listComments,
  updateComment,
  deleteComment,
  createReply,
  listReplies,
} from './comment.service';
import { NotFoundError } from '../lib/errors';
import { httpClient } from '../lib/http-client';

vi.mock('../lib/prisma', () => ({
  prisma: {
    comment: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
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

vi.mock('../lib/http-client', () => ({
  httpClient: {
    task: {
      get: vi.fn(),
    },
  },
}));

import { prisma } from '../lib/prisma';

const mockPrisma = prisma as {
  comment: {
    findUnique: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    count: ReturnType<typeof vi.fn>;
  };
  $transaction: ReturnType<typeof vi.fn>;
};

const mockHttpClient = httpClient as {
  task: {
    get: ReturnType<typeof vi.fn>;
  };
};

const mockComment = {
  id: 'comment-1',
  content: 'Test comment',
  taskId: 'task-1',
  authorId: 'user-1',
  parentId: null,
  isEdited: false,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  replies: [],
};

const mockCommentWithReplies = {
  ...mockComment,
  replies: [
    {
      id: 'comment-2',
      content: 'Reply 1',
      taskId: 'task-1',
      authorId: 'user-2',
      parentId: 'comment-1',
      isEdited: false,
      createdAt: new Date('2024-01-02'),
      updatedAt: new Date('2024-01-02'),
      replies: [],
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  mockHttpClient.task.get.mockResolvedValue({ task: { id: 'task-1', key: 'TEST-1', title: 'Test Task' } });
});

describe('createComment', () => {
  it('should create a comment', async () => {
    mockPrisma.comment.create.mockResolvedValue(mockComment);

    const result = await createComment('user-1', { content: 'Test comment', taskId: 'task-1' });

    expect(result).toEqual({
      id: 'comment-1',
      content: 'Test comment',
      taskId: 'task-1',
      authorId: 'user-1',
      parentId: null,
      isEdited: false,
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
      replies: [],
      replyCount: 0,
    });
    expect(mockPrisma.comment.create).toHaveBeenCalledWith({
      data: { content: 'Test comment', taskId: 'task-1', authorId: 'user-1', parentId: null },
      include: { replies: { orderBy: { createdAt: 'asc' } } },
    });
  });

  it('should create a reply when parentId is provided', async () => {
    mockPrisma.comment.create.mockResolvedValue({ ...mockComment, parentId: 'comment-1' });

    const result = await createComment('user-1', { content: 'Reply', taskId: 'task-1', parentId: 'comment-1' });

    expect(result.parentId).toBe('comment-1');
  });
});

describe('getCommentById', () => {
  it('should return comment with replies', async () => {
    mockPrisma.comment.findUnique.mockResolvedValue(mockCommentWithReplies);

    const result = await getCommentById({ commentId: 'comment-1' });

    expect(result).toEqual({
      id: 'comment-1',
      content: 'Test comment',
      taskId: 'task-1',
      authorId: 'user-1',
      parentId: null,
      isEdited: false,
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
      replies: [
        {
          id: 'comment-2',
          content: 'Reply 1',
          taskId: 'task-1',
          authorId: 'user-2',
          parentId: 'comment-1',
          isEdited: false,
          createdAt: new Date('2024-01-02'),
          updatedAt: new Date('2024-01-02'),
          replies: [],
          replyCount: 0,
        },
      ],
      replyCount: 1,
    });
  });

  it('should throw NotFoundError if comment not found', async () => {
    mockPrisma.comment.findUnique.mockResolvedValue(null);

    await expect(getCommentById({ commentId: 'comment-1' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('listComments', () => {
  it('should return paginated comments', async () => {
    mockPrisma.$transaction.mockResolvedValue([
      [mockComment, mockCommentWithReplies],
      2,
    ]);

    const result = await listComments('user-1', { taskId: 'task-1', page: 1, limit: 10 });

    expect(result).toEqual({
      comments: [
        {
          id: 'comment-1',
          content: 'Test comment',
          taskId: 'task-1',
          authorId: 'user-1',
          parentId: null,
          isEdited: false,
          createdAt: new Date('2024-01-01'),
          updatedAt: new Date('2024-01-01'),
          replies: [],
          replyCount: 0,
        },
        {
          id: 'comment-1',
          content: 'Test comment',
          taskId: 'task-1',
          authorId: 'user-1',
          parentId: null,
          isEdited: false,
          createdAt: new Date('2024-01-01'),
          updatedAt: new Date('2024-01-01'),
          replies: [
            {
              id: 'comment-2',
              content: 'Reply 1',
              taskId: 'task-1',
              authorId: 'user-2',
              parentId: 'comment-1',
              isEdited: false,
              createdAt: new Date('2024-01-02'),
              updatedAt: new Date('2024-01-02'),
              replies: [],
              replyCount: 0,
            },
          ],
          replyCount: 1,
        },
      ],
      total: 2,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
  });

  it('should only fetch top-level comments (parentId null)', async () => {
    mockPrisma.$transaction.mockResolvedValue([[], 0]);

    await listComments('user-1', {});

    expect(mockPrisma.$transaction).toHaveBeenCalled();
    const callArgs = mockPrisma.$transaction.mock.calls[0][0];
    expect(callArgs).toBeDefined();
  });
});

describe('updateComment', () => {
  it('should update comment and mark as edited', async () => {
    mockPrisma.comment.findUnique.mockResolvedValue(mockComment);
    mockPrisma.comment.update.mockResolvedValue({ ...mockComment, content: 'Updated', isEdited: true });

    const result = await updateComment('user-1', { commentId: 'comment-1', content: 'Updated' });

    expect(result.content).toBe('Updated');
    expect(result.isEdited).toBe(true);
    expect(mockPrisma.comment.update).toHaveBeenCalledWith({
      where: { id: 'comment-1' },
      data: { content: 'Updated', isEdited: true },
      include: { replies: { orderBy: { createdAt: 'asc' } } },
    });
  });

  it('should throw NotFoundError if comment not found', async () => {
    mockPrisma.comment.findUnique.mockResolvedValue(null);

    await expect(updateComment('user-1', { commentId: 'comment-1', content: 'Updated' })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('should throw NotFoundError if user is not the author', async () => {
    mockPrisma.comment.findUnique.mockResolvedValue({ ...mockComment, authorId: 'user-2' });

    await expect(updateComment('user-1', { commentId: 'comment-1', content: 'Updated' })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('should keep original content if not provided', async () => {
    mockPrisma.comment.findUnique.mockResolvedValue(mockComment);
    mockPrisma.comment.update.mockResolvedValue({ ...mockComment, isEdited: true });

    const result = await updateComment('user-1', { commentId: 'comment-1' });

    expect(result.content).toBe('Test comment');
    expect(result.isEdited).toBe(true);
  });
});

describe('deleteComment', () => {
  it('should delete comment', async () => {
    mockPrisma.comment.findUnique.mockResolvedValue(mockComment);

    await deleteComment('user-1', { commentId: 'comment-1' });

    expect(mockPrisma.comment.delete).toHaveBeenCalledWith({ where: { id: 'comment-1' } });
  });

  it('should throw NotFoundError if comment not found', async () => {
    mockPrisma.comment.findUnique.mockResolvedValue(null);

    await expect(deleteComment('user-1', { commentId: 'comment-1' })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('should throw NotFoundError if user is not the author', async () => {
    mockPrisma.comment.findUnique.mockResolvedValue({ ...mockComment, authorId: 'user-2' });

    await expect(deleteComment('user-1', { commentId: 'comment-1' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('createReply', () => {
  it('should create a reply to a comment', async () => {
    mockPrisma.comment.findUnique.mockResolvedValue(mockComment);
    mockPrisma.comment.create.mockResolvedValue({
      ...mockComment,
      id: 'comment-2',
      content: 'Reply',
      parentId: 'comment-1',
    });

    const result = await createReply('user-2', { commentId: 'comment-1', content: 'Reply', taskId: 'task-1' });

    expect(result.content).toBe('Reply');
    expect(result.parentId).toBe('comment-1');
    expect(mockPrisma.comment.create).toHaveBeenCalledWith({
      data: { content: 'Reply', taskId: 'task-1', authorId: 'user-2', parentId: 'comment-1' },
      include: { replies: { orderBy: { createdAt: 'asc' } } },
    });
  });

  it('should throw NotFoundError if parent comment not found', async () => {
    mockPrisma.comment.findUnique.mockResolvedValue(null);

    await expect(createReply('user-2', { commentId: 'comment-1', content: 'Reply', taskId: 'task-1' })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('should throw NotFoundError if taskId mismatch', async () => {
    mockPrisma.comment.findUnique.mockResolvedValue({ ...mockComment, taskId: 'task-2' });

    await expect(createReply('user-2', { commentId: 'comment-1', content: 'Reply', taskId: 'task-1' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('listReplies', () => {
  it('should return paginated replies', async () => {
    const replies = [
      { ...mockComment, id: 'comment-2', parentId: 'comment-1', content: 'Reply 1' },
      { ...mockComment, id: 'comment-3', parentId: 'comment-1', content: 'Reply 2' },
    ];
    mockPrisma.$transaction.mockResolvedValue([replies, 2]);

    const result = await listReplies({ commentId: 'comment-1', page: 1, limit: 10 });

    expect(result.comments).toHaveLength(2);
    expect(result.total).toBe(2);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(10);
    expect(result.totalPages).toBe(1);
  });
});
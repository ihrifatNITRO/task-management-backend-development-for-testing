import { vi, describe, it, expect, beforeEach } from 'vitest';
import {
  createAttachment,
  getAttachmentById,
  listAttachments,
  deleteAttachment,
} from './attachment.service';
import { NotFoundError } from '../lib/errors';
import { httpClient } from '../lib/http-client';

vi.mock('../lib/prisma', () => ({
  prisma: {
    attachment: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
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

const mockPrisma = prisma as unknown as {
  attachment: {
    findUnique: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    count: ReturnType<typeof vi.fn>;
  };
  $transaction: ReturnType<typeof vi.fn>;
};

const mockHttpClient = httpClient as {
  task: {
    get: ReturnType<typeof vi.fn>;
  },
};

const mockAttachment = {
  id: 'attachment-1',
  filename: 'file.txt',
  originalName: 'original.txt',
  mimeType: 'text/plain',
  size: 1024,
  path: '/uploads/file.txt',
  taskId: 'task-1',
  uploadedBy: 'user-1',
  createdAt: new Date('2024-01-01'),
};

beforeEach(() => {
  vi.clearAllMocks();
  mockHttpClient.task.get.mockResolvedValue({ task: { id: 'task-1', key: 'TEST-1', title: 'Test Task' } });
});

describe('createAttachment', () => {
  it('should create an attachment', async () => {
    mockPrisma.attachment.create.mockResolvedValue(mockAttachment);

    const result = await createAttachment({
      filename: 'file.txt',
      originalName: 'original.txt',
      mimeType: 'text/plain',
      size: 1024,
      path: '/uploads/file.txt',
      taskId: 'task-1',
      uploadedBy: 'user-1',
    });

    expect(result).toEqual({
      id: 'attachment-1',
      filename: 'file.txt',
      originalName: 'original.txt',
      mimeType: 'text/plain',
      size: 1024,
      path: '/uploads/file.txt',
      taskId: 'task-1',
      uploadedBy: 'user-1',
      createdAt: new Date('2024-01-01'),
    });
  });
});

describe('getAttachmentById', () => {
  it('should return attachment', async () => {
    mockPrisma.attachment.findUnique.mockResolvedValue(mockAttachment);

    const result = await getAttachmentById({ attachmentId: 'attachment-1' });

    expect(result).toEqual({
      id: 'attachment-1',
      filename: 'file.txt',
      originalName: 'original.txt',
      mimeType: 'text/plain',
      size: 1024,
      path: '/uploads/file.txt',
      taskId: 'task-1',
      uploadedBy: 'user-1',
      createdAt: new Date('2024-01-01'),
    });
  });

  it('should throw NotFoundError if attachment not found', async () => {
    mockPrisma.attachment.findUnique.mockResolvedValue(null);

    await expect(getAttachmentById({ attachmentId: 'attachment-1' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('listAttachments', () => {
  it('should return paginated attachments', async () => {
    mockPrisma.$transaction.mockResolvedValue([[mockAttachment], 1]);

    const result = await listAttachments('user-1', { taskId: 'task-1', page: 1, limit: 10 });

    expect(result).toEqual({
      attachments: [{
        id: 'attachment-1',
        filename: 'file.txt',
        originalName: 'original.txt',
        mimeType: 'text/plain',
        size: 1024,
        path: '/uploads/file.txt',
        taskId: 'task-1',
        uploadedBy: 'user-1',
        createdAt: new Date('2024-01-01'),
      }],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
  });
});

describe('deleteAttachment', () => {
  it('should delete attachment', async () => {
    mockPrisma.attachment.findUnique.mockResolvedValue(mockAttachment);

    await deleteAttachment('user-1', { attachmentId: 'attachment-1' });

    expect(mockPrisma.attachment.delete).toHaveBeenCalledWith({ where: { id: 'attachment-1' } });
  });

  it('should throw NotFoundError if attachment not found', async () => {
    mockPrisma.attachment.findUnique.mockResolvedValue(null);

    await expect(deleteAttachment('user-1', { attachmentId: 'attachment-1' })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('should throw NotFoundError if user is not the uploader', async () => {
    mockPrisma.attachment.findUnique.mockResolvedValue({ ...mockAttachment, uploadedBy: 'user-2' });

    await expect(deleteAttachment('user-1', { attachmentId: 'attachment-1' })).rejects.toBeInstanceOf(NotFoundError);
  });
});
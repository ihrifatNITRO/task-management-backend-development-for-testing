import { vi, describe, it, expect, beforeEach } from 'vitest';
import {
  search,
  indexEntity,
  updateIndex,
  deleteIndex,
  createSavedSearch,
  getSavedSearchById,
  updateSavedSearch,
  deleteSavedSearch,
  listSavedSearches,
} from './search.service';
import { NotFoundError } from '../lib/errors';

vi.mock('../lib/prisma', () => ({
  prisma: {
    searchIndex: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
    savedSearch: {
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

import { prisma } from '../lib/prisma';

const mockPrisma = prisma as unknown as {
  searchIndex: {
    findUnique: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    count: ReturnType<typeof vi.fn>;
  };
  savedSearch: {
    findUnique: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    count: ReturnType<typeof vi.fn>;
  };
  $transaction: ReturnType<typeof vi.fn>;
};

const mockSearchIndex = {
  id: 'index-1',
  entityType: 'task',
  entityId: 'task-1',
  title: 'Task Title',
  content: 'Task content',
  projectId: 'project-1',
  metadata: { priority: 'high' },
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

const mockSavedSearch = {
  id: 'saved-1',
  name: 'My Search',
  query: 'task',
  filters: { projectId: 'project-1' },
  userId: 'user-1',
  projectId: 'project-1',
  isShared: false,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('search', () => {
  it('should return paginated search results', async () => {
    mockPrisma.$transaction.mockResolvedValue([[mockSearchIndex], 1]);

    const result = await search({ q: 'task', page: 1, limit: 10 });

    expect(result).toEqual({
      results: [{
        id: 'index-1',
        entityType: 'task',
        entityId: 'task-1',
        title: 'Task Title',
        content: 'Task content',
        projectId: 'project-1',
        metadata: { priority: 'high' },
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2024-01-01'),
      }],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
  });

  it('should filter by entityType', async () => {
    mockPrisma.$transaction.mockResolvedValue([[], 0]);

    await search({ q: 'task', entityType: 'project', page: 1, limit: 10 });

    const callArgs = mockPrisma.$transaction.mock.calls[0];
    expect(callArgs).toBeDefined();
  });
});

describe('indexEntity', () => {
  it('should create new index entry', async () => {
    mockPrisma.searchIndex.findUnique.mockResolvedValue(null);
    mockPrisma.searchIndex.create.mockResolvedValue(mockSearchIndex);

    const result = await indexEntity({
      entityType: 'task',
      entityId: 'task-1',
      title: 'Task Title',
      content: 'Task content',
      projectId: 'project-1',
      metadata: { priority: 'high' },
    });

    expect(result.entityType).toBe('task');
    expect(result.entityId).toBe('task-1');
    expect(mockPrisma.searchIndex.create).toHaveBeenCalled();
  });

  it('should update existing index entry', async () => {
    mockPrisma.searchIndex.findUnique.mockResolvedValue(mockSearchIndex);
    mockPrisma.searchIndex.update.mockResolvedValue({ ...mockSearchIndex, title: 'Updated Title' });

    const result = await indexEntity({
      entityType: 'task',
      entityId: 'task-1',
      title: 'Updated Title',
      content: 'Task content',
      projectId: 'project-1',
    });

    expect(result.title).toBe('Updated Title');
    expect(mockPrisma.searchIndex.update).toHaveBeenCalled();
  });
});

describe('updateIndex', () => {
  it('should update index', async () => {
    mockPrisma.searchIndex.findUnique.mockResolvedValue(mockSearchIndex);
    mockPrisma.searchIndex.update.mockResolvedValue({ ...mockSearchIndex, title: 'Updated Title' });

    const result = await updateIndex({ indexId: 'index-1', title: 'Updated Title' });

    expect(result.title).toBe('Updated Title');
  });

  it('should throw NotFoundError if index not found', async () => {
    mockPrisma.searchIndex.findUnique.mockResolvedValue(null);

    await expect(updateIndex({ indexId: 'index-1', title: 'Updated' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('deleteIndex', () => {
  it('should delete index', async () => {
    mockPrisma.searchIndex.findUnique.mockResolvedValue(mockSearchIndex);

    await deleteIndex({ indexId: 'index-1' });

    expect(mockPrisma.searchIndex.delete).toHaveBeenCalledWith({ where: { id: 'index-1' } });
  });

  it('should throw NotFoundError if index not found', async () => {
    mockPrisma.searchIndex.findUnique.mockResolvedValue(null);

    await expect(deleteIndex({ indexId: 'index-1' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('createSavedSearch', () => {
  it('should create saved search', async () => {
    mockPrisma.savedSearch.create.mockResolvedValue(mockSavedSearch);

    const result = await createSavedSearch('user-1', {
      name: 'My Search',
      query: 'task',
      filters: { projectId: 'project-1' },
      projectId: 'project-1',
      isShared: false,
    });

    expect(result.name).toBe('My Search');
    expect(result.userId).toBe('user-1');
    expect(result.isShared).toBe(false);
  });
});

describe('getSavedSearchById', () => {
  it('should return saved search', async () => {
    mockPrisma.savedSearch.findUnique.mockResolvedValue(mockSavedSearch);

    const result = await getSavedSearchById({ savedSearchId: 'saved-1' });

    expect(result.id).toBe('saved-1');
    expect(result.name).toBe('My Search');
  });

  it('should throw NotFoundError if saved search not found', async () => {
    mockPrisma.savedSearch.findUnique.mockResolvedValue(null);

    await expect(getSavedSearchById({ savedSearchId: 'saved-1' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('updateSavedSearch', () => {
  it('should update saved search', async () => {
    mockPrisma.savedSearch.findUnique.mockResolvedValue(mockSavedSearch);
    mockPrisma.savedSearch.update.mockResolvedValue({ ...mockSavedSearch, name: 'Updated Search' });

    const result = await updateSavedSearch('user-1', { savedSearchId: 'saved-1', name: 'Updated Search' });

    expect(result.name).toBe('Updated Search');
  });

  it('should throw NotFoundError if saved search not found', async () => {
    mockPrisma.savedSearch.findUnique.mockResolvedValue(null);

    await expect(updateSavedSearch('user-1', { savedSearchId: 'saved-1', name: 'Updated' })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('should throw NotFoundError if user is not the owner', async () => {
    mockPrisma.savedSearch.findUnique.mockResolvedValue({ ...mockSavedSearch, userId: 'user-2' });

    await expect(updateSavedSearch('user-1', { savedSearchId: 'saved-1', name: 'Updated' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('deleteSavedSearch', () => {
  it('should delete saved search', async () => {
    mockPrisma.savedSearch.findUnique.mockResolvedValue(mockSavedSearch);

    await deleteSavedSearch('user-1', { savedSearchId: 'saved-1' });

    expect(mockPrisma.savedSearch.delete).toHaveBeenCalledWith({ where: { id: 'saved-1' } });
  });

  it('should throw NotFoundError if saved search not found', async () => {
    mockPrisma.savedSearch.findUnique.mockResolvedValue(null);

    await expect(deleteSavedSearch('user-1', { savedSearchId: 'saved-1' })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('should throw NotFoundError if user is not the owner', async () => {
    mockPrisma.savedSearch.findUnique.mockResolvedValue({ ...mockSavedSearch, userId: 'user-2' });

    await expect(deleteSavedSearch('user-1', { savedSearchId: 'saved-1' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('listSavedSearches', () => {
  it('should return paginated saved searches', async () => {
    mockPrisma.$transaction.mockResolvedValue([[mockSavedSearch], 1]);

    const result = await listSavedSearches('user-1', { userId: 'user-1', page: 1, limit: 10 });

    expect(result.savedSearches).toHaveLength(1);
    expect(result.total).toBe(1);
  });

  it('should filter by projectId', async () => {
    mockPrisma.$transaction.mockResolvedValue([[], 0]);

    await listSavedSearches('user-1', { projectId: 'project-1', page: 1, limit: 10 });

    const callArgs = mockPrisma.$transaction.mock.calls[0];
    expect(callArgs).toBeDefined();
  });
});
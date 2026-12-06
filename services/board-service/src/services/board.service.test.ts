import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  createBoard,
  getBoardById,
  listBoards,
  updateBoard,
  deleteBoard,
  createColumn,
  listColumns,
  getColumnById,
  updateColumn,
  deleteColumn,
  reorderColumns,
} from '../services/board.service';
import { NotFoundError, ConflictError } from '../lib/errors';
import { httpClient } from '../lib/http-client';

const mockPrisma = vi.hoisted(() => ({
  board: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    count: vi.fn(),
  },
  column: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    findFirst: vi.fn(),
  },
  $transaction: vi.fn(),
}));

const mockHttpClient = vi.hoisted(() => ({
  project: {
    get: vi.fn(),
  },
  workspace: {
    get: vi.fn(),
  },
}));

vi.mock('../lib/prisma', () => ({
  prisma: mockPrisma,
}));

vi.mock('../lib/http-client', () => ({
  httpClient: mockHttpClient,
}));

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.resetAllMocks();
});

function setupProjectWorkspaceMock(projectId = 'proj-1', workspaceId = 'ws-1', userId = 'user-1', role = 'member') {
  mockHttpClient.project.get.mockResolvedValue({
    project: { id: projectId, workspaceId, name: 'Test Project', key: 'TEST', ownerId: 'owner-1' },
  });
  mockHttpClient.workspace.get.mockResolvedValue({
    members: [{ id: 'member-1', workspaceId, userId, role, joinedAt: new Date().toISOString() }],
  });
}

describe('createBoard', () => {
  it('should create a board', async () => {
    setupProjectWorkspaceMock();

    mockPrisma.board.create.mockResolvedValue({
      id: 'board-1',
      name: 'Test Board',
      description: null,
      projectId: 'proj-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      columns: [],
    });

    const result = await createBoard('user-1', { name: 'Test Board', projectId: 'proj-1' });

    expect(result.id).toBe('board-1');
    expect(result.name).toBe('Test Board');
    expect(result.projectId).toBe('proj-1');
    expect(result.columns).toHaveLength(0);
  });
});

describe('getBoardById', () => {
  it('should return board with columns', async () => {
    mockPrisma.board.findUnique.mockResolvedValue({
      id: 'board-1',
      name: 'Test',
      description: null,
      projectId: 'proj-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      columns: [
        { id: 'col-1', boardId: 'board-1', name: 'Todo', position: 0, wipLimit: null, createdAt: new Date(), updatedAt: new Date() },
      ],
    });

    const result = await getBoardById({ boardId: 'board-1' });

    expect(result.id).toBe('board-1');
    expect(result.columns).toHaveLength(1);
  });

  it('should throw NotFoundError if board does not exist', async () => {
    mockPrisma.board.findUnique.mockResolvedValue(null);

    await expect(getBoardById({ boardId: 'board-missing' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('listBoards', () => {
  it('should return paginated boards', async () => {
    mockPrisma.$transaction.mockResolvedValue([
      [
        {
          id: 'board-1',
          name: 'Test',
          description: null,
          projectId: 'proj-1',
          createdAt: new Date(),
          updatedAt: new Date(),
          columns: [],
        },
      ],
      1,
    ]);

    const result = await listBoards('user-1', { page: 1, limit: 10 });

    expect(result.boards).toHaveLength(1);
    expect(result.total).toBe(1);
    expect(result.totalPages).toBe(1);
  });
});

describe('updateBoard', () => {
  it('should update board', async () => {
    setupProjectWorkspaceMock();

    mockPrisma.board.findUnique.mockResolvedValue({
      id: 'board-1',
      name: 'Test',
      description: null,
      projectId: 'proj-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      columns: [],
    });

    mockPrisma.board.update.mockResolvedValue({
      id: 'board-1',
      name: 'Updated',
      description: null,
      projectId: 'proj-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      columns: [],
    });

    const result = await updateBoard('user-1', { boardId: 'board-1', name: 'Updated' });

    expect(result.name).toBe('Updated');
  });

  it('should throw NotFoundError if board does not exist', async () => {
    mockPrisma.board.findUnique.mockResolvedValue(null);

    await expect(updateBoard('user-1', { boardId: 'board-missing', name: 'Updated' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('deleteBoard', () => {
  it('should delete board', async () => {
    setupProjectWorkspaceMock('proj-1', 'ws-1', 'user-1', 'owner');

    mockPrisma.board.findUnique.mockResolvedValue({
      id: 'board-1',
      name: 'Test',
      description: null,
      projectId: 'proj-1',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockPrisma.board.delete.mockResolvedValue({ id: 'board-1' });

    await deleteBoard('user-1', { boardId: 'board-1' });

    expect(mockPrisma.board.delete).toHaveBeenCalledWith({ where: { id: 'board-1' } });
  });

  it('should throw NotFoundError if board does not exist', async () => {
    mockPrisma.board.findUnique.mockResolvedValue(null);

    await expect(deleteBoard('user-1', { boardId: 'board-missing' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('createColumn', () => {
  it('should create a column with auto position', async () => {
    mockPrisma.board.findUnique.mockResolvedValue({ id: 'board-1', name: 'Test' });
    mockPrisma.column.findFirst.mockResolvedValue(null);
    mockPrisma.column.create.mockResolvedValue({
      id: 'col-1',
      boardId: 'board-1',
      name: 'Todo',
      position: 0,
      wipLimit: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await createColumn('board-1', { name: 'Todo' });

    expect(result.id).toBe('col-1');
    expect(result.position).toBe(0);
  });

  it('should throw NotFoundError if board does not exist', async () => {
    mockPrisma.board.findUnique.mockResolvedValue(null);

    await expect(createColumn('board-missing', { name: 'Todo' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('listColumns', () => {
  it('should return columns ordered by position', async () => {
    mockPrisma.board.findUnique.mockResolvedValue({ id: 'board-1', name: 'Test' });
    mockPrisma.column.findMany.mockResolvedValue([
      { id: 'col-1', boardId: 'board-1', name: 'Todo', position: 0, wipLimit: null, createdAt: new Date(), updatedAt: new Date() },
    ]);

    const result = await listColumns('board-1');

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Todo');
  });

  it('should throw NotFoundError if board does not exist', async () => {
    mockPrisma.board.findUnique.mockResolvedValue(null);

    await expect(listColumns('board-missing')).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('getColumnById', () => {
  it('should return column', async () => {
    mockPrisma.column.findUnique.mockResolvedValue({
      id: 'col-1',
      boardId: 'board-1',
      name: 'Todo',
      position: 0,
      wipLimit: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await getColumnById({ boardId: 'board-1', columnId: 'col-1' });

    expect(result.id).toBe('col-1');
    expect(result.boardId).toBe('board-1');
  });

  it('should throw NotFoundError if column does not exist', async () => {
    mockPrisma.column.findUnique.mockResolvedValue(null);

    await expect(getColumnById({ boardId: 'board-1', columnId: 'col-missing' })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('should throw NotFoundError if column belongs to different board', async () => {
    mockPrisma.column.findUnique.mockResolvedValue({
      id: 'col-1',
      boardId: 'board-2',
      name: 'Todo',
      position: 0,
      wipLimit: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(getColumnById({ boardId: 'board-1', columnId: 'col-1' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('updateColumn', () => {
  it('should update column', async () => {
    mockPrisma.column.findUnique.mockResolvedValue({
      id: 'col-1',
      boardId: 'board-1',
      name: 'Todo',
      position: 0,
      wipLimit: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockPrisma.column.update.mockResolvedValue({
      id: 'col-1',
      boardId: 'board-1',
      name: 'Updated',
      position: 0,
      wipLimit: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await updateColumn('board-1', { columnId: 'col-1', name: 'Updated' });

    expect(result.name).toBe('Updated');
  });

  it('should throw NotFoundError if column belongs to different board', async () => {
    mockPrisma.column.findUnique.mockResolvedValue({
      id: 'col-1',
      boardId: 'board-2',
      name: 'Todo',
      position: 0,
      wipLimit: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(updateColumn('board-1', { columnId: 'col-1', name: 'Updated' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('deleteColumn', () => {
  it('should delete column', async () => {
    mockPrisma.column.findUnique.mockResolvedValue({
      id: 'col-1',
      boardId: 'board-1',
      name: 'Todo',
      position: 0,
      wipLimit: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockPrisma.column.delete.mockResolvedValue({ id: 'col-1' });

    await deleteColumn('board-1', { columnId: 'col-1' });

    expect(mockPrisma.column.delete).toHaveBeenCalledWith({ where: { id: 'col-1' } });
  });

  it('should throw NotFoundError if column belongs to different board', async () => {
    mockPrisma.column.findUnique.mockResolvedValue({
      id: 'col-1',
      boardId: 'board-2',
      name: 'Todo',
      position: 0,
      wipLimit: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(deleteColumn('board-1', { columnId: 'col-1' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('reorderColumns', () => {
  it('should reorder columns', async () => {
    mockPrisma.board.findUnique.mockResolvedValue({ id: 'board-1', name: 'Test' });
    mockPrisma.column.findMany.mockResolvedValue([
      { id: 'col-1' },
      { id: 'col-2' },
    ]);
    mockPrisma.$transaction.mockResolvedValue([]);

    await reorderColumns('board-1', { columnIds: ['col-2', 'col-1'] });

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('should throw NotFoundError if column ID does not exist', async () => {
    mockPrisma.board.findUnique.mockResolvedValue({ id: 'board-1', name: 'Test' });
    mockPrisma.column.findMany.mockResolvedValue([{ id: 'col-1' }]);

    await expect(reorderColumns('board-1', { columnIds: ['col-missing'] })).rejects.toBeInstanceOf(NotFoundError);
  });
});

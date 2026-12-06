import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { NotFoundError } from '../lib/errors';
import { verifyWorkspaceMembership } from './workspace-integration';
import { getProjectWorkspaceId } from './project-integration';
import {
  CreateBoardInput,
  UpdateBoardInput,
  GetBoardInput,
  DeleteBoardInput,
  ListBoardsInput,
  CreateColumnInput,
  UpdateColumnInput,
  GetColumnInput,
  DeleteColumnInput,
  ReorderColumnsInput,
} from '../validators/board.validators';

export interface ColumnWithPosition {
  id: string;
  boardId: string;
  name: string;
  position: number;
  wipLimit: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface BoardWithColumns {
  id: string;
  name: string;
  description: string | null;
  projectId: string;
  createdAt: Date;
  updatedAt: Date;
  columns: ColumnWithPosition[];
}

export interface PaginatedBoards {
  boards: BoardWithColumns[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function createBoard(userId: string, input: CreateBoardInput, requestId?: string): Promise<BoardWithColumns> {
  // Verify user is a member of the project's workspace
  const workspaceId = await getProjectWorkspaceId(input.projectId, requestId);
  await verifyWorkspaceMembership(workspaceId, userId, ['owner', 'admin', 'member'], requestId);

  const board = await prisma.board.create({
    data: {
      name: input.name,
      description: input.description ?? null,
      projectId: input.projectId,
    },
    include: {
      columns: {
        orderBy: { position: 'asc' },
      },
    },
  });

  logger.info({ boardId: board.id, projectId: board.projectId, userId }, 'Board created');
  return {
    id: board.id,
    name: board.name,
    description: board.description,
    projectId: board.projectId,
    createdAt: board.createdAt,
    updatedAt: board.updatedAt,
    columns: board.columns.map((c) => ({
      id: c.id,
      boardId: c.boardId,
      name: c.name,
      position: c.position,
      wipLimit: c.wipLimit,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    })),
  };
}

export async function getBoardById(input: GetBoardInput): Promise<BoardWithColumns> {
  const board = await prisma.board.findUnique({
    where: { id: input.boardId },
    include: {
      columns: {
        orderBy: { position: 'asc' },
      },
    },
  });
  if (!board) {
    throw new NotFoundError('Board');
  }
  return {
    id: board.id,
    name: board.name,
    description: board.description,
    projectId: board.projectId,
    createdAt: board.createdAt,
    updatedAt: board.updatedAt,
    columns: board.columns.map((c) => ({
      id: c.id,
      boardId: c.boardId,
      name: c.name,
      position: c.position,
      wipLimit: c.wipLimit,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    })),
  };
}

export async function listBoards(input: ListBoardsInput): Promise<PaginatedBoards> {
  const page = input.page ?? 1;
  const limit = input.limit ?? 10;
  const skip = (page - 1) * limit;

  const whereClause: Record<string, unknown> = {};
  if (input.projectId !== undefined) {
    whereClause.projectId = input.projectId;
  }

  const [boards, total] = await prisma.$transaction([
    prisma.board.findMany({
      where: whereClause,
      include: {
        columns: {
          orderBy: { position: 'asc' },
        },
      },
      skip,
      take: limit,
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.board.count({ where: whereClause }),
  ]);

  return {
    boards: boards.map((b) => ({
      id: b.id,
      name: b.name,
      description: b.description,
      projectId: b.projectId,
      createdAt: b.createdAt,
      updatedAt: b.updatedAt,
      columns: b.columns.map((c) => ({
        id: c.id,
        boardId: c.boardId,
        name: c.name,
        position: c.position,
        wipLimit: c.wipLimit,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      })),
    })),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function updateBoard(userId: string, input: UpdateBoardInput & { boardId: string }, requestId?: string): Promise<BoardWithColumns> {
  const board = await prisma.board.findUnique({
    where: { id: input.boardId },
  });
  if (!board) {
    throw new NotFoundError('Board');
  }

  // Verify workspace membership for the project
  const workspaceId = await getProjectWorkspaceId(board.projectId, requestId);
  await verifyWorkspaceMembership(workspaceId, userId, ['owner', 'admin', 'member'], requestId);

  const updateData: Record<string, unknown> = {};
  if (input.name !== undefined) updateData.name = input.name;
  if (input.description !== undefined) updateData.description = input.description;
  if (input.projectId !== undefined) updateData.projectId = input.projectId;

  const updated = await prisma.board.update({
    where: { id: input.boardId },
    data: updateData,
    include: {
      columns: {
        orderBy: { position: 'asc' },
      },
    },
  });

  logger.info({ boardId: updated.id, userId }, 'Board updated');
  return {
    id: updated.id,
    name: updated.name,
    description: updated.description,
    projectId: updated.projectId,
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
    columns: updated.columns.map((c) => ({
      id: c.id,
      boardId: c.boardId,
      name: c.name,
      position: c.position,
      wipLimit: c.wipLimit,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    })),
  };
}

export async function deleteBoard(userId: string, input: DeleteBoardInput, requestId?: string): Promise<void> {
  const board = await prisma.board.findUnique({
    where: { id: input.boardId },
  });
  if (!board) {
    throw new NotFoundError('Board');
  }

  // Verify workspace membership for the project
  const workspaceId = await getProjectWorkspaceId(board.projectId, requestId);
  await verifyWorkspaceMembership(workspaceId, userId, ['owner', 'admin'], requestId);

  await prisma.board.delete({ where: { id: input.boardId } });
  logger.info({ boardId: input.boardId, userId }, 'Board deleted');
}

export async function createColumn(boardId: string, input: CreateColumnInput): Promise<ColumnWithPosition> {
  const board = await prisma.board.findUnique({
    where: { id: boardId },
  });
  if (!board) {
    throw new NotFoundError('Board');
  }

  const maxPosition = await prisma.column.findFirst({
    where: { boardId },
    orderBy: { position: 'desc' },
    select: { position: true },
  });
  const nextPosition = input.position !== undefined ? input.position : (maxPosition?.position ?? 0) + 1;

  const column = await prisma.column.create({
    data: {
      name: input.name,
      position: nextPosition,
      boardId,
      wipLimit: input.wipLimit ?? null,
    },
  });

  logger.info({ boardId, columnId: column.id, name: column.name, position: column.position }, 'Column created');
  return {
    id: column.id,
    boardId: column.boardId,
    name: column.name,
    position: column.position,
    wipLimit: column.wipLimit,
    createdAt: column.createdAt,
    updatedAt: column.updatedAt,
  };
}

export async function listColumns(boardId: string): Promise<ColumnWithPosition[]> {
  const board = await prisma.board.findUnique({
    where: { id: boardId },
  });
  if (!board) {
    throw new NotFoundError('Board');
  }

  const columns = await prisma.column.findMany({
    where: { boardId },
    orderBy: { position: 'asc' },
  });
  return columns.map((c) => ({
    id: c.id,
    boardId: c.boardId,
    name: c.name,
    position: c.position,
    wipLimit: c.wipLimit,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  }));
}

export async function getColumnById(input: GetColumnInput): Promise<ColumnWithPosition> {
  const column = await prisma.column.findUnique({
    where: { id: input.columnId },
  });
  if (!column) {
    throw new NotFoundError('Column');
  }
  if (column.boardId !== input.boardId) {
    throw new NotFoundError('Column');
  }
  return {
    id: column.id,
    boardId: column.boardId,
    name: column.name,
    position: column.position,
    wipLimit: column.wipLimit,
    createdAt: column.createdAt,
    updatedAt: column.updatedAt,
  };
}

export async function updateColumn(boardId: string, input: UpdateColumnInput & { columnId: string }): Promise<ColumnWithPosition> {
  const column = await prisma.column.findUnique({
    where: { id: input.columnId },
  });
  if (!column) {
    throw new NotFoundError('Column');
  }
  if (column.boardId !== boardId) {
    throw new NotFoundError('Column');
  }

  const updateData: Record<string, unknown> = {};
  if (input.name !== undefined) updateData.name = input.name;
  if (input.position !== undefined) updateData.position = input.position;
  if (input.wipLimit !== undefined) updateData.wipLimit = input.wipLimit;

  const updated = await prisma.column.update({
    where: { id: input.columnId },
    data: updateData,
  });

  logger.info({ boardId, columnId: updated.id, name: updated.name, position: updated.position }, 'Column updated');
  return {
    id: updated.id,
    boardId: updated.boardId,
    name: updated.name,
    position: updated.position,
    wipLimit: updated.wipLimit,
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
  };
}

export async function deleteColumn(boardId: string, input: DeleteColumnInput): Promise<void> {
  const column = await prisma.column.findUnique({
    where: { id: input.columnId },
  });
  if (!column) {
    throw new NotFoundError('Column');
  }
  if (column.boardId !== boardId) {
    throw new NotFoundError('Column');
  }

  await prisma.column.delete({ where: { id: input.columnId } });
  logger.info({ boardId, columnId: input.columnId }, 'Column deleted');
}

export async function reorderColumns(boardId: string, input: ReorderColumnsInput): Promise<void> {
  const board = await prisma.board.findUnique({
    where: { id: boardId },
  });
  if (!board) {
    throw new NotFoundError('Board');
  }

  const existingColumns = await prisma.column.findMany({
    where: { boardId },
    select: { id: true },
  });
  const existingIds = new Set(existingColumns.map((c) => c.id));

  for (const columnId of input.columnIds) {
    if (!existingIds.has(columnId)) {
      throw new NotFoundError(`Column ${columnId}`);
    }
  }

  await prisma.$transaction(
    input.columnIds.map((columnId, index) =>
      prisma.column.update({
        where: { id: columnId },
        data: { position: index },
      })
    )
  );

  logger.info({ boardId, columnCount: input.columnIds.length }, 'Columns reordered');
}

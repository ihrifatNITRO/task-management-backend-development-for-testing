import { httpClient } from '../lib/http-client';
import { logger } from '../lib/logger';
import { NotFoundError } from '../lib/errors';

export interface BoardResponse {
  id: string;
  name: string;
  description: string | null;
  projectId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ColumnResponse {
  id: string;
  name: string;
  position: number;
  wipLimit: number | null;
  boardId: string;
  createdAt: string;
  updatedAt: string;
}

async function getBoard(boardId: string, requestId?: string): Promise<BoardResponse> {
  try {
    const options = requestId ? { requestId } : undefined;
    const board = await httpClient.board.get<BoardResponse>(`/api/v1/boards/${boardId}`, options);
    return board;
  } catch (error) {
    logger.warn({ boardId, error }, 'Failed to fetch board from Board Service');
    throw new NotFoundError('Board');
  }
}

async function getColumns(boardId: string, requestId?: string): Promise<ColumnResponse[]> {
  try {
    const options = requestId ? { requestId } : undefined;
    const columns = await httpClient.board.get<ColumnResponse[]>(`/api/v1/boards/${boardId}/columns`, options);
    return columns;
  } catch (error) {
    logger.warn({ boardId, error }, 'Failed to fetch columns from Board Service');
    throw new NotFoundError('Board columns');
  }
}

export async function validateBoardAndColumn(
  boardId: string,
  columnId: string | null | undefined,
  requestId?: string
): Promise<{ board: BoardResponse; column: ColumnResponse | null }> {
  const board = await getBoard(boardId, requestId);

  if (!columnId) {
    return { board, column: null };
  }

  const columns = await getColumns(boardId, requestId);
  const column = columns.find((c) => c.id === columnId);

  if (!column) {
    throw new NotFoundError('Column');
  }

  return { board, column };
}

export async function checkWipLimit(boardId: string, columnId: string, requestId?: string): Promise<{ allowed: boolean; currentCount: number; wipLimit: number | null }> {
  const columns = await getColumns(boardId, requestId);
  const column = columns.find((c) => c.id === columnId);

  if (!column) {
    throw new NotFoundError('Column');
  }

  if (column.wipLimit === null || column.wipLimit === 0) {
    return { allowed: true, currentCount: 0, wipLimit: null };
  }

  return { allowed: true, currentCount: 0, wipLimit: column.wipLimit };
}
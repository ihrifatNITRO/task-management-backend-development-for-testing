import { Request, Response, NextFunction } from 'express';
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
import { logger } from '../lib/logger';
import { getRequestId } from '../middleware/request-id';
import { AuthenticatedRequest } from '../middleware/auth';
import {
  CreateBoardInput,
  UpdateBoardInput,
  GetBoardInput,
  DeleteBoardInput,
  ListBoardsInput,
  CreateColumnInput,
  UpdateColumnInput,
  GetColumnInput,
  ReorderColumnsInput,
} from '../validators/board.validators';

export async function createBoardController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.body as CreateBoardInput;
    const board = await createBoard(userId, input, requestId);
    logger.info({ requestId, boardId: board.id, userId }, 'Board created');
    res.status(201).json({ board });
  } catch (err) {
    next(err);
  }
}

export async function getBoardController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.params as GetBoardInput;
    const board = await getBoardById(input);
    res.json({ board });
  } catch (err) {
    next(err);
  }
}

export async function listBoardsController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const input = req.query as unknown as ListBoardsInput;
    const result = await listBoards(input);
    logger.info({ requestId, count: result.boards.length }, 'Boards listed');
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function updateBoardController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const params = req.params as GetBoardInput;
    const input = req.body as UpdateBoardInput;
    const board = await updateBoard(userId, { ...input, boardId: params.boardId }, requestId);
    logger.info({ requestId, boardId: board.id, userId }, 'Board updated');
    res.json({ board });
  } catch (err) {
    next(err);
  }
}

export async function deleteBoardController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.params as DeleteBoardInput;
    await deleteBoard(userId, input, requestId);
    logger.info({ requestId, boardId: input.boardId, userId }, 'Board deleted');
    res.json({ message: 'Board deleted' });
  } catch (err) {
    next(err);
  }
}

export async function createColumnController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const params = req.params as GetBoardInput;
    const input = req.body as CreateColumnInput;
    const column = await createColumn(params.boardId, input);
    logger.info({ requestId, boardId: params.boardId, columnId: column.id }, 'Column created');
    res.status(201).json({ column });
  } catch (err) {
    next(err);
  }
}

export async function listColumnsController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.params as GetBoardInput;
    const columns = await listColumns(input.boardId);
    res.json({ columns });
  } catch (err) {
    next(err);
  }
}

export async function getColumnController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.params as GetColumnInput & { boardId: string };
    const column = await getColumnById(input);
    res.json({ column });
  } catch (err) {
    next(err);
  }
}

export async function updateColumnController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const params = req.params as GetColumnInput & { boardId: string };
    const input = req.body as UpdateColumnInput;
    const column = await updateColumn(params.boardId, { ...input, columnId: params.columnId });
    logger.info({ requestId, boardId: params.boardId, columnId: column.id }, 'Column updated');
    res.json({ column });
  } catch (err) {
    next(err);
  }
}

export async function deleteColumnController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const params = req.params as GetColumnInput & { boardId: string };
    await deleteColumn(params.boardId, { columnId: params.columnId, boardId: params.boardId });
    logger.info({ requestId, boardId: params.boardId, columnId: params.columnId }, 'Column deleted');
    res.json({ message: 'Column deleted' });
  } catch (err) {
    next(err);
  }
}

export async function reorderColumnsController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const params = req.params as GetBoardInput;
    const input = req.body as ReorderColumnsInput;
    await reorderColumns(params.boardId, input);
    logger.info({ requestId, boardId: params.boardId, columnCount: input.columnIds.length }, 'Columns reordered');
    res.json({ message: 'Columns reordered' });
  } catch (err) {
    next(err);
  }
}

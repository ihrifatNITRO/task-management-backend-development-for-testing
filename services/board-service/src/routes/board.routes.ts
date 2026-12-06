import { Router, Request, Response, NextFunction } from 'express';
import {
  createBoardSchema,
  updateBoardSchema,
  getBoardSchema,
  deleteBoardSchema,
  listBoardsSchema,
  createColumnSchema,
  updateColumnSchema,
  getColumnSchema,
  deleteColumnSchema,
  reorderColumnsSchema,
} from '../validators/board.validators';
import {
  createBoardController,
  getBoardController,
  listBoardsController,
  updateBoardController,
  deleteBoardController,
  createColumnController,
  listColumnsController,
  getColumnController,
  updateColumnController,
  deleteColumnController,
  reorderColumnsController,
} from '../controllers/board.controller';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';

export const boardRouter = Router();

// Board routes
boardRouter.get('/', validate(listBoardsSchema), async (req: Request, res: Response, next: NextFunction) => {
  await listBoardsController(req, res, next);
});

boardRouter.post('/', authMiddleware, validate(createBoardSchema), async (req: Request, res: Response, next: NextFunction) => {
  await createBoardController(req, res, next);
});

boardRouter.get('/:boardId', validate(getBoardSchema), async (req: Request, res: Response, next: NextFunction) => {
  await getBoardController(req, res, next);
});

boardRouter.patch('/:boardId', authMiddleware, validate(updateBoardSchema), async (req: Request, res: Response, next: NextFunction) => {
  await updateBoardController(req, res, next);
});

boardRouter.delete('/:boardId', authMiddleware, validate(deleteBoardSchema), async (req: Request, res: Response, next: NextFunction) => {
  await deleteBoardController(req, res, next);
});

// Column routes
boardRouter.get('/:boardId/columns', authMiddleware, validate(getBoardSchema), async (req: Request, res: Response, next: NextFunction) => {
  await listColumnsController(req, res, next);
});

boardRouter.post('/:boardId/columns', authMiddleware, validate(createColumnSchema), async (req: Request, res: Response, next: NextFunction) => {
  await createColumnController(req, res, next);
});

boardRouter.get('/:boardId/columns/:columnId', authMiddleware, validate(getColumnSchema), async (req: Request, res: Response, next: NextFunction) => {
  await getColumnController(req, res, next);
});

boardRouter.patch('/:boardId/columns/:columnId', authMiddleware, validate(updateColumnSchema), async (req: Request, res: Response, next: NextFunction) => {
  await updateColumnController(req, res, next);
});

boardRouter.delete('/:boardId/columns/:columnId', authMiddleware, validate(deleteColumnSchema), async (req: Request, res: Response, next: NextFunction) => {
  await deleteColumnController(req, res, next);
});

boardRouter.patch('/:boardId/columns/reorder', authMiddleware, validate(reorderColumnsSchema), async (req: Request, res: Response, next: NextFunction) => {
  await reorderColumnsController(req, res, next);
});

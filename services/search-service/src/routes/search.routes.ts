import { Router, Request, Response, NextFunction } from 'express';
import {
  searchSchema,
  indexEntitySchema,
  updateIndexSchema,
  deleteIndexSchema,
  createSavedSearchSchema,
  getSavedSearchSchema,
  updateSavedSearchSchema,
  deleteSavedSearchSchema,
  listSavedSearchesSchema,
} from '../validators/search.validators';
import {
  searchController,
  indexEntityController,
  updateIndexController,
  deleteIndexController,
  createSavedSearchController,
  getSavedSearchController,
  updateSavedSearchController,
  deleteSavedSearchController,
  listSavedSearchesController,
} from '../controllers/search.controller';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';

export const searchRouter = Router();

searchRouter.get('/', validate(searchSchema), async (req: Request, res: Response, next: NextFunction) => {
  await searchController(req, res, next);
});

searchRouter.post('/index', authMiddleware, validate(indexEntitySchema), async (req: Request, res: Response, next: NextFunction) => {
  await indexEntityController(req, res, next);
});

searchRouter.patch('/index/:indexId', authMiddleware, validate(updateIndexSchema), async (req: Request, res: Response, next: NextFunction) => {
  await updateIndexController(req, res, next);
});

searchRouter.delete('/index/:indexId', authMiddleware, validate(deleteIndexSchema), async (req: Request, res: Response, next: NextFunction) => {
  await deleteIndexController(req, res, next);
});

searchRouter.post('/saved', authMiddleware, validate(createSavedSearchSchema), async (req: Request, res: Response, next: NextFunction) => {
  await createSavedSearchController(req, res, next);
});

searchRouter.get('/saved/:savedSearchId', validate(getSavedSearchSchema), async (req: Request, res: Response, next: NextFunction) => {
  await getSavedSearchController(req, res, next);
});

searchRouter.patch('/saved/:savedSearchId', authMiddleware, validate(updateSavedSearchSchema), async (req: Request, res: Response, next: NextFunction) => {
  await updateSavedSearchController(req, res, next);
});

searchRouter.delete('/saved/:savedSearchId', authMiddleware, validate(deleteSavedSearchSchema), async (req: Request, res: Response, next: NextFunction) => {
  await deleteSavedSearchController(req, res, next);
});

searchRouter.get('/saved', authMiddleware, validate(listSavedSearchesSchema), async (req: Request, res: Response, next: NextFunction) => {
  await listSavedSearchesController(req, res, next);
});
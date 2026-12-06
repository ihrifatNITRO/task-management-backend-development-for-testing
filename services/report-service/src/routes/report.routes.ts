import { Router, Request, Response, NextFunction } from 'express';
import {
  createReportSchema,
  getReportSchema,
  listReportsSchema,
  deleteReportSchema,
} from '../validators/report.validators';
import {
  createReportController,
  getReportController,
  listReportsController,
  deleteReportController,
} from '../controllers/report.controller';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';

export const reportRouter = Router();

reportRouter.get('/', authMiddleware, validate(listReportsSchema), async (req: Request, res: Response, next: NextFunction) => {
  await listReportsController(req, res, next);
});

reportRouter.post('/', authMiddleware, validate(createReportSchema), async (req: Request, res: Response, next: NextFunction) => {
  await createReportController(req, res, next);
});

reportRouter.get('/:reportId', validate(getReportSchema), async (req: Request, res: Response, next: NextFunction) => {
  await getReportController(req, res, next);
});

reportRouter.delete('/:reportId', authMiddleware, validate(deleteReportSchema), async (req: Request, res: Response, next: NextFunction) => {
  await deleteReportController(req, res, next);
});
import { Router, Request, Response, NextFunction } from 'express';
import {
  createActivitySchema,
  getActivitySchema,
  listActivitiesSchema,
} from '../validators/activity.validators';
import {
  createActivityController,
  getActivityController,
  listActivitiesController,
} from '../controllers/activity.controller';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';

export const activityRouter = Router();

activityRouter.get('/', authMiddleware, validate(listActivitiesSchema), async (req: Request, res: Response, next: NextFunction) => {
  await listActivitiesController(req, res, next);
});

activityRouter.post('/', authMiddleware, validate(createActivitySchema), async (req: Request, res: Response, next: NextFunction) => {
  await createActivityController(req, res, next);
});

activityRouter.get('/:activityId', validate(getActivitySchema), async (req: Request, res: Response, next: NextFunction) => {
  await getActivityController(req, res, next);
});
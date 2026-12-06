import { Request, Response, NextFunction } from 'express';
import {
  createActivity,
  getActivityById,
  listActivities,
} from '../services/activity.service';
import { logger } from '../lib/logger';
import { getRequestId } from '../middleware/request-id';
import { AuthenticatedRequest } from '../middleware/auth';
import {
  CreateActivityInput,
  GetActivityInput,
  ListActivitiesInput,
} from '../validators/activity.validators';

export async function createActivityController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const input = req.body as CreateActivityInput;
    const activity = await createActivity(input);
    logger.info({ requestId, activityId: activity.id, action: activity.action }, 'Activity created');
    res.status(201).json({ activity });
  } catch (err) {
    next(err);
  }
}

export async function getActivityController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.params as GetActivityInput;
    const activity = await getActivityById(input);
    res.json({ activity });
  } catch (err) {
    next(err);
  }
}

export async function listActivitiesController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.query as unknown as ListActivitiesInput;
    const result = await listActivities(userId, input);
    logger.info({ requestId, userId, count: result.activities.length }, 'Activities listed');
    res.json(result);
  } catch (err) {
    next(err);
  }
}
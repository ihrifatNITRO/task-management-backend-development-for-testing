import { Request, Response, NextFunction } from 'express';
import {
  getUserProfile,
  updateUserProfile,
  updateUserPreferences,
  uploadAvatar,
  deleteAvatar,
  listUsers,
} from '../services/user.service';
import { logger } from '../lib/logger';
import { getRequestId } from '../middleware/request-id';
import { AuthenticatedRequest } from '../middleware/auth';
import { ListUsersInput } from '../validators/user.validators';

export async function getProfileController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const data = await getUserProfile(userId);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function updateProfileController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const profile = await updateUserProfile(userId, req.body);
    logger.info({ requestId, userId }, 'User profile updated');
    res.json({ profile });
  } catch (err) {
    next(err);
  }
}

export async function updatePreferencesController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const preferences = await updateUserPreferences(userId, req.body);
    logger.info({ requestId, userId }, 'User preferences updated');
    res.json({ preferences });
  } catch (err) {
    next(err);
  }
}

export async function uploadAvatarController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const file = req.file;
    if (!file) throw new Error('No file uploaded');

    const avatarUrl = await uploadAvatar(userId, file);
    logger.info({ requestId, userId, avatarUrl }, 'Avatar uploaded');
    res.json({ avatarUrl });
  } catch (err) {
    next(err);
  }
}

export async function deleteAvatarController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    await deleteAvatar(userId);
    logger.info({ requestId, userId }, 'Avatar deleted');
    res.json({ message: 'Avatar deleted' });
  } catch (err) {
    next(err);
  }
}

export async function listUsersController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const input = req.query as unknown as ListUsersInput;
    const result = await listUsers(input);
    logger.info({ requestId, count: result.users.length }, 'Users listed');
    res.json(result);
  } catch (err) {
    next(err);
  }
}
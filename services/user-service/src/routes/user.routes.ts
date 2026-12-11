import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { updateProfileSchema, updatePreferencesSchema, listUsersSchema } from '../validators/user.validators';
import {
  getProfileController,
  updateProfileController,
  updatePreferencesController,
  uploadAvatarController,
  deleteAvatarController,
  listUsersController,
} from '../controllers/user.controller';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';

export const userRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Allowed: jpeg, png, gif, webp'));
    }
  },
});

userRouter.get('/', authMiddleware, validate(listUsersSchema), listUsersController);

userRouter.get('/me', authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  await getProfileController(req, res, next);
});

userRouter.patch('/me', authMiddleware, validate(updateProfileSchema), async (req: Request, res: Response, next: NextFunction) => {
  await updateProfileController(req, res, next);
});

userRouter.patch('/me/preferences', authMiddleware, validate(updatePreferencesSchema), async (req: Request, res: Response, next: NextFunction) => {
  await updatePreferencesController(req, res, next);
});

userRouter.post('/me/avatar', authMiddleware, upload.single('avatar'), async (req: Request, res: Response, next: NextFunction) => {
  await uploadAvatarController(req, res, next);
});

userRouter.delete('/me/avatar', authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  await deleteAvatarController(req, res, next);
});
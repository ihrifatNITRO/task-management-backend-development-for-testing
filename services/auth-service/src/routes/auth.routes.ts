import { Router, Request, Response, NextFunction } from 'express';
import { registerSchema, loginSchema, refreshSchema, verifyEmailSchema, forgotPasswordSchema, resetPasswordSchema, verifyTokenSchema, resendVerificationSchema } from '../validators/auth.validators';
import {
  registerController,
  loginController,
  refreshController,
  logoutController,
  meController,
  verifyEmailController,
  resendVerificationController,
  forgotPasswordController,
  resetPasswordController,
  verifyTokenController,
} from '../controllers/auth.controller';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';

export const authRouter = Router();

authRouter.post('/register', validate(registerSchema), async (req: Request, res: Response, next: NextFunction) => {
  await registerController(req, res, next);
});

authRouter.post('/login', validate(loginSchema), async (req: Request, res: Response, next: NextFunction) => {
  await loginController(req, res, next);
});

authRouter.post('/refresh', validate(refreshSchema), async (req: Request, res: Response, next: NextFunction) => {
  await refreshController(req, res, next);
});

authRouter.post('/logout', async (req: Request, res: Response, next: NextFunction) => {
  await logoutController(req, res, next);
});

authRouter.get('/me', authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  await meController(req, res, next);
});

authRouter.get('/verify-email', validate(verifyEmailSchema), async (req: Request, res: Response, next: NextFunction) => {
  await verifyEmailController(req, res, next);
});

authRouter.post('/resend-verification', validate(resendVerificationSchema), async (req: Request, res: Response, next: NextFunction) => {
  await resendVerificationController(req, res, next);
});

authRouter.post('/forgot-password', validate(forgotPasswordSchema), async (req: Request, res: Response, next: NextFunction) => {
  await forgotPasswordController(req, res, next);
});

authRouter.post('/reset-password', validate(resetPasswordSchema), async (req: Request, res: Response, next: NextFunction) => {
  await resetPasswordController(req, res, next);
});

authRouter.get('/verify', validate(verifyTokenSchema), async (req: Request, res: Response) => {
  await verifyTokenController(req, res);
});
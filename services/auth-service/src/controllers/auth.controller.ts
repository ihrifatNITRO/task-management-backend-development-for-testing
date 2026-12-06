import { Request, Response, NextFunction } from 'express';
import { config } from '../config';
import {
  registerUser,
  loginUser,
  refreshTokens,
  logoutUser,
  getUserProfile,
  sendVerificationEmail,
  verifyEmail,
  resendVerificationEmail,
  requestPasswordReset,
  resetPassword,
  verifyAccessToken,
} from '../services/auth.service';
import { logger } from '../lib/logger';
import { getRequestId } from '../middleware/request-id';
import { AuthenticatedRequest } from '../middleware/auth';
import { VerifyEmailInput, ForgotPasswordInput, ResetPasswordInput, ResendVerificationInput } from '../validators/auth.validators';

function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  const isProd = config.NODE_ENV === 'production';
  const accessMaxAge = 15 * 60 * 1000;
  const refreshMaxAge = 7 * 24 * 60 * 60 * 1000;

  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: accessMaxAge,
    path: '/',
  });
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: refreshMaxAge,
    path: '/',
  });
}

function clearAuthCookies(res: Response): void {
  res.clearCookie('accessToken', { path: '/' });
  res.clearCookie('refreshToken', { path: '/' });
}

export async function registerController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const { user, accessToken, refreshToken } = await registerUser(req.body);
    await sendVerificationEmail(user.id, user.email);
    setAuthCookies(res, accessToken, refreshToken);
    logger.info({ requestId, userId: user.id }, 'User registered');
    res.status(201).json({ user, accessToken, refreshToken });
  } catch (err) {
    next(err);
  }
}

export async function loginController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const { user, accessToken, refreshToken } = await loginUser(req.body);
    setAuthCookies(res, accessToken, refreshToken);
    logger.info({ requestId, userId: user.id }, 'User logged in');
    res.json({ user, accessToken, refreshToken });
  } catch (err) {
    next(err);
  }
}

export async function refreshController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const refreshToken = req.cookies?.refreshToken;
    if (!refreshToken) throw new Error('Refresh token not found');

    const { accessToken, refreshToken: newRefreshToken } = await refreshTokens(refreshToken);
    setAuthCookies(res, accessToken, newRefreshToken);
    logger.info({ requestId }, 'Tokens refreshed');
    res.json({ accessToken, refreshToken: newRefreshToken });
  } catch (err) {
    next(err);
  }
}

export async function logoutController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const refreshToken = req.cookies?.refreshToken;
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (userId) {
      await logoutUser(userId, refreshToken);
    }
    clearAuthCookies(res);
    logger.info({ requestId, userId }, 'User logged out');
    res.json({ message: 'Logged out' });
  } catch (err) {
    next(err);
  }
}

export async function meController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');
    const user = await getUserProfile(userId);
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

export async function verifyEmailController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    await verifyEmail(req.query as VerifyEmailInput);
    logger.info({ requestId }, 'Email verified');
    res.json({ message: 'Email verified successfully' });
  } catch (err) {
    next(err);
  }
}

export async function resendVerificationController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    await resendVerificationEmail(req.body as ResendVerificationInput);
    logger.info({ requestId }, 'Verification email resent');
    res.json({ message: 'If the email exists and is not verified, a verification link has been sent' });
  } catch (err) {
    next(err);
  }
}

export async function forgotPasswordController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    await requestPasswordReset(req.body as ForgotPasswordInput);
    logger.info({ requestId }, 'Password reset requested');
    res.json({ message: 'If the email exists, a reset link has been sent' });
  } catch (err) {
    next(err);
  }
}

export async function resetPasswordController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    await resetPassword(req.body as ResetPasswordInput);
    logger.info({ requestId }, 'Password reset completed');
    res.json({ message: 'Password has been reset' });
  } catch (err) {
    next(err);
  }
}

export async function verifyTokenController(req: Request, res: Response): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authHeader = req.headers.authorization;
    const cookieToken = req.cookies?.accessToken;
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const token = cookieToken || bearerToken;

    if (!token) {
      throw new Error('Access token required');
    }

    const payload = await verifyAccessToken(token);
    logger.info({ requestId, userId: payload.sub }, 'Token verified');
    res.json({ valid: true, payload });
  } catch (err) {
    logger.warn({ requestId, err }, 'Token verification failed');
    res.status(401).json({ valid: false, message: 'Invalid or expired access token' });
  }
}
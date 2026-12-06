import { Request, Response, NextFunction } from 'express';
import { AuthenticationError, AuthorizationError } from '../lib/errors';
import { logger } from '../lib/logger';
import { getRequestId } from './request-id';

export interface AuthenticatedRequest extends Request {
  user: {
    sub: string;
    email: string;
    role: string;
    workspaceId?: string;
    isEmailVerified: boolean;
  };
}

export async function authMiddleware(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  const cookieToken = req.cookies?.accessToken;
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const token = cookieToken || bearerToken;

  if (!token) {
    logger.warn({ requestId }, 'Missing access token');
    next(new AuthenticationError('Access token required'));
    return;
  }

  try {
    // In production, this would verify with auth-service or use shared public key
    // For now, decode without verification for development
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
    
    if (!payload.isEmailVerified) {
      next(new AuthenticationError('Email not verified'));
      return;
    }
    
    (req as AuthenticatedRequest).user = {
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
      workspaceId: payload.workspaceId,
      isEmailVerified: payload.isEmailVerified,
    };
    next();
  } catch (err) {
    logger.warn({ requestId, err }, 'Invalid access token');
    next(new AuthenticationError('Invalid or expired access token'));
  }
}

export function requireRole(...roles: string[]): (req: Request, _res: Response, next: NextFunction) => void {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;
    if (!authReq.user || !roles.includes(authReq.user.role)) {
      next(new AuthorizationError('Insufficient permissions'));
      return;
    }
    next();
  };
}

export function requireWorkspaceAccess(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const workspaceId = req.params.workspaceId || req.body.workspaceId || req.query.workspaceId;
  if (workspaceId && req.user.workspaceId !== workspaceId) {
    next(new AuthorizationError('Access denied to this workspace'));
    return;
  }
  next();
}
import { Request, NextFunction } from 'express';
import { AuthenticationError, AuthorizationError } from '../lib/errors';
import { logger } from '../lib/logger';
import { getRequestId } from './request-id';
import { verifyToken } from '../services/auth-integration';

export interface AuthenticatedRequest extends Request {
  user: {
    sub: string;
    email: string;
    role: string;
    workspaceId?: string;
    isEmailVerified: boolean;
  };
}

export async function authMiddleware(req: Request, _res: unknown, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  const cookieToken = req.cookies?.accessToken;
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const token = cookieToken || bearerToken;

  if (!token) {
    logger.warn({ requestId }, 'Missing access token');
    throw new AuthenticationError('Access token required');
  }

  try {
    const payload = await verifyToken(token, requestId);
    
    if (!payload.isEmailVerified) {
      throw new AuthenticationError('Email not verified');
    }
    
    (req as AuthenticatedRequest).user = {
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
      ...(payload.workspaceId ? { workspaceId: payload.workspaceId } : {}),
      isEmailVerified: payload.isEmailVerified,
    };
    next();
  } catch (err) {
    logger.warn({ requestId, err }, 'Invalid access token');
    throw new AuthenticationError('Invalid or expired access token');
  }
}

export function requireRole(...roles: string[]): (req: Request, _res: unknown, next: NextFunction) => void {
  return (req: Request, _res: unknown, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;
    if (!authReq.user || !roles.includes(authReq.user.role)) {
      throw new AuthorizationError('Insufficient permissions');
    }
    next();
  };
}

export function requireWorkspaceAccess(req: AuthenticatedRequest, _res: unknown, next: NextFunction): void {
  const workspaceId = req.params.workspaceId || req.body.workspaceId || req.query.workspaceId;
  if (workspaceId && req.user.workspaceId !== workspaceId) {
    throw new AuthorizationError('Access denied to this workspace');
  }
  next();
}
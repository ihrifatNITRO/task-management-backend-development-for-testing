import { Request, NextFunction } from 'express';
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

export async function authMiddleware(req: Request, _res: unknown, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  const token = req.cookies?.accessToken;

  if (!token) {
    logger.warn({ requestId }, 'Missing access token');
    throw new AuthenticationError('Access token required');
  }

  try {
    // In production, this would verify with auth-service or use shared public key
    // For now, decode without verification for development
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
    
    if (!payload.isEmailVerified) {
      throw new AuthenticationError('Email not verified');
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
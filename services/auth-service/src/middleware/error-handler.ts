import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { logger } from '../lib/logger';
import { ValidationError, isAppError, mapPrismaError } from '../lib/errors';
import { getRequestId } from './request-id';

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const requestId = getRequestId(req);

  if (err instanceof ZodError) {
    const validationError = new ValidationError(err.format());
    logger.warn({ requestId, err: validationError }, 'Validation error');
    res.status(validationError.statusCode).json({
      error: validationError.code,
      message: validationError.message,
      details: validationError.details,
      requestId,
    });
    return;
  }

  if (isAppError(err)) {
    logger.warn({ requestId, err }, 'Application error');
    res.status(err.statusCode).json({
      error: err.code,
      message: err.message,
      details: err.details,
      requestId,
    });
    return;
  }

  if (err instanceof Error && err.name === 'PrismaClientKnownRequestError') {
    const appError = mapPrismaError(err);
    logger.warn({ requestId, err: appError }, 'Prisma error');
    res.status(appError.statusCode).json({
      error: appError.code,
      message: appError.message,
      details: appError.details,
      requestId,
    });
    return;
  }

  logger.error({ requestId, err }, 'Unhandled error');
  const statusCode = process.env.NODE_ENV === 'production' ? 500 : 500;
  const message = process.env.NODE_ENV === 'production' ? 'Internal server error' : (err instanceof Error ? err.message : 'Unknown error');
  res.status(statusCode).json({
    error: 'INTERNAL_ERROR',
    message,
    requestId,
  });
}

export function notFoundHandler(req: Request, res: Response): void {
  const requestId = getRequestId(req);
  logger.warn({ requestId, path: req.path, method: req.method }, 'Route not found');
  res.status(404).json({
    error: 'NOT_FOUND',
    message: `Route ${req.method} ${req.path} not found`,
    requestId,
  });
}
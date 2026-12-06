import { Request, Response, NextFunction } from 'express';
import { AnyZodObject, ZodError } from 'zod';
import { ValidationError } from '../lib/errors';
import { logger } from '../lib/logger';
import { getRequestId } from './request-id';

export function validate(schema: AnyZodObject) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const requestId = getRequestId(req);
    try {
      await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
        cookies: req.cookies,
      });
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        logger.warn({ requestId, errors: err.flatten() }, 'Validation failed');
        next(new ValidationError(err.flatten()));
      } else {
        next(err);
      }
    }
  };
}

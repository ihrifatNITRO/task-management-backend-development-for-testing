# Skill: Error Handling

**Purpose:** Provide consistent, predictable error responses across all microservices. Never expose internal stack traces or database details to clients. Map database errors to meaningful HTTP status codes.

**Applies to:** All Express controllers, services, and middleware across all microservices.

## Rules

1. **Use custom error classes** — Extend a base `AppError` class with `statusCode` and `code` properties.
2. **Central error middleware** — One global error handler catches all thrown errors and formats the response.
3. **No stack traces in production** — Strip `err.stack` when `NODE_ENV === 'production'`.
4. **Map Prisma errors** — Convert Prisma error codes (P2002, P2025, etc.) to appropriate HTTP errors.
5. **Never send raw `err.message`** for 500 errors — Use a generic message to avoid leaking internals.
6. **Handlers are plain async functions** — No `catchAsync` wrappers needed (Express 5 forwards rejected promises to error middleware).

## Error Classes

```typescript
// src/lib/errors.ts
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode: number, code: string, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  public readonly details?: Array<{ path: string; message: string }>;

  constructor(message: string, details?: Array<{ path: string; message: string }>) {
    super(message, 422, 'VALIDATION_ERROR', true);
    this.details = details;
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = 'Resource not found') {
    super(message, 404, 'NOT_FOUND', true);
  }
}

export class ConflictError extends AppError {
  constructor(message: string = 'Resource conflict') {
    super(message, 409, 'CONFLICT', true);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized') {
    super(message, 401, 'UNAUTHORIZED', true);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden') {
    super(message, 403, 'FORBIDDEN', true);
  }
}

export class BadRequestError extends AppError {
  constructor(message: string = 'Bad request') {
    super(message, 400, 'BAD_REQUEST', true);
  }
}

export class InternalServerError extends AppError {
  constructor(message: string = 'Internal server error') {
    super(message, 500, 'INTERNAL_SERVER_ERROR', false);
  }
}
```

## Global Error Middleware

```typescript
// src/middleware/error-handler.ts
import { Request, Response, NextFunction } from 'express';
import { AppError } from '../lib/errors';

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        statusCode: err.statusCode,
        ...(err instanceof ValidationError && err.details && { details: err.details }),
      },
    });
    return;
  }

  // Prisma error mapping
  if ((err as any).code === 'P2002') {
    res.status(409).json({
      error: {
        code: 'CONFLICT',
        message: 'A record with this value already exists',
        statusCode: 409,
      },
    });
    return;
  }

  if ((err as any).code === 'P2025') {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Record not found',
        statusCode: 404,
      },
    });
    return;
  }

  // Unexpected error — log it, return generic message
  console.error('Unexpected error:', err);

  const isProduction = process.env.NODE_ENV === 'production';

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: isProduction
        ? 'An unexpected error occurred'
        : err.message,
      statusCode: 500,
      ...(!isProduction && { stack: err.stack }),
    },
  });
}
```

## Usage in Controller

```typescript
// src/controllers/user.controller.ts
import { Request, Response, NextFunction } from 'express';
import { NotFoundError } from '../lib/errors';
import { userService } from '../services/user.service';

export const getUserController = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const user = await userService.getById(req.params.id);

  if (!user) {
    throw new NotFoundError('User not found');
  }

  res.json({ data: user });
};
```

## Anti-Patterns (Do Not)

- ❌ Sending `err.stack` to clients in production
- ❌ Using `try/catch` in every handler (Express 5 handles this)
- ❌ Returning raw database error messages
- ❌ Inconsistent error formats across services
- ❌ Catching errors and silently swallowing them

## Success Response Format

```json
{
  "data": { ... }
}
```

**Status:** Core Skill — Required for all services
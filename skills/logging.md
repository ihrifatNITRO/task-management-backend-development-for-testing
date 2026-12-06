# Skill: Logging

**Purpose:** Provide structured, searchable logs for debugging and observability. Never log secrets, passwords, or tokens. Use request IDs to trace requests across microservices.

**Applies to:** All microservices — every log line must be structured JSON.

## Rules

1. **Use Pino** — Fast, structured JSON logger built for Node.js.
2. **JSON output only** — No `console.log`, `console.error`, or `console.info` for application events.
3. **Include request ID** — Every log entry must have a `reqId` for tracing.
4. **Redact secrets** — Never log passwords, tokens, API keys, or email content.
5. **Log levels** — `info` for normal flow, `warn` for expected issues, `error` for failures, `debug` for development detail.
6. **One logger instance** — Create once per service, export and reuse.

## Logger Setup

```typescript
// src/lib/logger.ts
import pino from 'pino';

const isProduction = process.env.NODE_ENV === 'production';

export const logger = pino({
  level: isProduction ? 'info' : 'debug',
  transport: isProduction
    ? undefined
    : {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'HH:MM:ss.l', ignore: 'pid,hostname' },
      },
  redact: ['req.headers.authorization', 'req.body.password', 'req.body.refreshToken', 'res.headers.*'],
  base: { reqId: undefined },
});
```

## Request ID Middleware

```typescript
// src/middleware/request-id.ts
import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

export function requestId(_req: Request, res: Response, next: NextFunction): void {
  const id = res.get('X-Request-Id') || crypto.randomUUID();
  res.set('X-Request-Id', id);
  (req as any).reqId = id;
  next();
}
```

## Logging in Controllers

```typescript
// src/controllers/auth.controller.ts
import { Request, Response, NextFunction } from 'express';
import { logger } from '../lib/logger';
import { authService } from '../services/auth.service';

export const loginController = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const reqId = (req as any).reqId;

  logger.info({ reqId, action: 'login_attempt', email: req.body.email }, 'Login attempt');

  try {
    const result = await authService.login(req.body);

    logger.info({ reqId, action: 'login_success', userId: result.user.id }, 'Login successful');

    res.cookie('refresh_token', result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({ data: { accessToken: result.accessToken, user: result.user } });
  } catch (err) {
    logger.error({ reqId, action: 'login_failed', email: req.body.email, error: err.message }, 'Login failed');
    throw err;
  }
};
```

## Logging in Services

```typescript
// src/services/user.service.ts
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';

export const userService = {
  async getById(id: string) {
    logger.debug({ action: 'get_user_by_id', userId: id }, 'Fetching user');

    const user = await prisma.user.findUnique({ where: { id } });

    if (!user) {
      logger.warn({ action: 'get_user_by_id', userId: id, result: 'not_found' }, 'User not found');
      return null;
    }

    logger.info({ action: 'get_user_by_id', userId: id, result: 'found' }, 'User retrieved');
    return user;
  },
};
```

## Anti-Patterns (Do Not)

- ❌ `console.log('User created:', user)` — leaks data, not structured
- ❌ Logging passwords, tokens, or authorization headers
- ❌ Different log formats across services
- ❌ Missing request ID in logs
- ❌ Using `console.error` instead of `logger.error`

## Log Entry Example (Production)

```json
{
  "level": 30,
  "time": "2026-11-29T05:38:00.000Z",
  "reqId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "action": "login_success",
  "userId": "clx7k9v2m0000abc123",
  "msg": "Login successful",
  "pid": 12345,
  "hostname": "api-task-01"
}
```

**Status:** Core Skill — Required for all services
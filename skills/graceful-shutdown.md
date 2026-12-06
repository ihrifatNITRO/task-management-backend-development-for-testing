# Skill: Graceful Shutdown

**Purpose:** Handle process termination signals (SIGTERM, SIGINT) cleanly. Close database connections, stop accepting new requests, wait for in-flight requests to finish, then exit. Prevents data loss and connection leaks during deployments.

**Applies to:** All microservices — every service entry point must implement graceful shutdown.

## Rules

1. **Separate `app.ts` from `server.ts`** — `app.ts` builds the Express app (no listening), `server.ts` listens and handles shutdown.
2. **Handle SIGTERM and SIGINT** — Both signals must trigger the same shutdown sequence.
3. **Stop accepting new connections** — Call `server.close()` to stop new connections but keep in-flight requests.
4. **Close database connections** — `prisma.$disconnect()` after server closes.
5. **Close Redis connections** — `redis.quit()` after server closes.
6. **Force exit after timeout** — If shutdown takes too long (10 seconds), force exit with code 1.
7. **Only register handlers once** — Use `process.once()` not `process.on()` to prevent duplicate handlers.

## server.ts Pattern

```typescript
// src/server.ts
import { app } from './app';
import { config } from './config';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { redis } from './lib/redis';

const server = app.listen(config.PORT, () => {
  logger.info({ port: config.PORT, env: config.NODE_ENV }, 'Server started');
});

let isShuttingDown = false;

function shutdown(signal: NodeJS.Signals): void {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info({ signal }, 'Shutdown signal received, stopping new connections...');

  // Force exit after 10 seconds if graceful shutdown doesn't complete
  const forceExitTimer = setTimeout(() => {
    logger.error({ signal }, 'Graceful shutdown timed out, forcing exit');
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  server.close(async (err) => {
    if (err) {
      logger.error({ err, signal }, 'Error during server close');
      process.exit(1);
      return;
    }

    logger.info({ signal }, 'HTTP server closed');

    try {
      await prisma.$disconnect();
      logger.info({ signal }, 'Prisma disconnected');
    } catch (err) {
      logger.error({ err, signal }, 'Error disconnecting Prisma');
    }

    try {
      await redis.quit();
      logger.info({ signal }, 'Redis disconnected');
    } catch (err) {
      logger.error({ err, signal }, 'Error disconnecting Redis');
    }

    clearTimeout(forceExitTimer);
    process.exit(err ? 1 : 0);
  });
}

process.once('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGINT', () => shutdown('SIGINT'));

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason: unknown) => {
  logger.error({ reason }, 'Unhandled promise rejection');
  process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (err: Error) => {
  logger.error({ err }, 'Uncaught exception');
  process.exit(1);
});
```

## app.ts Pattern

```typescript
// src/app.ts
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { errorHandler } from './middleware/error-handler';
import { requestId } from './middleware/request-id';
import authRoutes from './routes/auth.routes';
// ... import other routes

export const app = express();

app.set('trust proxy', 1); // Required for rate limiting behind load balancer

app.use(helmet());
app.use(cors({ origin: config.ALLOWED_ORIGINS, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: '100kb' }));
app.use(requestId);

// Health check (no auth required)
app.get('/healthz', (_req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
app.use('/api/v1/auth', authRoutes);
// ... other routes

// 404 handler
app.use((_req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
      statusCode: 404,
    },
  });
});

// Global error handler (must be last)
app.use(errorHandler);
```

## Testing Graceful Shutdown

```typescript
// src/server.test.ts
import { app } from './app';
import { config } from './config';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { redis } from './lib/redis';
import http from 'http';

describe('Graceful Shutdown', () => {
  it('should complete in-flight requests during shutdown', async () => {
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as any).port;

    // Start a slow request
    const slowRequest = http
      .request(
        {
          hostname: 'localhost',
          port,
          path: '/slow-endpoint',
          method: 'GET',
          timeout: 5000,
        },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => {
            expect(res.statusCode).toBe(200);
            expect(data).toContain('completed');
          });
        },
      );

    // Send SIGTERM while request is in-flight
    process.kill(process.pid, 'SIGTERM');

    // Wait for slow request to complete
    await new Promise<void>((resolve) => {
      slowRequest.on('response', () => resolve());
    });

    server.close();
  });
});
```

## Anti-Patterns (Do Not)

- ❌ `process.exit(0)` immediately on SIGTERM without closing connections
- ❌ `process.on('SIGTERM', ...)` instead of `process.once()` — duplicate handlers
- ❌ Not setting `server.set('trust proxy', 1)` behind load balancers
- ❌ No timeout for graceful shutdown — hangs forever
- ❌ Not handling `unhandledRejection` and `uncaughtException`

## Verification

1. Send `SIGTERM` to the process while a request is in-flight — request should complete, then process exits.
2. Check logs — should show "Shutdown signal received", "HTTP server closed", "Prisma disconnected", "Redis disconnected".
3. `npm run typecheck` — passes.
4. Force exit timer — if shutdown takes >10 seconds, process exits with code 1.

**Status:** Core Skill — Required for all services
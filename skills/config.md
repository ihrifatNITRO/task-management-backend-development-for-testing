# Skill: Configuration

**Purpose:** Centralize all environment configuration with validation. Fail fast on startup if required environment variables are missing or invalid. No scattered `process.env` reads.

**Applies to:** All microservices — each service has its own config module.

## Rules

1. **Single config module** — One file (`src/config/index.ts`) parses and validates all environment variables.
2. **Use Zod for validation** — Define a Zod schema for all env vars, parse on startup.
3. **Fail fast** — If validation fails, log the error and exit the process immediately.
4. **No `process.env` outside config** — Import from the config module everywhere else.
5. **Provide `.env.example`** — Template with all required variables (no real values).
6. **Separate dev/prod defaults** — Sensible defaults for local development, required vars for production.

## Config Module

```typescript
// src/config/index.ts
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform((val) => parseInt(val, 10)).default('3000'),
  DATABASE_URL: z.string().url('Invalid DATABASE_URL'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('15m'),
  REFRESH_TOKEN_SECRET: z.string().min(32, 'REFRESH_TOKEN_SECRET must be at least 32 characters'),
  REFRESH_TOKEN_EXPIRES_IN: z.string().default('7d'),
  REDIS_URL: z.string().url('Invalid REDIS_URL').optional(),
  MAILPIT_URL: z.string().url('Invalid MAILPIT_URL').default('http://localhost:8025'),
  UPLOADS_DIR: z.string().default('./uploads'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
});

type Env = z.infer<typeof envSchema>;

let config: Env;

export function getConfig(): Env {
  if (!config) {
    const result = envSchema.safeParse(process.env);
    if (!result.success) {
      console.error('❌ Configuration validation failed:');
      console.error(result.error.format());
      process.exit(1);
    }
    config = result.data;
  }
  return config;
}

export const config = getConfig();
```

## Usage

```typescript
// src/lib/prisma.ts
import { PrismaClient } from '@prisma/client';
import { config } from '../config';

export const prisma = new PrismaClient({
  datasources: { db: { url: config.DATABASE_URL } },
  log: config.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
});
```

```typescript
// src/lib/jwt.ts
import { config } from '../config';

export const jwtConfig = {
  secret: config.JWT_SECRET,
  expiresIn: config.JWT_EXPIRES_IN,
  refreshSecret: config.REFRESH_TOKEN_SECRET,
  refreshExpiresIn: config.REFRESH_TOKEN_EXPIRES_IN,
};
```

## .env.example

```env
# Server
NODE_ENV=development
PORT=3001

# Database
DATABASE_URL=postgresql://taskapi:taskapi@localhost:5432/auth_db

# JWT (generate with: openssl rand -base64 32)
JWT_SECRET=your-32-char-minimum-secret-here
JWT_EXPIRES_IN=15m

# Refresh Token
REFRESH_TOKEN_SECRET=your-32-char-minimum-refresh-secret-here
REFRESH_TOKEN_EXPIRES_IN=7d

# Redis (for pub/sub and rate limiting)
REDIS_URL=redis://localhost:6379

# Mailpit (local email testing)
MAILPIT_URL=http://localhost:8025

# File Storage
UPLOADS_DIR=./uploads

# Logging
LOG_LEVEL=debug
```

## Anti-Patterns (Do Not)

- ❌ `process.env.DATABASE_URL` in multiple files
- ❌ Missing env vars causing runtime errors deep in the app
- ❌ No `.env.example` for new developers
- ❌ Hardcoded secrets in code
- ❌ Different env var names across services

## Verification

Start the service — if any required env var is missing or invalid, the process exits with a clear error message before the server starts.

**Status:** Core Skill — Required for all services
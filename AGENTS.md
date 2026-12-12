# AGENTS.md

# Project Rules for AI Agents

This file defines the binding rules for any AI agent working on this codebase. Read **all** files in `skills/` before writing or modifying code.

## Project Overview

- **Stack:** TypeScript + Express.js + Node.js 24 + PostgreSQL + Prisma + Socket.io + Mailpit + Docker Compose + Vitest
- **Architecture:** Microservices (13 fine-grained services), layered pattern per service (Controllers → Services → Prisma/DB)
- **Communication:** Hybrid — HTTP/REST (sync) + Redis Pub/Sub (async events)
- **Database:** Database per service (one PostgreSQL container, 13 databases)
- **Access:** Direct service access (no API gateway), each service on its own port (3001–3013)
- **File Storage:** Local `./uploads/` directory
- **Email:** Mailpit (localhost:8025) for local SMTP capture
- **Testing:** Vitest + Supertest, Testcontainers for integration tests

---

## Required Skills (Read Before Coding)

Each skill file in `skills/` contains binding rules, code patterns, and anti-patterns. All are required:

| Skill File | Purpose |
|------------|---------|
| `skills/validation.md` | Zod schemas for body/params/query, reject unknown fields, 422 on failure |
| `skills/error-handling.md` | Custom error classes, global middleware, no stack traces in prod, Prisma error mapping |
| `skills/logging.md` | Pino structured JSON logging, request IDs, redact secrets, no console.log |
| `skills/typescript-strict.md` | `strict: true`, `noUncheckedIndexedAccess`, no `any`, no `!` assertions, explicit return types |
| `skills/config.md` | Single Zod-validated config module, fail fast on missing env vars |
| `skills/graceful-shutdown.md` | SIGTERM/SIGINT handling, close DB/Redis, wait for in-flight requests |

**All skills are mandatory.** Do not skip any.

---

## Definition of Done (Per Task)

Before finishing any task, all of the following must pass:

```bash
npm run typecheck   # tsc --noEmit — no type errors
npm run lint        # eslint . — no lint errors
npm run test        # vitest run — all tests pass
npm audit           # --omit=dev --audit-level=high — no high/critical vulns
```

Paste the last 20 lines of `npm run check` output in your final message.

## Code Standards

1. **No `any` type** — Use `unknown` and narrow with type guards
2. **No non-null assertions (`!`)** on external data
3. **No `console.log`** — Use Pino logger from `skills/logging.md`
4. **All input validated** — Zod schemas per `skills/validation.md`
5. **All errors use AppError classes** — Per `skills/error-handling.md`
6. **Config from single module** — Per `skills/config.md`, no scattered `process.env`
7. **Explicit return types** on all exported functions
8. **Request ID in every log** — Per `skills/logging.md`

## Project Structure (Layered per Service)

```
services/<service-name>/
├── src/
│   ├── server.ts           # Entry point (listen + shutdown)
│   ├── app.ts              # Express app setup (no listen)
│   ├── config/
│   │   └── index.ts        # Zod-validated config
│   ├── lib/
│   │   ├── prisma.ts       # Prisma client (service's own DB)
│   │   ├── jwt.ts          # JWT helpers
│   │   ├── errors.ts       # AppError classes
│   │   └── websocket.ts    # Socket.io setup (if needed)
│   ├── middleware/
│   │   ├── auth.ts         # JWT verification
│   │   ├── error-handler.ts
│   │   └── request-id.ts
│   ├── controllers/        # HTTP request handlers
│   ├── services/           # Business logic
│   ├── routes/             # Route definitions
│   ├── validators/         # Zod schemas
│   └── types/              # Shared types
├── prisma/
│   ├── schema.prisma       # Service's own schema
│   └── migrations/
├── package.json
├── tsconfig.json
└── .env
```

## Service Ports

| Service | Port | Database |
|---------|------|----------|
| Auth | 3001 | auth_db |
| User | 3002 | user_db |
| Workspace | 3003 | workspace_db |
| Project | 3004 | project_db |
| Board | 3005 | board_db |
| Task | 3006 | task_db |
| Comment | 3007 | comment_db |
| Attachment | 3008 | attachment_db |
| Activity | 3009 | activity_db |
| Notification | 3010 | notification_db |
| Webhook | 3011 | webhook_db |
| Search | 3012 | search_db |
| Report | 3013 | report_db |

## Communication

- **Sync (HTTP):** Service A calls Service B directly via `http://<service>:<port>/api/v1/...` when it needs an immediate answer
- **Async (Redis Pub/Sub):** Services publish events to Redis, other services subscribe. Used for notifications, activity logs, webhooks, search indexing

## What Not to Do

- ❌ Do not skip reading `skills/` files before coding
- ❌ Do not use `any` type
- ❌ Do not log with `console.log`/`console.error`
- ❌ Do not scatter `process.env` reads — use config module
- ❌ Do not send stack traces to clients in production
- ❌ Do not skip `npm run check` before finishing
- ❌ Do not weaken tests to make them pass
- ❌ Do not add `.skip` or `.only` to tests
- ❌ Do not start, stop, or restart any services (Node.js or Docker) without explicit user permission — always ask first before running service lifecycle commands

## Local Development

```bash
# Start infrastructure
docker compose up -d

# Start ALL services (preferred)
npm run dev:all

# Start a single service (example: auth)
cd services/auth-service
npm run dev

# Run checks
npm run check  # typecheck + lint + test + audit

# View emails
open http://localhost:8025  # Mailpit UI

# View database
npx prisma studio           # Per service, in service directory
```

**Before running any command, check `package.json` scripts first.** Use defined npm scripts (`dev:all`, `infra:up`, `infra:down`, `check`) instead of custom shell/PowerShell scripts. The npm scripts are portable, version-controlled, and the canonical way to operate this project.

---

## Summary

**Read `skills/` → Write code following the patterns → Run `npm run check` → Report results.**

These rules exist so that any AI agent (or human) produces consistent, production-ready code across all 13 microservices without breaking the system.
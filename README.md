# Task Management Backend

> A production-ready **Task Management REST + WebSocket API** (Jira/Trello-like) built with **13 microservices**, featuring real-time updates, event-driven architecture, and comprehensive API documentation.

[![Node.js](https://img.shields.io/badge/Node.js-24+-green.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue.svg)](https://www.typescriptlang.org/)
[![Express](https://img.shields.io/badge/Express-4.18-lightgrey.svg)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-blue.svg)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-5.10-2D3748.svg)](https://www.prisma.io/)
[![Socket.io](https://img.shields.io/badge/Socket.io-4.7-black.svg)](https://socket.io/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED.svg)](https://www.docker.com/)
[![Vitest](https://img.shields.io/badge/Vitest-1.2-yellow.svg)](https://vitest.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## 📋 Overview

This project implements a **complete task management backend** with 13 independently deployable microservices. It demonstrates production-grade patterns including:

- **Event-driven architecture** via Redis Pub/Sub
- **Real-time WebSocket** updates (Socket.io)
- **Synchronous HTTP** service-to-service communication
- **Comprehensive OpenAPI/Swagger** documentation per service
- **Strict TypeScript** with zero `any`, no non-null assertions
- **Layered architecture** per service (Controllers → Services → Prisma/DB)

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENTS (curl, Postman, Browser)         │
└─────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────┐
│              DIRECT SERVICE ACCESS (No API Gateway)             │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐       │
│  │ Auth :3001│  │ User :3002│  │Workspace:3003│  │Project:3004│       │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘       │
│       │             │             │             │              │
│  ┌────┴─────┐  ┌────┴─────┐  ┌────┴─────┐  ┌────┴─────┐       │
│  │ Board:3005│  │ Task:3006│  │Comment:3007│  │Attach:3008│       │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘       │
│       │             │             │             │              │
│  ┌────┴─────┐  ┌────┴─────┐  ┌────┴─────┐  ┌────┴─────┐       │
│  │Activity:3009│ │Notif:3010│  │Webhook:3011│ │Search:3012│       │
│  └────┬─────┘  └────┬─────┘  └────┴─────┘  └────┬─────┘       │
│       │             │             │             │              │
│       └─────────────┴─────────────┴─────────────┴─────────────┘     │
│                           │                                          │
│                           ▼                                          │
│              ┌────────────────────────┐                             │
│              │   SHARED INFRASTRUCTURE │                             │
│              │ PostgreSQL (13 DBs)    │                             │
│              │ Redis (Pub/Sub)        │                             │
│              │ Mailpit (SMTP)         │                             │
│              │ Filesystem (./uploads/)│                             │
│              └────────────────────────┘                             │
└─────────────────────────────────────────────────────────────────┘
```

### Service Catalog

| Service | Port | Database | Description |
|---------|------|----------|-------------|
| **Auth** | 3001 | `auth_db` | Registration, login, JWT (RS256), refresh tokens, password reset, email verification |
| **User** | 3002 | `user_db` | Profile, preferences, avatar upload, timezone/locale |
| **Workspace** | 3003 | `workspace_db` | Workspace CRUD, members, roles (Owner/Admin/Member/Viewer) |
| **Project** | 3004 | `project_db` | Project CRUD, project keys (PROJ, WEB), project members |
| **Board** | 3005 | `board_db` | Board CRUD, columns, WIP limits |
| **Task** | 3006 | `task_db` | Task CRUD, movement, assignment, subtasks, labels, relations, watchers, **WebSocket** |
| **Comment** | 3007 | `comment_db` | Comments, @mentions, replies, edit history |
| **Attachment** | 3008 | `attachment_db` | File upload, metadata, local storage (`./uploads/`) |
| **Activity** | 3009 | `activity_db` | Immutable audit log of all system events |
| **Notification** | 3010 | `notification_db` | In-app notifications + email via Mailpit |
| **Webhook** | 3011 | `webhook_db` | Webhook registration, HMAC-SHA256 signing, exponential backoff retry |
| **Search** | 3012 | `search_db` | Full-text search (PostgreSQL tsvector), filters, saved searches |
| **Report** | 3013 | `report_db` | Burndown, velocity, cumulative flow, CSV/JSON export |

---

## 🚀 Quick Start

### Prerequisites
- **Node.js 24+**
- **Docker & Docker Compose**
- **pnpm** (or npm/yarn)

### 1. Start Infrastructure
```bash
docker compose up -d
```
Starts: PostgreSQL (5432), Redis (6379), Mailpit (8025/1025)

### 2. Install Dependencies
```bash
npm install
# Or install per-service:
cd services/auth-service && npm install
# ... repeat for all 13 services
```

### 3. Run Database Migrations (per service)
```bash
cd services/auth-service && npx prisma migrate dev
cd services/user-service && npx prisma migrate dev
# ... repeat for all 13 services
```

### 4. Start Services

**Option A: All at once (with concurrently)**
```bash
npm run dev:all
```

**Option B: Individual terminals (recommended for debugging)**
```bash
# Terminal 1
cd services/auth-service && npm run dev      # Port 3001

# Terminal 2
cd services/user-service && npm run dev      # Port 3002

# ... repeat for all 13 services
```

### 5. Verify
| Service | Health Check | Swagger UI |
|---------|-------------|------------|
| Auth | `http://localhost:3001/healthz` | `http://localhost:3001/docs` |
| User | `http://localhost:3002/healthz` | `http://localhost:3002/docs` |
| ... | ... | ... |
| Report | `http://localhost:3013/healthz` | `http://localhost:3013/docs` |

---

## 🔌 API Documentation

Each service exposes **interactive Swagger UI** at `/docs` and **OpenAPI 3.0 JSON** at `/docs/openapi.json`:

| Service | Swagger UI | OpenAPI JSON |
|---------|-------------|--------------|
| Auth | [localhost:3001/docs](http://localhost:3001/docs) | [localhost:3001/docs/openapi.json](http://localhost:3001/docs/openapi.json) |
| User | [localhost:3002/docs](http://localhost:3002/docs) | [localhost:3002/docs/openapi.json](http://localhost:3002/docs/openapi.json) |
| Workspace | [localhost:3003/docs](http://localhost:3003/docs) | [localhost:3003/docs/openapi.json](http://localhost:3003/docs/openapi.json) |
| Project | [localhost:3004/docs](http://localhost:3004/docs) | [localhost:3004/docs/openapi.json](http://localhost:3004/docs/openapi.json) |
| Board | [localhost:3005/docs](http://localhost:3005/docs) | [localhost:3005/docs/openapi.json](http://localhost:3005/docs/openapi.json) |
| Task | [localhost:3006/docs](http://localhost:3006/docs) | [localhost:3006/docs/openapi.json](http://localhost:3006/docs/openapi.json) |
| Comment | [localhost:3007/docs](http://localhost:3007/docs) | [localhost:3007/docs/openapi.json](http://localhost:3007/docs/openapi.json) |
| Attachment | [localhost:3008/docs](http://localhost:3008/docs) | [localhost:3008/docs/openapi.json](http://localhost:3008/docs/openapi.json) |
| Activity | [localhost:3009/docs](http://localhost:3009/docs) | [localhost:3009/docs/openapi.json](http://localhost:3009/docs/openapi.json) |
| Notification | [localhost:3010/docs](http://localhost:3010/docs) | [localhost:3010/docs/openapi.json](http://localhost:3010/docs/openapi.json) |
| Webhook | [localhost:3011/docs](http://localhost:3011/docs) | [localhost:3011/docs/openapi.json](http://localhost:3011/docs/openapi.json) |
| Search | [localhost:3012/docs](http://localhost:3012/docs) | [localhost:3012/docs/openapi.json](http://localhost:3012/docs/openapi.json) |
| Report | [localhost:3013/docs](http://localhost:3013/docs) | [localhost:3013/docs/openapi.json](http://localhost:3013/docs/openapi.json) |

### Using Swagger UI
1. Open any `/docs` URL above
2. Click **"Authorize"** → paste JWT access token
3. Click any endpoint → **"Try it out"** → fill parameters → **"Execute"**
4. View real response with status code, headers, body

### Using curl
```bash
# Login to get token
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password123"}' \
  -c cookies.txt

# Use token for authenticated requests
curl -X GET http://localhost:3006/api/v1/tasks \
  -H "Authorization: Bearer <access_token>" \
  -b cookies.txt
```

---

## 🔄 Communication Patterns

### 1. Synchronous (HTTP/REST)
Services call each other directly when an immediate answer is needed:

| Scenario | Caller | Callee | Endpoint |
|----------|--------|--------|----------|
| Verify JWT | Task, Board, Comment | Auth | `GET /auth/verify` |
| Get project key | Task | Project | `GET /api/v1/projects/:id` |
| Get board columns | Task | Board | `GET /api/v1/boards/:id/columns` |
| Check workspace access | Board | Workspace | `GET /api/v1/workspaces/:id/members/:userId` |
| Verify task exists | Comment, Attachment | Task | `GET /api/v1/tasks/:taskId` |

**Implementation:** Shared `http-client.ts` with 5s timeout, 3 retries (exponential backoff), request ID & auth header forwarding.

### 2. Asynchronous (Redis Pub/Sub)
Services publish events; others subscribe and react:

| Event | Publisher | Subscribers |
|-------|-----------|-------------|
| `task.created` | Task | Activity, Notification, Webhook, Search |
| `task.updated` | Task | Activity, Notification, Webhook |
| `task.moved` | Task | Activity, Notification, WebSocket |
| `task.deleted` | Task | Activity, Notification, Webhook, Search |
| `comment.created` | Comment | Activity, Notification, Webhook |
| `attachment.uploaded` | Attachment | Activity, Notification, Search |
| `workspace.member.added` | Workspace | Notification |
| `user.registered` | Auth | User, Notification |

**Event Format:**
```json
{
  "event": "task.created",
  "payload": { "taskId": "...", "projectId": "...", "boardId": "..." },
  "timestamp": "2026-12-05T10:00:00.000Z",
  "idempotencyKey": "clx7k9v2m0000abc123def"
}
```

### 3. Real-time (WebSocket / Socket.io)
Embedded in **Task Service (port 3006)**.

**Authentication:** JWT in handshake `auth` or `Authorization` header

**Rooms:**
- `board:{boardId}` — task create/update/move/delete
- `task:{taskId}` — comments, attachments, typing indicators

**Server → Client Events:**
- `task:created`, `task:updated`, `task:moved`, `task:deleted` → board rooms
- `comment:created`, `comment:updated`, `comment:deleted` → task rooms
- `attachment:uploaded` → task rooms
- `user:typing`, `user:stopped_typing` → task rooms
- `user:presence` → broadcast (online/away/busy)
- `user:online`, `user:offline` → broadcast

**Client → Server Events:**
- `join:board`, `leave:board`
- `join:task`, `leave:task`
- `typing:start`, `typing:stop`
- `presence:update`

---

## 🔐 Authentication

- **Access Token:** RS256 JWT, 15 min expiry, `Authorization: Bearer <token>`
- **Refresh Token:** 64-char random, SHA-256 hashed in `auth_db`, 7 days, httpOnly cookie
- **Rotation:** Each refresh generates new access + refresh token; old refresh revoked
- **Reuse Detection:** Same refresh token used twice → revoke all tokens for that user
- **Service-to-Service:** Services forward `Authorization` header and `X-Request-ID`

---

## 📝 Error Format

All services return consistent error responses:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input",
    "statusCode": 422,
    "details": { "field": "title", "issue": "Required" }
  }
}
```

**Status Codes:** 200, 201, 204, 400, 401, 403, 404, 409, 422, 429, 500

---

## 📦 Project Structure

```
fake-api-development-for-testing/
├── docker-compose.yml          # PostgreSQL, Redis, Mailpit
├── package.json                # Root scripts (infra, dev:all, etc.)
├── .eslintrc.js                # Shared ESLint config
├── docs/
│   └── ARCHITECTURE.md         # Complete architecture guide
├── phases/                     # Phase tracking documents
├── skills/                     # Binding rules for AI agents
└── services/
    ├── auth-service/           # Port 3001
    ├── user-service/           # Port 3002
    ├── workspace-service/      # Port 3003
    ├── project-service/        # Port 3004
    ├── board-service/          # Port 3005
    ├── task-service/           # Port 3006 (+ WebSocket)
    ├── comment-service/        # Port 3007
    ├── attachment-service/     # Port 3008
    ├── activity-service/       # Port 3009
    ├── notification-service/   # Port 3010
    ├── webhook-service/        # Port 3011
    ├── search-service/         # Port 3012
    └── report-service/         # Port 3013
```

### Per-Service Structure (Layered)
```
services/<service-name>/
├── src/
│   ├── server.ts           # Entry point (listen + graceful shutdown)
│   ├── app.ts              # Express app setup (no listen)
│   ├── config/
│   │   └── index.ts        # Zod-validated config (fail-fast on missing env)
│   ├── lib/
│   │   ├── prisma.ts       # Prisma client (service's own DB)
│   │   ├── jwt.ts          # JWT helpers (if needed)
│   │   ├── errors.ts       # Custom AppError classes
│   │   ├── redis-pubsub.ts # Redis Pub/Sub client + EventPublisher
│   │   ├── logger.ts       # Pino structured JSON logger
│   │   └── http-client.ts  # Shared HTTP client (sync calls)
│   ├── middleware/
│   │   ├── auth.ts         # JWT verification
│   │   ├── error-handler.ts
│   │   ├── request-id.ts
│   │   └── validate.ts     # Zod validation middleware
│   ├── controllers/        # HTTP request handlers
│   ├── services/           # Business logic (pure, testable)
│   ├── routes/             # Route definitions
│   ├── validators/         # Zod schemas (body/params/query)
│   └── types/              # Shared types, events
├── prisma/
│   ├── schema.prisma       # Service's own schema
│   └── migrations/
├── package.json
├── tsconfig.json
└── .env
```

---

## 🧪 Testing

```bash
# Run tests for a specific service
cd services/task-service
npm test

# Run all checks (typecheck + lint + test + audit)
npm run check

# Type check only
npm run typecheck

# Lint only
npm run lint
```

**Test Stack:** Vitest + Supertest (unit/integration), Testcontainers (e2e)

---

## 🛠️ Development Commands

```bash
# Infrastructure
npm run infra:up      # docker compose up -d
npm run infra:down    # docker compose down

# Services
npm run dev:all       # Start all 13 services (concurrently)
npm run dev:auth      # Start single service (repeat for each)
npm run dev:user
# ... etc

# Database (per service)
cd services/auth-service
npx prisma migrate dev    # Run migrations
npx prisma studio         # Open Prisma Studio UI
npx prisma db seed        # Seed test data

# Logs
docker compose logs -f postgres
docker compose logs -f redis
```

---

## 📚 Key Features Implemented

| Area | Features |
|------|----------|
| **Auth** | Register, login, JWT (RS256), refresh rotation, password reset, email verification (Mailpit) |
| **Workspaces** | CRUD, members, roles (Owner/Admin/Member/Viewer), invitations |
| **Projects** | CRUD, auto-generated keys (PROJ, WEB), project members |
| **Boards** | Kanban boards, columns, WIP limits, reorder |
| **Tasks** | CRUD, keys (PROJ-1), movement, assignment, subtasks, labels, relations, watchers, optimistic locking |
| **Comments** | CRUD, @mentions, replies, edit history |
| **Attachments** | File upload to `./uploads/`, metadata, download |
| **Activity** | Immutable audit log (all entity changes) |
| **Notifications** | In-app + email (Mailpit), mark read, bulk mark read |
| **Webhooks** | Register URLs, HMAC-SHA256, exponential backoff retry (1m→24h), delivery tracking |
| **Search** | Full-text (tsvector), advanced filters, saved searches |
| **Reports** | Burndown, velocity, cumulative flow, time-in-status, CSV/JSON export |
| **Real-time** | Socket.io on Task Service, board/task rooms, presence, typing, reconnection sync |

---

## 🏗️ Development Phases

| Phase | Focus | Status |
|-------|-------|--------|
| **Phase 0** | Foundation: Docker, Prisma, Auth, Express, logging, errors, shutdown | ✅ **Complete** |
| **Phase 1** | 11 Core Domain Services | ✅ **Complete** |
| **Phase 2** | Cross-Service Integration: HTTP sync, Redis Pub/Sub, WebSocket | ✅ **Complete** |
| **Phase 3** | Quality & Production: load testing, security, DB optimization, API Keys, E2E tests | 🔄 **In Progress** (OpenAPI docs ✅) |

---

## 🔧 Code Standards (Enforced)

- ✅ **No `any` type** — Use `unknown` + type guards
- ✅ **No non-null assertions (`!`)** on external data
- ✅ **No `console.log`** — Use Pino structured JSON logger
- ✅ **All input validated** — Zod schemas (body/params/query), 422 on failure
- ✅ **All errors use AppError classes** — No raw `Error` throws
- ✅ **Config from single module** — Zod-validated, fail-fast on missing env
- ✅ **Explicit return types** on all exported functions
- ✅ **Request ID in every log** — Correlation across services

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Run `npm run check` before committing (typecheck + lint + test + audit)
4. Commit your changes (`git commit -m 'Add amazing feature'`)
5. Push to the branch (`git push origin feature/amazing-feature`)
6. Open a Pull Request

---

## 📖 Documentation

- [Architecture Guide](docs/ARCHITECTURE.md) — Complete system design, data flows, API links
- [Phase Tracking](phases/) — Phase 0-3 progress and deliverables
- [Agent Rules](AGENTS.md) — Binding rules for AI agents (skills/)
- [Features](features.md) — Detailed feature list with tables

---

**Built with ❤️ for learning and production reference.**
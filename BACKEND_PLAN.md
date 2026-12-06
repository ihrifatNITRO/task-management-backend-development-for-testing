# Task Management Backend - Backend Development Plan (Microservices)

> **Focus:** Pure backend API development - microservices architecture  
> **Goal:** Build a production-quality REST + WebSocket API that runs locally  
> **Architecture:** Microservices with layered pattern per service  
> **Communication:** Hybrid (HTTP/REST sync + Message Queue async via Redis)  
> **Database:** Database per service (one PostgreSQL container, multiple databases)  
> **Access:** Direct service access (no API gateway)

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        CLIENTS (curl, Postman, Browser, Mobile)             │
└─────────────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                    DIRECT SERVICE ACCESS (No API Gateway)                   │
│  Each service has its own port. Clients call services directly.             │
│                                                                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │
│  │ Auth Service│  │ User Service│  │Workspace Svc│  │ Project Svc │        │
│  │   :3001     │  │   :3002     │  │    :3003    │  │    :3004    │        │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘        │
│  ┌──────┴──────┐  ┌──────┴──────┐  ┌──────┴──────┐  ┌──────┴──────┐        │
│  │Controllers  │  │Controllers  │  │Controllers  │  │Controllers  │        │
│  │  Services   │  │  Services   │  │  Services   │  │  Services   │        │
│  │    Prisma   │  │    Prisma   │  │    Prisma   │  │    Prisma   │        │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘        │
│  ┌──────┴──────┐  ┌──────┴──────┐  ┌──────┴──────┐  ┌──────┴──────┐        │
│  │ auth_db     │  │ user_db     │  │ workspace_db│  │ project_db  │        │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘        │
│                                                                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │
│  │ Board Svc   │  │ Task Svc    │  │ Comment Svc │  │ AttachmentSvc│        │
│  │   :3005     │  │   :3006     │  │    :3007    │  │     :3008   │        │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘        │
│  ┌──────┴──────┐  ┌──────┴──────┐  ┌──────┴──────┐  ┌──────┴──────┐        │
│  │Controllers  │  │Controllers  │  │Controllers  │  │Controllers  │        │
│  │  Services   │  │  Services   │  │  Services   │  │  Services   │        │
│  │    Prisma   │  │    Prisma   │  │    Prisma   │  │    Prisma   │        │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘        │
│  ┌──────┴──────┐  ┌──────┴──────┐  ┌──────┴──────┐  ┌──────┴──────┐        │
│  │ board_db    │  │ task_db     │  │ comment_db  │  │ attachment_db│        │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘        │
│                                                                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │
│  │ Activity Svc│  │ Notification│  │ Webhook Svc │  │ Search Svc  │        │
│  │   :3009     │  │   :3010     │  │    :3011    │  │    :3012    │        │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘        │
│  ┌──────┴──────┐  ┌──────┴──────┐  ┌──────┴──────┐  ┌──────┴──────┐        │
│  │Controllers  │  │Controllers  │  │Controllers  │  │Controllers  │        │
│  │  Services   │  │  Services   │  │  Services   │  │  Services   │        │
│  │    Prisma   │  │    Prisma   │  │    Prisma   │  │    Prisma   │        │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘        │
│  ┌──────┴──────┐  ┌──────┴──────┐  ┌──────┴──────┐  ┌──────┴──────┐        │
│  │ activity_db │  │ notification│  │ webhook_db  │  │ search_db   │        │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘        │
│                                                                             │
│  ┌─────────────┐                                                          │
│  │ Report Svc  │                                                          │
│  │   :3013     │                                                          │
│  └──────┬──────┘                                                          │
│  ┌──────┴──────┐                                                          │
│  │Controllers  │                                                          │
│  │  Services   │                                                          │
│  │    Prisma   │                                                          │
│  └──────┬──────┘                                                          │
│  ┌──────┴──────┐                                                          │
│  │ report_db   │                                                          │
│  └─────────────┘                                                          │
└─────────────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                    SHARED INFRASTRUCTURE (Docker Compose)                   │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │
│  │ PostgreSQL  │  │   Redis     │  │   Mailpit   │  │   Filesystem│        │
│  │ :5432       │  │   :6379     │  │   :8025     │  │  ./uploads/ │        │
│  │ (13 DBs)    │  │ (Pub/Sub)   │  │ (SMTP UI)   │  │ (File storage)│        │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘        │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Service List (Fine-Grained Microservices)

| # | Service | Port | Responsibility | Database |
|---|---------|------|----------------|----------|
| 1 | Auth Service | 3001 | Register, login, JWT tokens, password reset, email verification | auth_db |
| 2 | User Service | 3002 | User profile, preferences, timezone, avatar | user_db |
| 3 | Workspace Service | 3003 | Workspace CRUD, members, roles | workspace_db |
| 4 | Project Service | 3004 | Project CRUD, project keys, project members | project_db |
| 5 | Board Service | 3005 | Board CRUD, columns, WIP limits | board_db |
| 6 | Task Service | 3006 | Task CRUD, movement, assignment, subtasks, labels, relations | task_db |
| 7 | Comment Service | 3007 | Comments, @mentions, edit history | comment_db |
| 8 | Attachment Service | 3008 | File upload, download, metadata, thumbnails | attachment_db |
| 9 | Activity Service | 3009 | Activity log, audit trail | activity_db |
| 10 | Notification Service | 3010 | In-app notifications, email via Mailpit | notification_db |
| 11 | Webhook Service | 3011 | Webhook registration, HMAC signing, delivery retry | webhook_db |
| 12 | Search Service | 3012 | Full-text search, filters, saved searches | search_db |
| 13 | Report Service | 3013 | Burndown, velocity, cumulative flow, export | report_db |

---

## Per-Service Structure (Layered Pattern)

Each microservice follows the same layered structure:

```
services/<service-name>/
├── src/
│   ├── server.ts           # Entry point (Express app + listen)
│   ├── app.ts              # Express app setup with middleware
│   ├── config/
│   │   └── index.ts        # Zod-validated environment config
│   ├── lib/
│   │   ├── prisma.ts       # Prisma client (connects to service's own DB)
│   │   ├── jwt.ts          # JWT helpers (if needed)
│   │   └── errors.ts       # Custom error classes
│   ├── middleware/
│   │   ├── auth.ts         # JWT verification middleware
│   │   ├── error-handler.ts
│   │   └── request-id.ts
│   ├── controllers/        # Request handlers (HTTP layer)
│   │   └── *.controller.ts
│   ├── services/           # Business logic
│   │   └── *.service.ts
│   ├── routes/             # Route definitions
│   │   └── *.routes.ts
│   ├── validators/         # Input validation schemas (Zod)
│   │   └── *.validators.ts
│   └── types/              # Shared types
│       └── index.ts
├── prisma/
│   ├── schema.prisma       # Service's own Prisma schema
│   └── migrations/
├── package.json
├── tsconfig.json
└── .env
```

**Layer flow:**
```
HTTP Request → Route → Controller → Service → Prisma → Database
```

---

## Communication Patterns

### 1. Synchronous: HTTP/REST
Used when a service needs an immediate answer from another service.

| Scenario | Calling Service | Called Service | Example |
|----------|----------------|----------------|---------|
| Verify JWT token | Task Service | Auth Service | `GET http://auth-service:3001/auth/verify` |
| Get user details | Task Service | User Service | `GET http://user-service:3002/users/:id` |
| Check workspace access | Board Service | Workspace Service | `GET http://workspace-service:3003/workspaces/:id/members/:userId` |
| Get project key | Task Service | Project Service | `GET http://project-service:3004/projects/:id` |
| Get board columns | Task Service | Board Service | `GET http://board-service:3005/boards/:id/columns` |

### 2. Asynchronous: Message Queue (Redis Pub/Sub)
Used for events that don't need an immediate response. Services publish events, other services subscribe.

| Event | Publisher | Subscribers |
|-------|-----------|-------------|
| `task.created` | Task Service | Activity Service, Notification Service, Webhook Service, Search Service |
| `task.updated` | Task Service | Activity Service, Notification Service, Webhook Service |
| `task.moved` | Task Service | Activity Service, Notification Service, WebSocket Service |
| `comment.created` | Comment Service | Activity Service, Notification Service, Webhook Service |
| `attachment.uploaded` | Attachment Service | Activity Service, Notification Service |
| `workspace.member.added` | Workspace Service | Notification Service |
| `user.registered` | Auth Service | User Service, Notification Service |

**Redis Pub/Sub flow:**
```
Task Service → Redis PUBLISH "task.created" → Redis SUBSCRIBERS (Activity, Notification, Webhook, Search)
```

---

## Authentication Flow (Microservices)

```
Client Login Request
    │
    ▼
Auth Service (port 3001)
    ├── Validates credentials against auth_db
    ├── Generates RS256 JWT access token (15 min)
    ├── Creates refresh token (7 days, stored in auth_db)
    ├── Sets httpOnly refresh cookie
    └── Returns access token in response body
    │
    ▼
Client stores access token (memory) + refresh token (cookie)
    │
    ▼
Client calls Task Service (port 3006)
    ├── Sends access token in Authorization header
    ├── Sends refresh cookie automatically
    │
    ▼
Task Service middleware verifies JWT signature
    │
    ▼
Task Service may call Auth Service to validate token (sync HTTP)
    │
    ▼
If access token expired → Client calls /auth/refresh → New access token
```

**Token Strategy:**
- **Access Token**: RS256 JWT, 15 minutes expiry, sent in `Authorization: Bearer <token>` header
- **Refresh Token**: Random 64-char string, SHA-256 hashed and stored in auth_db, 7 days expiry, httpOnly cookie
- **Rotation**: Each refresh generates new access + refresh token, old refresh revoked
- **Reuse Detection**: Same refresh token used twice → revoke all tokens for that user

---

## Database Per Service (One PostgreSQL Container)

Docker Compose runs one PostgreSQL container with 13 separate databases:

```yaml
# docker-compose.yml (services section)
postgres:
  image: postgres:16-alpine
  environment:
    POSTGRES_USER: taskapi
    POSTGRES_PASSWORD: taskapi
    POSTGRES_DB: postgres  # default database
  ports: ["5432:5432"]
  volumes: [postgres_data:/var/lib/postgresql/data]

# Each service connects to its own database:
# auth_service   → DATABASE_URL=postgresql://taskapi:taskapi@localhost:5432/auth_db
# user_service   → DATABASE_URL=postgresql://taskapi:taskapi@localhost:5432/user_db
# workspace_service → DATABASE_URL=postgresql://taskapi:taskapi@localhost:5432/workspace_db
# ... (13 databases total)
```

**Database initialization:** A setup script creates all 13 databases on first container start.

---

## Shared Infrastructure

| Service | Port | Purpose |
|---------|------|---------|
| PostgreSQL | 5432 | All 13 service databases |
| Redis | 6379 | Pub/Sub for async events, rate limiting, Socket.io adapter |
| Mailpit | 8025 | Local SMTP email capture (web UI at localhost:8025) |
| Filesystem | `./uploads/` | Local file storage for attachments |

---

## Phase Plan

### Phase 0: Foundation (Week 1-2) ✅ **COMPLETE**
- Docker Compose setup (Postgres with 13 DBs, Redis, Mailpit)
- Project scaffold for each service (TypeScript, Express, ESLint, Prettier, Vitest)
- Config validation (Zod) for each service
- Health check endpoint on each service
- Shared library for JWT, error handling, logging (published as local package or copied)

### Phase 1: Auth & User Services (Week 2-3) ✅ **COMPLETE**
- Auth Service: register, login, refresh, logout, me, forgot password, reset password, verify email
- User Service: profile CRUD, preferences, avatar upload
- JWT token strategy implementation
- Email via Mailpit

### Phase 2: Core Domain Services (Week 3-8) ✅ **COMPLETE**
- Workspace Service (3003): CRUD, members, roles, slug
- Project Service (3004): CRUD, project keys, members
- Board Service (3005): CRUD, columns, WIP limits
- Task Service (3006): CRUD, keys, movement, assignment, subtasks, labels, relations, watchers
- Comment Service (3007): CRUD, @mentions, replies, edit history
- Attachment Service (3008): File upload, metadata, local storage
- Activity Service (3009): Immutable audit log
- Notification Service (3010): In-app + email via Mailpit
- Webhook Service (3011): Registration, HMAC signing, delivery retry
- Search Service (3012): Full-text search (PostgreSQL tsvector), filters, saved searches
- Report Service (3013): Burndown, velocity, cumulative flow, CSV export

### Phase 3: Cross-Service Integration & Events ✅ **COMPLETE**
- HTTP sync calls between services (Task → Board, Task → Project, Task → Auth, etc.)
- Redis Pub/Sub async events (task.created, task.updated, comment.created, etc.)
- Event publishing from each service
- Event consumers in Activity, Notification, Webhook, Search services
- WebSocket integration (Socket.io) for real-time updates

### Phase 4: Quality & Production Readiness 🔄 **IN PROGRESS**
- Load testing (k6) on each service
- Security scanning (npm audit, OWASP)
- Database optimization per service
- Backup/restore for each database
- Zero-downtime migration strategy
- Documentation (OpenAPI/Swagger per service) ✅ **Task Service done**
- API Keys service (scoped tokens, rotation, expiry)

---

## Development Commands

```bash
# Start all infrastructure
docker compose up -d

# Start individual service (example: task service)
cd services/task-service
npm run dev

# Database per service
cd services/auth-service
npx prisma migrate dev  # migrates auth_db
npx prisma db seed      # seeds auth_db

cd services/task-service
npx prisma migrate dev  # migrates task_db
# ... repeat for each service

# Testing
cd services/<service-name>
npm test

# Access URLs
# Auth:     http://localhost:3001
# User:     http://localhost:3002
# Workspace: http://localhost:3003
# Project:  http://localhost:3004
# Board:    http://localhost:3005
# Task:     http://localhost:3006
# Comment:  http://localhost:3007
# Attachment: http://localhost:3008
# Activity: http://localhost:3009
# Notification: http://localhost:3010
# Webhook:  http://localhost:3011
# Search:   http://localhost:3012
# Report:   http://localhost:3013
# Mailpit:  http://localhost:8025
# Postgres: localhost:5432
```

---

## API Design Conventions (Per Service)

| Convention | Standard |
|------------|----------|
| Base path | `/api/v1` |
| IDs | `cuid()` (e.g., `clx7k9v2m0000abc123`) |
| Task keys | `{PROJECT_KEY}-{NUMBER}` (e.g., `WEB-42`) |
| Timestamps | ISO 8601 UTC |
| Pagination | Cursor-based (`?cursor=xxx&limit=50`) |
| Filters | Query params |
| Errors | `{ error: { code, message, statusCode, details? } }` |
| Success | `{ data: ... }` or `{ data: [...], nextCursor }` |
| Versioning | URL path (`/api/v1/`) |

---

## Cross-Service Communication Examples

### Sync HTTP (Task Service calls Auth Service)
```typescript
// src/services/task.service.ts
import axios from 'axios';

async function verifyToken(token: string) {
  const response = await axios.get('http://auth-service:3001/auth/verify', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data.user;
}
```

### Async Event (Task Service publishes to Redis)
```typescript
// src/services/task.service.ts
import { createClient } from 'redis';

const publisher = createClient({ url: 'redis://localhost:6379' });

async function emitTaskCreated(task: Task) {
  await publisher.publish('task.created', JSON.stringify({
    event: 'task.created',
    taskId: task.id,
    projectId: task.projectId,
    timestamp: new Date().toISOString(),
  }));
}
```

### Async Consumer (Notification Service subscribes to Redis)
```typescript
// src/services/notification.service.ts
const subscriber = createClient({ url: 'redis://localhost:6379' });

await subscriber.subscribe('task.created');
subscriber.on('message', (channel, message) => {
  const event = JSON.parse(message);
  // Create notification for task assignee
  createNotification(event.taskId, 'Task created');
});
```

---

## Production Considerations

| Concern | Local Solution | Production Solution |
|---------|---------------|---------------------|
| Service discovery | Direct URLs (localhost:3001, etc.) | Kubernetes DNS or Consul |
| API Gateway | None (direct access) | Kong, AWS API Gateway, or NGINX |
| Load balancing | None | Kubernetes Service, AWS ALB |
| Database | One Postgres, 13 DBs | Managed RDS per service or separate instances |
| Message Queue | Redis (local) | RabbitMQ, Kafka, or AWS SQS |
| File storage | Local `./uploads/` | AWS S3, Cloudflare R2, Azure Blob |
| Email | Mailpit (local) | SendGrid, Mailgun, AWS SES |
| Monitoring | Pino logs per service | Prometheus + Grafana + ELK stack |
| Tracing | Request ID header | Jaeger, OpenTelemetry |

---

> **Version:** 2.0 | **Architecture:** Microservices (fine-grained) | **Pattern:** Layered per service | **Communication:** Hybrid (HTTP + Redis Pub/Sub) | **Database:** Per service (13 DBs in one Postgres container)
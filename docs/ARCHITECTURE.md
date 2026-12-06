# Task Management Backend - Architecture Documentation

> **Overview:** Complete API documentation and architecture guide for the Task Management Backend (Jira/Trello-like system)

---

## Quick Start

```bash
# Start infrastructure
docker compose up -d

# Start all services (each in separate terminal)
cd services/auth-service && npm run dev      # Port 3001
cd services/user-service && npm run dev      # Port 3002
cd services/workspace-service && npm run dev # Port 3003
cd services/project-service && npm run dev   # Port 3004
cd services/board-service && npm run dev     # Port 3005
cd services/task-service && npm run dev      # Port 3006
cd services/comment-service && npm run dev   # Port 3007
cd services/attachment-service && npm run dev # Port 3008
cd services/activity-service && npm run dev  # Port 3009
cd services/notification-service && npm run dev # Port 3010
cd services/webhook-service && npm run dev   # Port 3011
cd services/search-service && npm run dev    # Port 3012
cd services/report-service && npm run dev    # Port 3013
```

**Access Points:**
- **API Docs (per service):** `http://localhost:<PORT>/docs`
- **Mailpit (email testing):** `http://localhost:8025`
- **PostgreSQL:** `localhost:5432` (13 databases)
- **Redis:** `localhost:6379`

---

## Service Catalog

| Service | Port | Database | Primary Responsibility |
|---------|------|----------|------------------------|
| **Auth** | 3001 | auth_db | Register, login, JWT tokens, password reset, email verification |
| **User** | 3002 | user_db | User profile, preferences, avatar upload |
| **Workspace** | 3003 | workspace_db | Workspace CRUD, members, roles (Owner/Admin/Member/Viewer) |
| **Project** | 3004 | project_db | Project CRUD, project keys (PROJ, WEB), project members |
| **Board** | 3005 | board_db | Board CRUD, columns, WIP limits |
| **Task** | 3006 | task_db | Task CRUD, movement, assignment, subtasks, labels, relations, watchers |
| **Comment** | 3007 | comment_db | Comments, @mentions, replies, edit history |
| **Attachment** | 3008 | attachment_db | File upload, metadata, local storage (`./uploads/`) |
| **Activity** | 3009 | activity_db | Immutable audit log of all system events |
| **Notification** | 3010 | notification_db | In-app notifications + email via Mailpit |
| **Webhook** | 3011 | webhook_db | Webhook registration, HMAC-SHA256 signing, delivery retry |
| **Search** | 3012 | search_db | Full-text search (PostgreSQL tsvector), filters, saved searches |
| **Report** | 3013 | report_db | Burndown, velocity, cumulative flow, CSV/JSON export |

---

## API Documentation Links

Each service exposes interactive Swagger UI at `/docs`:

| Service | Swagger UI | OpenAPI JSON |
|---------|------------|--------------|
| Auth | http://localhost:3001/docs | http://localhost:3001/docs/openapi.json |
| User | http://localhost:3002/docs | http://localhost:3002/docs/openapi.json |
| Workspace | http://localhost:3003/docs | http://localhost:3003/docs/openapi.json |
| Project | http://localhost:3004/docs | http://localhost:3004/docs/openapi.json |
| Board | http://localhost:3005/docs | http://localhost:3005/docs/openapi.json |
| **Task** | **http://localhost:3006/docs** | **http://localhost:3006/docs/openapi.json** |
| Comment | http://localhost:3007/docs | http://localhost:3007/docs/openapi.json |
| Attachment | http://localhost:3008/docs | http://localhost:3008/docs/openapi.json |
| Activity | http://localhost:3009/docs | http://localhost:3009/docs/openapi.json |
| Notification | http://localhost:3010/docs | http://localhost:3010/docs/openapi.json |
| Webhook | http://localhost:3011/docs | http://localhost:3011/docs/openapi.json |
| Search | http://localhost:3012/docs | http://localhost:3012/docs/openapi.json |
| Report | http://localhost:3013/docs | http://localhost:3013/docs/openapi.json |

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                        CLIENTS (curl, Postman, Browser)             │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                  DIRECT SERVICE ACCESS (No API Gateway)             │
│  Each service on its own port. Clients call services directly.      │
│                                                                     │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐           │
│  │ Auth :3001│  │ User :3002│  │Workspace:3003│  │Project:3004│           │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘           │
│       │             │             │             │                  │
│  ┌────┴─────┐  ┌────┴─────┐  ┌────┴─────┐  ┌────┴─────┐           │
│  │ Board:3005│  │ Task:3006│  │Comment:3007│  │Attach:3008│           │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘           │
│       │             │             │             │                  │
│  ┌────┴─────┐  ┌────┴─────┐  ┌────┴─────┐  ┌────┴─────┐           │
│  │Activity:3009│ │Notif:3010│  │Webhook:3011│ │Search:3012│           │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘           │
│       │             │             │             │                  │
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
└─────────────────────────────────────────────────────────────────────┘
```

---

## Communication Patterns

### 1. Synchronous: HTTP/REST

Used when a service needs an immediate answer from another service.

| Scenario | Calling Service | Called Service | Endpoint |
|----------|----------------|----------------|----------|
| Verify JWT token | Task, Board, Comment, etc. | Auth | `GET /auth/verify` |
| Get project key | Task | Project | `GET /api/v1/projects/:id` |
| Get board columns | Task | Board | `GET /api/v1/boards/:id/columns` |
| Check workspace access | Board | Workspace | `GET /api/v1/workspaces/:id/members/:userId` |
| Verify task exists | Comment, Attachment | Task | `GET /api/v1/tasks/:taskId` |

**Implementation:** Shared `http-client.ts` with:
- 5s timeout
- 3 retries with exponential backoff
- Request ID forwarding
- Auth header forwarding

### 2. Asynchronous: Redis Pub/Sub

Services publish events, other services subscribe and react.

| Event | Publisher | Subscribers |
|-------|-----------|-------------|
| `task.created` | Task Service | Activity, Notification, Webhook, Search |
| `task.updated` | Task Service | Activity, Notification, Webhook |
| `task.moved` | Task Service | Activity, Notification, WebSocket |
| `task.deleted` | Task Service | Activity, Notification, Webhook, Search |
| `comment.created` | Comment Service | Activity, Notification, Webhook |
| `comment.updated` | Comment Service | Activity, Notification, Webhook |
| `comment.deleted` | Comment Service | Activity, Notification, Webhook |
| `attachment.uploaded` | Attachment Service | Activity, Notification, Search |
| `workspace.member.added` | Workspace Service | Notification |
| `workspace.member.removed` | Workspace Service | Notification |
| `workspace.member.role_changed` | Workspace Service | Notification |
| `user.registered` | Auth Service | User, Notification |

**Event Format:**
```json
{
  "event": "task.created",
  "payload": { "taskId": "...", "projectId": "...", "boardId": "..." },
  "timestamp": "2026-12-05T10:00:00.000Z",
  "idempotencyKey": "clx7k9v2m0000abc123def"
}
```

### 3. Real-time: WebSocket (Socket.io)

Embedded in Task Service (port 3006).

**Authentication:** JWT in handshake auth or Authorization header

**Rooms:**
- `board:{boardId}` — task create/update/move/delete
- `task:{taskId}` — comments, attachments, typing indicators

**Events from Server:**
- `task:created`, `task:updated`, `task:moved`, `task:deleted` → board rooms
- `comment:created`, `comment:updated`, `comment:deleted` → task rooms
- `attachment:uploaded` → task rooms
- `user:typing`, `user:stopped_typing` → task rooms
- `user:presence` → broadcast (online/away/busy)
- `user:online`, `user:offline` → broadcast

**Client Events:**
- `join:board`, `leave:board`
- `join:task`, `leave:task`
- `typing:start`, `typing:stop`
- `presence:update`

---

## Data Flow Examples

### Create Task Flow
```
1. Client → POST /api/v1/tasks (Task Service)
2. Task Service → GET /api/v1/projects/:id (Project Service) → gets project key
3. Task Service → GET /api/v1/boards/:id/columns (Board Service) → validates column
4. Task Service → Creates task in task_db with key PROJ-1
5. Task Service → PUBLISH "task.created" to Redis
6. Redis → Activity Service → Creates audit log
7. Redis → Notification Service → Creates notification + sends email
8. Redis → Webhook Service → Finds matching webhooks → delivers with HMAC
8. Redis → Search Service → Creates SearchIndex entry
9. WebSocket → Broadcasts "task:created" to board:{boardId} room
```

### Add Comment Flow
```
1. Client → POST /api/v1/comments (Comment Service)
2. Comment Service → GET /api/v1/tasks/:taskId (Task Service) → verifies task exists
3. Comment Service → Creates comment in comment_db
4. Comment Service → PUBLISH "comment.created" to Redis
5. Redis → Activity Service → Creates audit log
6. Redis → Notification Service → Creates notification + sends email
7. Redis → Webhook Service → Delivers to matching webhooks
8. WebSocket → Broadcasts "comment:created" to task:{taskId} room
```

---

## Authentication

**Access Token:** RS256 JWT, 15 min expiry, sent in `Authorization: Bearer <token>` header
**Refresh Token:** 64-char random string, SHA-256 hashed in auth_db, 7 days expiry, httpOnly cookie
**Rotation:** Each refresh generates new access + refresh token, old refresh revoked
**Reuse Detection:** Same refresh token used twice → revoke all tokens for that user

**Service-to-Service:** Services forward `Authorization` header and `X-Request-ID` when calling other services.

---

## Error Format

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

**Common Status Codes:**
- 200 OK
- 201 Created
- 204 No Content
- 400 Bad Request
- 401 Unauthorized
- 403 Forbidden
- 404 Not Found
- 409 Conflict (duplicate, version mismatch)
- 422 Validation Error
- 429 Too Many Requests
- 500 Internal Server Error

---

## Pagination

Cursor-based pagination for list endpoints:

```
GET /api/v1/tasks?cursor=clx7k9v2m0000abc123def&limit=20
```

Response:
```json
{
  "data": [...],
  "nextCursor": "clx7k9v2m0000abc123ghi",
  "hasMore": true
}
```

---

## Task Keys

Auto-generated per project: `{PROJECT_KEY}-{SEQUENTIAL_NUMBER}`

Examples: `PROJ-1`, `PROJ-2`, `WEB-42`, `API-100`

---

## Webhooks

**Registration:** `POST /api/v1/webhooks` with target URL, events, secret
**Delivery:** POST to target URL with event payload
**Signature:** `X-Webhook-Signature: sha256=<HMAC_SHA256(payload, secret)>`
**Retry:** Exponential backoff (1m, 5m, 15m, 1h, 6h, 24h)
**Tracking:** All deliveries stored in webhook_db with status, response, error

---

## File Uploads

**Location:** `./uploads/attachments/` (local filesystem)
**Metadata stored:** filename, mimeType, size, uploaderId, taskId
**Access:** `GET /api/v1/attachments/:id/download` (streams file)

---

## Search

**Engine:** PostgreSQL `tsvector` + `tsquery`
**Indexed:** Task title, description, comments, labels
**Filters:** projectId, assigneeId, status, priority, labels, date ranges
**Saved Searches:** Persist filter combinations for reuse

---

## Reports

| Report Type | Description |
|-------------|-------------|
| Burndown | Scope vs completed per day |
| Velocity | Points completed per sprint |
| Cumulative Flow | WIP per column over time |
| Time in Status | Time spent per task per column |

**Export:** CSV or JSON with applied filters

---

## Development Commands

```bash
# Run tests for a service
cd services/<service-name>
npm test

# Type check
npm run build

# Lint
npm run lint

# Database
npx prisma migrate dev    # Run migrations
npx prisma studio         # Open DB UI
npx prisma db seed        # Seed test data

# View logs
docker compose logs -f postgres
docker compose logs -f redis
```

---

## Testing the API

### Using Swagger UI
1. Open `http://localhost:3006/docs` (Task Service)
2. Click "Authorize" → paste JWT access token
3. Click any endpoint → "Try it out" → fill parameters → "Execute"
4. View real response with status code, headers, body

### Using curl
```bash
# Login to get token
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password123"}' \
  -c cookies.txt

# Use token
curl -X GET http://localhost:3006/api/v1/tasks \
  -H "Authorization: Bearer <access_token>" \
  -b cookies.txt
```

### Using Postman
1. Import OpenAPI spec: `http://localhost:3006/docs/openapi.json`
2. Set auth: Bearer Token variable
3. Run collections

---

## Next Steps (Phase 3)

- [ ] Load Testing (k6)
- [ ] Security Scanning (npm audit, OWASP)
- [ ] Database Optimization (indexes, query plans)
- [ ] Backup & Restore Strategy
- [ ] Zero-Downtime Migration Strategy
- [ ] API Keys Service (scoped tokens)
- [ ] End-to-End Integration Tests (Testcontainers)
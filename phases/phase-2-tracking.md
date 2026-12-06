# Phase 2 Tracking — Cross-Service Integration & Events

**Purpose:** Track all deliverables for Phase 2. Each deliverable has: what it is for, how it will be developed, what things will be done, and completion status.

**Current status:** All 18 deliverables complete (18/18)

---

## Deliverable 1: HTTP Sync Client (Shared Library)

**What it is for:** Provides a reusable HTTP client for service-to-service calls with timeout, retry logic, auth header forwarding, and consistent error handling.

**How it will be developed:**
- Create shared package or copy to each service's `src/lib/http-client.ts`
- Configure axios with default timeout (5s), retry (3 attempts), exponential backoff
- Add request interceptor to forward Authorization header and request ID
- Add response interceptor for error normalization
- Export typed client functions for each target service

**What things will be done:**
- Create `src/lib/http-client.ts` in each service (or shared package)
- Configure axios instance with defaults
- Add request/response interceptors
- Export `getAuthService()`, `getUserService()`, `getWorkspaceService()`, `getProjectService()`, `getBoardService()`, `getTaskService()`, `getCommentService()`, `getAttachmentService()` clients
- Unit tests for client behavior

**Status:** ✅ Complete

---

## Deliverable 2: Task Service → Board Service Integration

**What it is for:** Task Service validates board/column existence and checks WIP limits before creating/moving tasks.

**How it will be developed:**
- Import Board Service HTTP client in Task Service
- Add calls to Board Service before task creation/movement
- Handle Board Service errors gracefully (circuit breaker pattern)

**What things will be done:**
- `GET /api/v1/boards/:id` — Verify board exists and belongs to project
- `GET /api/v1/boards/:id/columns` — Get columns for validation
- Check WIP limit before moving task into column
- Return 400 if board/column not found or WIP exceeded
- Unit tests with mocked Board Service responses

**Status:** ✅ Complete

---

## Deliverable 3: Task Service → Project Service Integration

**What it is for:** Task Service gets project key (e.g., "PROJ", "WEB") for auto-generating task keys like PROJ-1, PROJ-2.

**How it will be developed:**
- Import Project Service HTTP client in Task Service
- Call Project Service on task creation to get project key
- Cache project key in memory with TTL to reduce calls

**What things will be done:**
- `GET /api/v1/projects/:id` — Get project key
- Cache key for 5 minutes with in-memory store
- Handle Project Service unavailable (fallback to cached key or error)
- Unit tests with mocked Project Service responses

**Status:** ✅ Complete

---

## Deliverable 4: Task Service → Auth Service Integration

**What it is for:** Task Service verifies JWT tokens by calling Auth Service (or uses shared public key for local verification with remote fallback).

**How it will be developed:**
- Import Auth Service HTTP client in Task Service
- Add token verification endpoint call in auth middleware
- Cache JWKS/public key for local verification

**What things will be done:**
- `GET /api/v1/auth/verify` — Verify access token validity
- Cache public key/JWKS for local RS256 verification
- Fallback to Auth Service call if local verification fails
- Handle token expiry, revocation, invalid signature
- Unit tests with mocked Auth Service responses

**Status:** ✅ Complete

---

## Deliverable 5: Board Service → Workspace Service Integration

**What it is for:** Board Service verifies user is a workspace member before allowing board operations.

**How it will be developed:**
- Import Workspace Service HTTP client in Board Service
- Add member verification on board create/update/delete

**What things will be done:**
- `GET /api/v1/workspaces/:id/members/:userId` — Check membership and role
- Verify user has at least Member role for board operations
- Return 403 if not a member or insufficient role
- Unit tests with mocked Workspace Service responses

**Status:** ✅ Complete

---

## Deliverable 6: Comment Service → Task Service Integration

**What it is for:** Comment Service verifies task exists before creating/updating comments.

**How it will be developed:**
- Import Task Service HTTP client in Comment Service
- Add task existence check on comment create/update

**What things will be done:**
- `GET /api/v1/tasks/:taskId` — Verify task exists
- Return 404 if task not found
- Unit tests with mocked Task Service responses

**Status:** ✅ Complete

---

## Deliverable 7: Attachment Service → Task Service Integration

**What it is for:** Attachment Service verifies task exists before creating attachments.

**How it will be developed:**
- Import Task Service HTTP client in Attachment Service
- Add task existence check on attachment create

**What things will be done:**
- `GET /api/v1/tasks/:taskId` — Verify task exists
- Return 404 if task not found
- Unit tests with mocked Task Service responses

**Status:** ✅ Complete

---

## Deliverable 8: Redis Pub/Sub Infrastructure

**What it is for:** Shared Redis publisher/subscriber setup with connection management, automatic reconnection, and error handling for all async event communication.

**How it will be developed:**
- Create `src/lib/redis-pubsub.ts` in each service (or shared package)
- Configure Redis client with connection pooling, retry strategy
- Implement publisher with `publish(channel, event)` method
- Implement subscriber with `subscribe(channel, handler)` method
- Add graceful shutdown handling

**What things will be done:**
- Create Redis client factory with connection options
- Implement `EventPublisher` class with `publish()` method
- Implement `EventSubscriber` class with `subscribe()` method
- Add automatic reconnection with exponential backoff
- Add health check for Redis connection
- Unit tests for publish/subscribe flow

**Status:** ✅ Complete

---

## Deliverable 9: Event Types Definition (Shared)

**What it is for:** TypeScript types for all async events to ensure type safety across publishers and subscribers.

**How it will be developed:**
- Create shared types package or copy to each service's `src/types/events.ts`
- Define event payload interfaces for each event type
- Include metadata: timestamp, correlationId, causationId

**What things will be done:**
- Define `TaskCreatedEvent`, `TaskUpdatedEvent`, `TaskMovedEvent`
- Define `CommentCreatedEvent`, `CommentUpdatedEvent`, `CommentDeletedEvent`
- Define `AttachmentUploadedEvent`
- Define `WorkspaceMemberAddedEvent`, `WorkspaceMemberRemovedEvent`
- Define `UserRegisteredEvent`
- Define base `EventEnvelope<T>` with metadata
- Export all types for use in publishers/subscribers

**Status:** ✅ Complete

---

## Deliverable 10: Task Service Event Publishing

**What it is for:** Task Service publishes events when tasks are created, updated, moved, or deleted.

**How it will be developed:**
- Import EventPublisher in Task Service
- Publish events after successful database operations
- Include full task data in event payload

**What things will be done:**
- Publish `task.created` after task creation (full task data)
- Publish `task.updated` after task update (changed fields + full task)
- Publish `task.moved` after column/position change (fromColumn, toColumn, position)
- Publish `task.deleted` after task deletion (taskId, projectId)
- Unit tests verifying events published with correct payloads

**Status:** ✅ Complete

---

## Deliverable 11: Comment Service Event Publishing

**What it is for:** Comment Service publishes events for comment lifecycle.

**How it will be developed:**
- Import EventPublisher in Comment Service
- Publish events after comment operations

**What things will be done:**
- Publish `comment.created` after comment creation
- Publish `comment.updated` after comment update
- Publish `comment.deleted` after comment deletion
- Unit tests verifying events published

**Status:** ✅ Complete

---

## Deliverable 12: Attachment Service Event Publishing

**What it is for:** Attachment Service publishes events for file uploads.

**How it will be developed:**
- Import EventPublisher in Attachment Service
- Publish event after attachment creation

**What things will be done:**
- Publish `attachment.uploaded` after attachment creation
- Unit tests verifying event published

**Status:** ✅ Complete

---

## Deliverable 13: Workspace & Auth Service Event Publishing

**What it is for:** Workspace and Auth Services publish membership and user events.

**How it will be developed:**
- Import EventPublisher in Workspace and Auth Services
- Publish relevant events

**What things will be done:**
- Workspace: Publish `workspace.member.added`, `workspace.member.removed`, `workspace.member.role_changed`
- Auth: Publish `user.registered` after email verification
- Unit tests verifying events published

**Status:** ✅ Complete

---

## Deliverable 14: Activity Service Event Consumers

**What it is for:** Activity Service subscribes to all events and creates immutable audit log entries.

**How it will be developed:**
- Import EventSubscriber in Activity Service
- Subscribe to all event channels
- Map each event type to Activity record with appropriate metadata

**What things will be done:**
- Subscribe to `task.*`, `comment.*`, `attachment.*`, `workspace.member.*`, `user.*`
- Create Activity record for each event with: action, entityType, entityId, userId, metadata
- Handle duplicate events gracefully (idempotency)
- Unit tests with mocked events

**Status:** ✅ Complete

---

## Deliverable 15: Notification Service Event Consumers

**What it is for:** Notification Service creates in-app notifications and sends emails via Mailpit based on events.

**How it will be developed:**
- Import EventSubscriber in Notification Service
- Subscribe to relevant events
- Create notifications for affected users (assignees, watchers, reporters, @mentions)
- Send emails via Mailpit SMTP

**What things will be done:**
- Subscribe to `task.created` → notify assignee, watchers, reporter
- Subscribe to `task.updated` → notify assignee, watchers (if significant change)
- Subscribe to `task.moved` → notify assignee, watchers
- Subscribe to `comment.created` → notify task assignee, watchers, @mentioned users
- Subscribe to `attachment.uploaded` → notify task assignee, watchers
- Subscribe to `workspace.member.added` → notify new member
- Subscribe to `user.registered` → send welcome email
- Send email via Mailpit for each notification
- Unit tests with mocked events and email capture

**Status:** ✅ Complete

---

## Deliverable 16: Webhook Service Event Consumers

**What it is for:** Webhook Service delivers events to registered webhook URLs with HMAC-SHA256 signing and retry logic.

**How it will be developed:**
- Import EventSubscriber in Webhook Service
- Subscribe to all webhook-relevant events
- Find matching webhooks for event's project
- Deliver with HMAC signature, retry on failure

**What things will be done:**
- Subscribe to `task.*`, `comment.*`, `attachment.*` events
- Query webhooks for event's projectId where `events` array includes event type
- Generate HMAC-SHA256 signature using webhook secret
- POST to webhook URL with payload + signature header
- Implement retry with exponential backoff (1min, 5min, 15min, 1hr, 6hr)
- Track delivery status in WebhookDelivery table
- Unit tests with mocked webhooks and HTTP responses

**Status:** ✅ Complete

---

## Deliverable 17: Search Service Event Consumers

**What it is for:** Search Service updates search index in real-time based on entity changes.

**How it will be developed:**
- Import EventSubscriber in Search Service
- Subscribe to entity change events
- Update SearchIndex records accordingly

**What things will be done:**
- Subscribe to `task.created` → create SearchIndex entry
- Subscribe to `task.updated` → update SearchIndex entry
- Subscribe to `task.deleted` → delete SearchIndex entry
- Subscribe to `comment.created` → update task's SearchIndex content
- Subscribe to `attachment.uploaded` → update task's SearchIndex content
- Unit tests with mocked events

**Status:** ✅ Complete

---

## Deliverable 18: WebSocket Server (Socket.io)

**What it is for:** Real-time WebSocket server for live updates to connected clients (task moves, comments, presence).

**How it will be developed:**
- Create Socket.io server (can be standalone service or embedded in Task Service)
- Implement JWT authentication on handshake
- Room-based architecture: board rooms, task rooms
- Event broadcasting from Redis Pub/Sub to Socket.io rooms
- Client reconnection handling with event replay

**What things will be done:**
- Set up Socket.io server on port 3006 (same as Task Service) or new port
- JWT verification middleware for WebSocket handshake
- Join/leave board rooms (`board:{boardId}`) and task rooms (`task:{taskId}`)
- Subscribe to Redis events and broadcast to appropriate rooms
- Broadcast `task:created`, `task:updated`, `task:moved`, `task:deleted` to board rooms
- Broadcast `comment:created`, `comment:updated`, `comment:deleted` to task rooms
- Presence: track online users per board, broadcast `user:online`, `user:offline`
- Typing indicators: `user:typing` in task rooms
- Reconnection: client sends last event ID, server replays missed events
- Unit/integration tests with Socket.io client

**Status:** ⏳ Pending

---

## Progress Summary

| # | Deliverable | Category | Status |
|---|-------------|----------|--------|
| 1 | HTTP Sync Client | HTTP Sync | ✅ Complete |
| 2 | Task → Board | HTTP Sync | ✅ Complete |
| 3 | Task → Project | HTTP Sync | ✅ Complete |
| 4 | Task → Auth | HTTP Sync | ✅ Complete |
| 5 | Board → Workspace | HTTP Sync | ✅ Complete |
| 6 | Comment → Task | HTTP Sync | ✅ Complete |
| 7 | Attachment → Task | HTTP Sync | ✅ Complete |
| 8 | Redis Pub/Sub Infrastructure | Redis Async | ✅ Complete |
| 9 | Event Types Definition | Redis Async | ✅ Complete |
| 10 | Task Service Event Publishing | Redis Async | ✅ Complete |
| 11 | Comment Service Event Publishing | Redis Async | ✅ Complete |
| 12 | Attachment Service Event Publishing | Redis Async | ✅ Complete |
| 13 | Workspace & Auth Event Publishing | Redis Async | ✅ Complete |
| 14 | Activity Service Consumers | Redis Async | ✅ Complete |
| 15 | Notification Service Consumers | Redis Async | ✅ Complete |
| 16 | Webhook Service Consumers | Redis Async | ✅ Complete |
| 17 | Search Service Consumers | Redis Async | ✅ Complete |
| 18 | WebSocket Server (Socket.io) | WebSockets | ✅ Complete |

**Completed:** 18 / 18  
**Phase 2: Cross-Service Integration & Events — COMPLETE**

---

## How to Use This File

- Mark each deliverable as ✅ Complete when finished
- Move `⏳ Pending` to `🔄 In Progress` when starting work
- Update this file after each deliverable is done
- Before starting any new deliverable, read the corresponding `skills/*.md` file
- After finishing each service's changes, run `npm run check` (typecheck + lint + test + audit) on affected services
- Run integration tests to verify cross-service communication works

**Next step:** Phase 2 complete. Ready for Phase 3 — Advanced Features & Polish (API Gateway, Rate Limiting, Caching, Admin Dashboard, etc.)
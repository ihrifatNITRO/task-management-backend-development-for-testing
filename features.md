# Task Management Backend - Feature List (Main Features)

> **Goal:** Build a local-only Task Management REST + WebSocket API (like Jira/Trello)  
> **Stack:** TypeScript + Express.js + PostgreSQL + Prisma + Socket.io + Mailpit + Docker  
> **Structure:** Layer-based (`src/controllers/`, `src/services/`, `src/routes/`, `src/middleware/`)

---

## Main Feature Areas

### 1. Authentication & Users
| Feature | Description |
|---------|-------------|
| User Registration | Sign up with email + password |
| User Login | Login with JWT access token (15 min) + refresh token (7 days, httpOnly cookie) |
| Token Refresh | Get new access token using refresh cookie |
| Logout | Revoke refresh token, clear cookie |
| Password Reset | Forgot password → reset link email → set new password |
| Email Verification | Verify email via token link (via Mailpit) |
| User Profile | Get/update profile, avatar upload, preferences, timezone |

### 2. Workspaces & Projects
| Feature | Description |
|---------|-------------|
| Workspace CRUD | Create, read, update, archive, delete workspaces |
| Workspace Members | Invite by email, accept invite, change role, remove member |
| Workspace Roles | Owner / Admin / Member / Viewer permissions |
| Project CRUD | Create, read, update, archive, delete projects |
| Project Keys | Auto-generated keys (PROJ, WEB, API) for task IDs |
| Project Members | Add/remove members with project-level roles |
| Authorization | Role-based access control on all endpoints |

### 3. Boards & Columns
| Feature | Description |
|---------|-------------|
| Board CRUD | Create board (Kanban default columns), list, update, delete |
| Column CRUD | Create, rename, reorder, delete columns |
| WIP Limits | Set max tasks per column |

### 4. Tasks (Core)
| Feature | Description |
|---------|-------------|
| Task CRUD | Create, read (by ID or key like PROJ-1), update, soft-delete, list |
| Task Fields | Title, description, priority, story points, due date, assignee, reporter |
| Task Keys | Auto-generated sequential keys per project |
| Task Movement | Move between columns, reorder within column |
| Optimistic Locking | Version check to prevent concurrent overwrite conflicts |
| Task Assignment | Assign/unassign tasks to project members |
| Subtasks | Checklist items under a task, toggle complete |
| Labels | Workspace-level color-coded labels, apply/remove from tasks |
| Task Relations | Blocks/blocked-by, relates-to, duplicate-of |
| Task Watchers | Subscribe to task updates |
| Task Filters | Filter by assignee, label, priority, due date, search text |
| Pagination | Cursor-based pagination for task lists |

### 5. Comments & Collaboration
| Feature | Description |
|---------|-------------|
| Comments | CRUD comments on tasks with @mentions |
| Notifications | In-app notifications + email via Mailpit |
| Attachments | File upload to local `./uploads/` folder, metadata, thumbnails |
| Activity Log | Immutable audit trail of all task changes |
| Task Watchers | Subscribe to receive notifications on task changes |

### 6. Search
| Feature | Description |
|---------|-------------|
| Full-Text Search | Search task titles, descriptions, comments |
| Advanced Filters | Combined filters (assignee + label + priority + date range) |
| Saved Filters | Save and reuse common filter combinations |

### 7. Real-Time (WebSockets)
| Feature | Description |
|---------|-------------|
| Socket.io Server | Real-time WebSocket server on same port as API |
| Live Task Updates | Broadcast task create/update/delete/move to board rooms |
| Live Comments | Broadcast comment changes instantly |
| Presence | Online/offline indicators, typing indicators |
| Reconnection Sync | Replay missed events after reconnecting |

### 8. Integrations
| Feature | Description |
|---------|-------------|
| Webhooks | Register webhook URLs with HMAC-SHA256 verification and retry |
| API Keys | Personal Access Tokens with scopes (read/write) |
| Bulk Operations | Multi-select move, assign, label, delete |

### 9. Reports
| Feature | Description |
|---------|-------------|
| Burndown | Scope vs completed data per day |
| Velocity | Points completed per sprint |
| Cumulative Flow | Work-in-progress per column over time |
| Time in Status | Time spent per task per column |
| Export | CSV/JSON export of tasks with applied filters |

---

## Development Phases

| Phase | Focus | Status |
|-------|-------|--------|
| **Phase 0** | Foundation: project setup, Docker, Prisma, Auth, health check | ✅ **COMPLETE** |
| **Phase 1** | Core Domain Services: Workspace, Project, Board, Task, Comment, Attachment, Activity, Notification, Webhook, Search, Report | ✅ **COMPLETE** |
| **Phase 2** | Cross-Service Integration: HTTP sync calls, Redis Pub/Sub events, WebSockets | ✅ **COMPLETE** |
| **Phase 3** | Quality & Production: load testing, security scan, DB optimization, docs, API Keys | 🔄 **IN PROGRESS** (OpenAPI docs complete for Task Service) |

---

## Local Development Commands

```bash
# Start all infrastructure
docker compose up -d          # PostgreSQL, Redis, Mailpit

# Start individual service (example: task service)
cd services/task-service
npm run dev

# Database per service
cd services/auth-service
npx prisma migrate dev        # migrates auth_db
npx prisma db seed            # seeds auth_db

cd services/task-service
npx prisma migrate dev        # migrates task_db
# ... repeat for each service

# Testing
cd services/<service-name>
npm test

# Access URLs
# Auth:           http://localhost:3001
# User:           http://localhost:3002
# Workspace:      http://localhost:3003
# Project:        http://localhost:3004
# Board:          http://localhost:3005
# Task:           http://localhost:3006
# Comment:        http://localhost:3007
# Attachment:     http://localhost:3008
# Activity:       http://localhost:3009
# Notification:   http://localhost:3010
# Webhook:        http://localhost:3011
# Search:         http://localhost:3012
# Report:         http://localhost:3013
# Mailpit:        http://localhost:8025
# Postgres:       localhost:5432
```

---

## Next Phase (Phase 2) — Cross-Service Integration & Events

### What it means in simple words:
The 11 services are built and working individually, but they don't talk to each other yet. This phase connects them so that when something happens in one service (like creating a task), other services automatically react (like sending a notification, logging activity, indexing for search, or triggering a webhook).

### Tasks:
1. **HTTP Sync Calls** - Services call each other directly when they need immediate data
   - Task Service → Board Service (get columns, validate board exists)
   - Task Service → Project Service (get project key for task ID)
   - Task Service → Auth Service (verify JWT tokens)
   - Board Service → Workspace Service (check member access)
   - Webhook Service → other services (verify webhook targets exist)

2. **Redis Pub/Sub Events** - Services publish events, others subscribe and react
   - `task.created` → Activity, Notification, Webhook, Search
   - `task.updated` → Activity, Notification, Webhook
   - `task.moved` → Activity, Notification, WebSocket
   - `comment.created` → Activity, Notification, Webhook
   - `attachment.uploaded` → Activity, Notification
   - `workspace.member.added` → Notification
   - `user.registered` → User, Notification

3. **WebSocket Server (Socket.io)** - Real-time updates to clients
   - JWT auth on WebSocket handshake
   - Rooms per board/task
   - Broadcast task create/update/delete/move
   - Broadcast comment changes
   - Presence indicators (online/offline)
   - Reconnection sync (replay missed events)

---

> **Status:** Phase 0 ✅ | Phase 1 ✅ | Phase 2 ⏳ | Phase 3 ⏳
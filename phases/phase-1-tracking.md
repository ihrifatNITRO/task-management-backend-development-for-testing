# Phase 1 Tracking — Core Domain Services (Week 3-8)

**Purpose:** Track all deliverables for Phase 1. Each deliverable has: what it is for, how it will be developed, what things will be done, and completion status.

**Current status:** Deliverables 1-11 complete (11/11)  
**All Phase 1 deliverables done**

---

## Deliverable 1: Workspace Service (Port 3003)

**What it is for:** Manages workspaces — the top-level containers for projects and users. Handles workspace CRUD, member management, and role-based access.

**How it will be developed:**
- Create Prisma schema for workspace_db (Workspace, WorkspaceMember models)
- Implement CRUD endpoints with Zod validation
- Add member invitation, role assignment, and removal
- Add authorization middleware for workspace-level permissions

**What things will be done:**
- `GET /api/v1/workspaces` — List user's workspaces
- `POST /api/v1/workspaces` — Create workspace
- `GET /api/v1/workspaces/:id` — Get workspace details
- `PATCH /api/v1/workspaces/:id` — Update workspace
- `DELETE /api/v1/workspaces/:id` — Delete workspace
- `GET /api/v1/workspaces/:id/members` — List members
- `POST /api/v1/workspaces/:id/members` — Invite member
- `PATCH /api/v1/workspaces/:id/members/:userId` — Update member role
- `DELETE /api/v1/workspaces/:id/members/:userId` — Remove member
- Unit tests for all service methods
- Health check verified

**Status:** ✅ Complete

---

## Deliverable 2: Project Service (Port 3004)

**What it is for:** Manages projects within workspaces. Handles project CRUD, project keys (e.g., PROJ, WEB), and project-level membership.

**How it will be developed:**
- Create Prisma schema for project_db (Project, ProjectMember models)
- Implement auto-generated project keys
- Add project member management with roles
- Add authorization for project-level access

**What things will be done:**
- `GET /api/v1/projects` — List projects (filter by workspace)
- `POST /api/v1/projects` — Create project with auto-generated key
- `GET /api/v1/projects/:id` — Get project details
- `PATCH /api/v1/projects/:id` — Update project
- `DELETE /api/v1/projects/:id` — Delete project
- `GET /api/v1/projects/:id/members` — List project members
- `POST /api/v1/projects/:id/members` — Add member
- `PATCH /api/v1/projects/:id/members/:userId` — Update member role
- `DELETE /api/v1/projects/:id/members/:userId` — Remove member
- Unit tests for all service methods
- Health check verified

**Status:** ✅ Complete

---

## Deliverable 3: Board Service (Port 3005)

**What it is for:** Manages Kanban boards within projects. Handles board CRUD, columns, and WIP limits.

**How it will be developed:**
- Create Prisma schema for board_db (Board, Column models)
- Implement column CRUD with ordering
- Add WIP limit enforcement per column
- Connect to Project Service for validation

**What things will be done:**
- `GET /api/v1/boards` — List boards (filter by project)
- `POST /api/v1/boards` — Create board with default columns
- `GET /api/v1/boards/:id` — Get board with columns
- `PATCH /api/v1/boards/:id` — Update board
- `DELETE /api/v1/boards/:id` — Delete board
- `GET /api/v1/boards/:id/columns` — List columns
- `POST /api/v1/boards/:id/columns` — Create column
- `PATCH /api/v1/boards/:id/columns/:columnId` — Update column (name, WIP limit, position)
- `DELETE /api/v1/boards/:id/columns/:columnId` — Delete column
- Unit tests for all service methods
- Health check verified

**Status:** ✅ Complete

---

## Deliverable 4: Task Service (Port 3006)

**What it is for:** Core task management — the heart of the system. Handles task CRUD, movement, assignment, subtasks, labels, relations, and watchers.

**How it will be developed:**
- Create Prisma schema for task_db (Task, Subtask, Label, TaskLabel, TaskRelation, TaskWatcher models)
- Implement task keys (PROJ-1, PROJ-2, etc.)
- Add optimistic locking for concurrent updates
- Implement task movement between columns
- Add subtasks, labels, relations, watchers

**What things will be done:**
- `GET /api/v1/tasks` — List tasks with filters
- `POST /api/v1/tasks` — Create task with auto-generated key
- `GET /api/v1/tasks/:taskId` — Get task with full details
- `PATCH /api/v1/tasks/:taskId` — Update task (with version check)
- `DELETE /api/v1/tasks/:taskId` — Delete task
- `GET /api/v1/tasks/:taskId/subtasks` — List subtasks
- `POST /api/v1/tasks/:taskId/subtasks` — Create subtask
- `PATCH /api/v1/tasks/:taskId/subtasks/:subtaskId` — Update subtask
- `DELETE /api/v1/tasks/:taskId/subtasks/:subtaskId` — Delete subtask
- `POST /api/v1/labels` — Create label
- `POST /api/v1/tasks/:taskId/labels` — Add label to task
- `DELETE /api/v1/tasks/:taskId/labels/:labelId` — Remove label
- `POST /api/v1/tasks/:taskId/relations` — Create task relation
- `POST /api/v1/tasks/:taskId/watchers` — Add watcher
- `DELETE /api/v1/tasks/:taskId/watchers/:userId` — Remove watcher
- Unit tests for all service methods (28 tests)
- Health check verified

**Status:** ✅ Complete

---

## Deliverable 5: Comment Service (Port 3007)

**What it is for:** Handles comments on tasks with threading (replies), @mentions, and edit history.

**How it will be developed:**
- Create Prisma schema for comment_db (Comment model with self-referential replies)
- Implement nested replies support
- Add @mention parsing
- Track isEdited flag for edit history

**What things will be done:**
- `GET /api/v1/comments` — List comments (filter by task)
- `POST /api/v1/comments` — Create comment (with optional parentId for replies)
- `GET /api/v1/comments/:commentId` — Get comment with replies
- `PATCH /api/v1/comments/:commentId` — Update comment (marks isEdited)
- `DELETE /api/v1/comments/:commentId` — Delete comment
- `POST /api/v1/comments/:commentId/replies` — Create reply
- `GET /api/v1/comments/:commentId/replies` — List replies
- Unit tests for all service methods (17 tests)
- Health check verified

**Status:** ✅ Complete

---

## Deliverable 6: Attachment Service (Port 3008)

**What it is for:** Manages file uploads and metadata. Stores files locally in `./uploads/`.

**How it will be developed:**
- Create Prisma schema for attachment_db (Attachment model)
- Implement file upload with metadata storage
- Store files in `./uploads/` with unique names
- Track mime type, size, original name

**What things will be done:**
- `GET /api/v1/attachments` — List attachments (filter by task, uploader)
- `POST /api/v1/attachments` — Create attachment record
- `GET /api/v1/attachments/:attachmentId` — Get attachment details
- `DELETE /api/v1/attachments/:attachmentId` — Delete attachment (uploader only)
- Unit tests for all service methods (7 tests)
- Health check verified

**Status:** ✅ Complete

---

## Deliverable 7: Activity Service (Port 3009)

**What it is for:** Immutable audit log of all system events. Records who did what, when, and to what entity.

**How it will be developed:**
- Create Prisma schema for activity_db (Activity model with JSON metadata)
- Implement activity creation from various event types
- Add filtering by entity type, entity ID, user, action
- Ensure immutability (no update/delete endpoints)

**What things will be done:**
- `GET /api/v1/activities` — List activities with filters
- `POST /api/v1/activities` — Create activity record
- `GET /api/v1/activities/:activityId` — Get activity details
- Unit tests for all service methods (6 tests)
- Health check verified

**Status:** ✅ Complete

---

## Deliverable 8: Notification Service (Port 3010)

**What it is for:** In-app notifications with email delivery via Mailpit. Supports mark-as-read and mark-all-read.

**How it will be developed:**
- Create Prisma schema for notification_db (Notification model with JSON data)
- Implement notification CRUD
- Add read/unread tracking with readAt timestamp
- Add mark-all-read bulk operation

**What things will be done:**
- `GET /api/v1/notifications` — List notifications (filter by read status, type)
- `POST /api/v1/notifications` — Create notification
- `GET /api/v1/notifications/:notificationId` — Get notification
- `PATCH /api/v1/notifications/:notificationId` — Update (mark read/unread)
- `POST /api/v1/notifications/mark-all-read` — Mark all as read
- Unit tests for all service methods (11 tests)
- Health check verified

**Status:** ✅ Complete

---

## Deliverable 9: Webhook Service (Port 3011)

**What it is for:** Webhook registration and delivery with HMAC-SHA256 signing, retry logic, and delivery tracking.

**How it will be developed:**
- Create Prisma schema for webhook_db (Webhook, WebhookDelivery models)
- Implement HMAC-SHA256 signature generation
- Add delivery retry with exponential backoff
- Track delivery status, response codes, errors

**What things will be done:**
- `GET /api/v1/webhooks` — List webhooks (filter by project, active status)
- `POST /api/v1/webhooks` — Register webhook
- `GET /api/v1/webhooks/:webhookId` — Get webhook with recent deliveries
- `PATCH /api/v1/webhooks/:webhookId` — Update webhook
- `DELETE /api/v1/webhooks/:webhookId` — Delete webhook
- `GET /api/v1/webhooks/:webhookId/deliveries` — List deliveries
- `POST /api/v1/webhooks/:webhookId/deliveries/:deliveryId/retry` — Retry failed delivery
- Unit tests for all service methods (14 tests)
- Health check verified

**Status:** ✅ Complete

---

## Deliverable 10: Search Service (Port 3012)

**What it is for:** Full-text search using PostgreSQL tsvector, with advanced filters and saved searches.

**How it will be developed:**
- Create Prisma schema for search_db (SearchIndex, SavedSearch models)
- Implement PostgreSQL full-text search with tsvector
- Add search index management (create/update/delete)
- Implement saved searches with filters

**What things will be done:**
- `GET /api/v1/search` — Full-text search with filters
- `POST /api/v1/search/index` — Create/update search index entry
- `PATCH /api/v1/search/index/:indexId` — Update index entry
- `DELETE /api/v1/search/index/:indexId` — Delete index entry
- `POST /api/v1/search/saved` — Create saved search
- `GET /api/v1/search/saved/:savedSearchId` — Get saved search
- `PATCH /api/v1/search/saved/:savedSearchId` — Update saved search
- `DELETE /api/v1/search/saved/:savedSearchId` — Delete saved search
- `GET /api/v1/search/saved` — List saved searches
- Unit tests for all service methods (19 tests)
- Health check verified

**Status:** ✅ Complete

---

## Deliverable 11: Report Service (Port 3013)

**What it is for:** Generates reports (burndown, velocity, cumulative flow) and exports data as CSV/JSON.

**How it will be developed:**
- Create Prisma schema for report_db (Report model with JSON data and filters)
- Implement report generation with aggregated data
- Add filtering by project, date range, type
- Support CSV/JSON export

**What things will be done:**
- `GET /api/v1/reports` — List reports (filter by project, generator, type)
- `POST /api/v1/reports` — Create/generate report
- `GET /api/v1/reports/:reportId` — Get report with data
- `DELETE /api/v1/reports/:reportId` — Delete report (generator only)
- Unit tests for all service methods (9 tests)
- Health check verified

**Status:** ✅ Complete

---

## Progress Summary

| # | Deliverable | Service | Port | Tests | Status |
|---|-------------|---------|------|-------|--------|
| 1 | Workspace Service | workspace-service | 3003 | 18/18 | ✅ Complete |
| 2 | Project Service | project-service | 3004 | 18/18 | ✅ Complete |
| 3 | Board Service | board-service | 3005 | 21/21 | ✅ Complete |
| 4 | Task Service | task-service | 3006 | 28/28 | ✅ Complete |
| 5 | Comment Service | comment-service | 3007 | 17/17 | ✅ Complete |
| 6 | Attachment Service | attachment-service | 3008 | 7/7 | ✅ Complete |
| 7 | Activity Service | activity-service | 3009 | 6/6 | ✅ Complete |
| 8 | Notification Service | notification-service | 3010 | 11/11 | ✅ Complete |
| 9 | Webhook Service | webhook-service | 3011 | 14/14 | ✅ Complete |
| 10 | Search Service | search-service | 3012 | 19/19 | ✅ Complete |
| 11 | Report Service | report-service | 3013 | 9/9 | ✅ Complete |

**Completed:** 11 / 11  
**Phase 1: Core Domain Services — DONE**

---

## How to Use This File

- Mark each deliverable as ✅ Complete when finished
- Move `⏳ Pending` to `🔄 In Progress` when starting work
- Update this file after each deliverable is done
- Before starting any new deliverable, read the corresponding `skills/*.md` file
- After finishing all 11, run `npm run check` (typecheck + lint + test + audit) on each service

**Next step:** Phase 1 complete. Ready for Phase 2 — Cross-Service Integration & Events (HTTP sync calls, Redis Pub/Sub, WebSockets)
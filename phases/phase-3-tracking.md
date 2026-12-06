# Phase 3 Tracking — Quality & Production Readiness

**Purpose:** Track all deliverables for Phase 3. Each deliverable has: what it is for, how it will be developed, what things will be done, and completion status.

**Current status:** Deliverable 6 complete (1/8)  
**Phase 3: Quality & Production Readiness — PENDING**

---

## Deliverable 1: Load Testing (k6)

**What it is for:** Validates that each service can handle expected traffic under load, identifies bottlenecks, and ensures performance meets SLA requirements.

**How it will be developed:**
- Install k6 load testing tool
- Create load test scripts for each service's critical endpoints
- Define test scenarios: baseline, stress, spike, soak
- Run tests against local Docker infrastructure
- Capture metrics: response time (p95, p99), throughput, error rate

**What things will be done:**
- Create `k6/` directory at project root
- Write k6 script for Auth Service (register, login, refresh, logout)
- Write k6 script for Task Service (create, read, update, move, list with filters)
- Write k6 script for Search Service (full-text search, filters)
- Write k6 script for Webhook Service (registration, delivery)
- Define thresholds: p95 < 500ms, error rate < 1%
- Run baseline test (50 VUs, 30s)
- Run stress test (ramp to 200 VUs, 2m)
- Run spike test (sudden 500 VUs)
- Run soak test (100 VUs, 10m)
- Document results and identify bottlenecks
- Add load test CI step

**Status:** ⏳ Pending

---

## Deliverable 2: Security Scanning

**What it is for:** Identifies vulnerabilities in dependencies, code, and configuration before production deployment.

**How it will be developed:**
- Run `npm audit` on all 13 services
- Configure OWASP dependency check
- Run SAST (Static Application Security Testing) with ESLint security plugins
- Check for hardcoded secrets in codebase
- Validate JWT implementation (algorithm confusion, key rotation)
- Check CORS, Helmet, rate-limiting configuration
- Validate file upload security (Attachment Service)
- Check SQL injection prevention (Prisma parameterized queries)

**What things will be done:**
- Run `npm audit --omit=dev --audit-level=high` on all services
- Fix critical/high vulnerabilities (update packages, apply patches)
- Add ESLint security plugin rules
- Run secret detection (gitleaks or truffleHog)
- Verify JWT uses RS256 (not HS256), keys rotated
- Verify rate limiting on auth endpoints
- Verify file type validation on uploads
- Verify no SQL injection vectors (Prisma safe by default)
- Document security findings and remediations
- Add security scan to CI pipeline

**Status:** ⏳ Pending

---

## Deliverable 3: Database Optimization

**What it is for:** Ensures queries are performant, indexes are optimal, and databases can scale with data growth.

**How it will be developed:**
- Analyze query plans for slow queries in each service
- Add missing indexes based on query patterns
- Configure connection pooling (PgBouncer or Prisma pool)
- Set up read replicas for read-heavy services (Search, Report)
- Implement query timeouts
- Add database monitoring (pg_stat_statements)
- Configure vacuum/autovacuum settings

**What things will be done:**
- Enable `pg_stat_statements` on PostgreSQL
- Run EXPLAIN ANALYZE on critical queries per service
- Add indexes for Task Service: (projectId, columnId), (assigneeId), (dueDate), (key)
- Add indexes for Comment Service: (taskId, parentId), (createdAt)
- Add indexes for Activity Service: (entityType, entityId), (userId, createdAt)
- Add indexes for Notification Service: (userId, readAt), (type, createdAt)
- Add indexes for Webhook Service: (projectId, active), (status, nextRetryAt)
- Add indexes for Search Service: (tsvector), (projectId, entityType)
- Add indexes for Report Service: (projectId, type, createdAt)
- Configure Prisma connection pool (pool_size=10)
- Set query timeout (5s)
- Document index strategy per service

**Status:** ⏳ Pending

---

## Deliverable 4: Backup & Restore Strategy

**What it is for:** Ensures data can be recovered in case of corruption, accidental deletion, or disaster.

**How it will be developed:**
- Create automated backup scripts for all 13 databases
- Implement point-in-time recovery (WAL archiving)
- Test restore procedures regularly
- Document RPO (Recovery Point Objective) and RTO (Recovery Time Objective)
- Set up backup retention policy

**What things will be done:**
- Create `scripts/backup.sh` using `pg_dump` for all 13 databases
- Schedule daily full backups (cron)
- Enable WAL archiving for point-in-time recovery
- Create `scripts/restore.sh` for single database restore
- Create `scripts/restore-point-in-time.sh` for PITR
- Test restore from backup monthly
- Document RPO: 24h (daily backups), RTO: < 2h
- Store backups off-site (local encrypted archive for now)
- Add backup verification step (checksum validation)
- Document restore runbook

**Status:** ⏳ Pending

---

## Deliverable 5: Zero-Downtime Migration Strategy

**What it is for:** Allows deploying database schema changes without service interruption.

**How it will be developed:**
- Implement expand/contract pattern for schema changes
- Use Prisma migrate with `--create-only` for review
- Add backward-compatible migrations (add columns nullable, then populate, then constrain)
- Implement feature flags for new columns
- Test migrations on staging data

**What things will be done:**
- Document migration guidelines for team
- Create migration checklist template
- Use `prisma migrate dev --create-only` for all schema changes
- Review generated SQL before applying
- For breaking changes: add column → backfill → add constraint → drop old
- Implement feature flag system (Redis-based)
- Test migration rollback procedures
- Add migration status tracking table
- Document zero-downtime deployment steps

**Status:** ⏳ Pending

---

## Deliverable 6: API Documentation (OpenAPI/Swagger)

**What it is for:** Provides interactive API documentation for developers and enables client SDK generation.

**How it will be developed:**
- Add Swagger/OpenAPI 3.0 spec to each service
- Use `zod-to-openapi` to generate specs from Zod validators
- Add Swagger UI endpoint (`/docs`) on each service
- Document all endpoints, request/response schemas, error codes
- Add authentication scheme (Bearer token)
- Generate TypeScript client SDK from specs

**What things will be done:**
- Install `@asteasolutions/zod-to-openapi`, `swagger-ui-express`
- Create `src/lib/openapi.ts` in each service
- Convert Zod validators to OpenAPI schemas
- Add JSDoc comments to controllers for operation descriptions
- Add `/docs` route with Swagger UI
- Document all 13 services: Auth, User, Workspace, Project, Board, Task, Comment, Attachment, Activity, Notification, Webhook, Search, Report
- Include authentication (Bearer), pagination, filtering, error responses
- Generate combined OpenAPI spec for all services
- Generate TypeScript client SDK (`npm run generate:client`)
- Add OpenAPI validation to CI

**Status:** ✅ Complete

---

## Deliverable 7: API Keys Service (Scoped Tokens)

**What it is for:** Allows programmatic access with scoped permissions (read/write), rotation, and expiry — separate from user JWT tokens.

**How it will be developed:**
- Create new API Key Service (or extend Auth Service)
- Prisma schema: ApiKey model (hashed key, scopes, expiresAt, lastUsedAt)
- Implement key generation with secure random prefix + secret
- Store only SHA-256 hash of secret
- Add scopes: `tasks:read`, `tasks:write`, `projects:read`, `webhooks:write`, etc.
- Implement key rotation (generate new, revoke old after grace period)
- Add middleware to validate API keys on requests
- Track usage for billing/analytics

**What things will be done:**
- Create Prisma schema for api_key table (in auth_db or new api_key_db)
- Implement `POST /api/v1/api-keys` — create API key with scopes
- Implement `GET /api/v1/api-keys` — list user's API keys (masked)
- Implement `GET /api/v1/api-keys/:keyId` — get key details
- Implement `PATCH /api/v1/api-keys/:keyId` — update scopes, rename, extend expiry
- Implement `POST /api/v1/api-keys/:keyId/rotate` — rotate key secret
- Implement `DELETE /api/v1/api-keys/:keyId` — revoke key
- Add API key authentication middleware
- Validate scopes on each endpoint
- Add rate limiting per API key
- Unit tests for all service methods
- Health check verified

**Status:** ⏳ Pending

---

## Deliverable 8: End-to-End Integration Tests

**What it is for:** Validates complete user workflows across multiple services, ensuring cross-service communication works correctly.

**How it will be developed:**
- Use Testcontainers to spin up PostgreSQL, Redis, Mailpit
- Start all 13 services in test environment
- Write e2e tests for critical user journeys
- Run in CI pipeline

**What things will be done:**
- Create `tests/e2e/` directory at project root
- Set up Testcontainers configuration (PostgreSQL 16, Redis 7, Mailpit)
- Write e2e test: User registration → email verification → login
- Write e2e test: Create workspace → invite member → create project → create board → create task
- Write e2e test: Task flow: create → move → assign → add comment → upload attachment → webhook fires
- Write e2e test: Notification flow: task assigned → notification created → email sent (Mailpit)
- Write e2e test: Search flow: create task → search finds it → update task → search reflects update
- Write e2e test: Webhook flow: register webhook → trigger event → verify delivery + HMAC
- Write e2e test: Report flow: create tasks → generate burndown → export CSV
- Write e2e test: WebSocket: connect → join board → create task → receive real-time update
- Configure Vitest to run e2e tests separately (`npm run test:e2e`)
- Add e2e tests to CI pipeline

**Status:** ⏳ Pending

---

## Progress Summary

| # | Deliverable | Category | Status |
|---|-------------|----------|--------|
| 1 | Load Testing (k6) | Performance | ⏳ Pending |
| 2 | Security Scanning | Security | ⏳ Pending |
| 3 | Database Optimization | Performance | ⏳ Pending |
| 4 | Backup & Restore Strategy | Reliability | ⏳ Pending |
| 5 | Zero-Downtime Migration Strategy | Reliability | ⏳ Pending |
| 6 | API Documentation (OpenAPI/Swagger) | Developer Experience | ✅ Complete |
| 7 | API Keys Service (Scoped Tokens) | Feature | ⏳ Pending |
| 8 | End-to-End Integration Tests | Quality | ⏳ Pending |

**Completed:** 1 / 8  
**Phase 3: Quality & Production Readiness — PENDING**

---

## How to Use This File

- Mark each deliverable as ✅ Complete when finished
- Move `⏳ Pending` to `🔄 In Progress` when starting work
- Update this file after each deliverable is done
- Before starting any new deliverable, read the corresponding `skills/*.md` file
- After finishing all 8, run `npm run check` (typecheck + lint + test + audit) on each affected service
- Run integration tests to verify cross-service communication works

**Next step:** Proceed to Deliverable 1 (Load Testing with k6) or Deliverable 7 (API Keys Service with scoped tokens).
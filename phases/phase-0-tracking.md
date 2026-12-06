# Phase 0 Tracking — Foundation (Week 1-2)

**Purpose:** Track all 14 deliverables for Phase 0. Each deliverable has: what it is for, how it will be developed, what things will be done, and completion status.

**Current status:** Deliverables 1-14 complete (14/14)  
**All Phase 0 deliverables done**

---

## Deliverable 1: Project Scaffold

**What it is for:** Sets up the basic folder structure and configuration files so the project has a home. Without this, there is nowhere to put code.

**How it will be developed:**
- Create `package.json` with project name, version, and dependencies
- Create `tsconfig.json` for TypeScript configuration
- Create `.env.example` as a template for environment variables
- Create folder structure (`src/`, `prisma/`, `tests/`, `uploads/`)

**What things will be done:**
- Initialize npm project
- Install TypeScript and Express
- Set up TypeScript strict mode
- Create `.env.example` with placeholder values

**Status:** ✅ Complete

---

## Deliverable 2: Docker Compose

**What it is for:** Starts all local infrastructure services (PostgreSQL, Redis, Mailpit) with one command. You don't need to install databases on your Windows machine manually.

**How it will be developed:**
- Create `docker-compose.yml` file
- Define PostgreSQL container with 13 databases
- Define Redis container for pub/sub and caching
- Define Mailpit container for email testing
- Set up ports and volumes

**What things will be done:**
- Write `docker-compose.yml`
- Configure PostgreSQL with 13 service databases
- Configure Redis on port 6379
- Configure Mailpit on port 8025
- Test: `docker compose up -d` starts all 3 containers

**Status:** ✅ Complete

---

## Deliverable 3: Prisma Schema

**What it is for:** Defines all database tables and their relationships. Think of it as a blueprint for your data. Each microservice gets its own schema.

**How it will be developed:**
- Create `prisma/schema.prisma` for each service
- Define models: User, RefreshToken, EmailToken, ApiKey, Workspace, Project, Board, Column, Task, Subtask, Label, TaskLabel, TaskRelation, TaskWatcher, Comment, Attachment, Activity, Notification, Webhook, WebhookDelivery
- Set up relations between models
- Add indexes for performance

**What things will be done:**
- Write Prisma schema for Auth service database
- Write Prisma schema for User service database
- Write Prisma schema for Workspace service database
- ... (13 services total)
- Run `npx prisma migrate dev` to create tables
- Run `npx prisma db seed` to add test data

**Status:** ✅ Complete

---

## Deliverable 4: Config Validation

**What it is for:** Makes sure all environment variables are present and valid before the server starts. If something is missing (like DATABASE_URL), the app fails fast with a clear error instead of crashing later.

**How it will be developed:**
- Create `src/config/index.ts` in each service
- Use Zod to define a schema for all environment variables
- Parse `process.env` on startup
- Exit with error message if validation fails

**What things will be done:**
- Create Zod schema for env vars (NODE_ENV, PORT, DATABASE_URL, JWT_SECRET, etc.)
- Write config loader that validates on startup
- Create `.env.example` with all required variables
- Test: missing env var causes clear error message

**Status:** ✅ Complete

---

## Deliverable 5: Express Server Setup

**What it is for:** Creates the web server that handles HTTP requests. This is the entry point for all API calls.

**How it will be developed:**
- Create `src/app.ts` — builds the Express app with middleware
- Create `src/server.ts` — starts listening on a port
- Add middleware: helmet (security), CORS, cookie-parser, rate-limit, body parser
- Add request ID middleware for tracing

**What things will be done:**
- Install Express and related packages
- Write `app.ts` with middleware stack
- Write `server.ts` with `app.listen()`
- Add health check route (`/healthz`)
- Test: server starts on port 3001

**Status:** ✅ Complete

---

## Deliverable 6: Auth Core

**What it is for:** Handles user authentication — proving who you are. Uses JWT tokens: short access token (15 min) + long refresh token (7 days in cookie).

**How it will be developed:**
- Generate RS256 key pairs for signing tokens
- Implement bcrypt password hashing
- Create token generation functions
- Create token verification functions
- Implement refresh token rotation (new refresh token each time)

**What things will be done:**
- Generate RSA keys for JWT signing
- Write password hash/compare functions with bcrypt
- Write access token generator (15 min expiry)
- Write refresh token generator (7 day expiry)
- Write token verification function

**Status:** ✅ Complete

---

## Deliverable 7: Auth Endpoints

**What it is for:** The actual API URLs that users call to register, login, logout, etc.

**How it will be developed:**
- Create route files for auth endpoints
- Create controller functions for each endpoint
- Connect routes to controllers
- Apply validation schemas to each endpoint

**What things will be done:**
- `POST /auth/register` — create new user account
- `POST /auth/login` — login, returns access token + sets refresh cookie
- `POST /auth/refresh` — get new access token using refresh cookie
- `POST /auth/logout` — revoke refresh token, clear cookie
- `GET /auth/me` — get current user profile from cookie
- Test each endpoint with curl or Postman

**Status:** ✅ Complete

---

## Deliverable 8: Email Verification

**What it is for:** Ensures the email address provided during registration is real. Sends a verification link that the user must click.

**How it will be developed:**
- Generate email verification token after registration
- Send email with verification link via Mailpit
- Create endpoint to verify the token when clicked
- Mark user as emailVerified in database

**What things will be done:**
- Create email verification token model
- Write function to send verification email via Mailpit SMTP
- Create `GET /auth/verify-email?token=xxx` endpoint
- Mark user emailVerified = true when token is valid
- Test: check Mailpit UI (localhost:8025) for the email

**Status:** ✅ Complete

---

## Deliverable 9: Password Reset

**What it is for:** Allows users to reset their password if they forget it. Sends a reset link via email.

**How it will be developed:**
- Generate password reset token when user requests reset
- Send reset link via email (Mailpit)
- Create endpoint to reset password with valid token
- Token expires after 1 hour

**What things will be done:**
- Create `POST /auth/forgot-password` — sends reset email
- Create `POST /auth/reset-password` — sets new password with token
- Validate reset token exists and is not expired
- Hash new password with bcrypt
- Test: check Mailpit UI for reset email

**Status:** ✅ Complete

---

## Deliverable 10: User Profile

**What it is for:** Lets users view and update their own profile information (name, avatar, timezone, preferences).

**How it will be developed:**
- Create user profile routes and controller
- Allow users to get their own profile (`GET /users/me`)
- Allow users to update their profile (`PATCH /users/me`)
- Handle avatar image upload to `./uploads/avatars/`

**What things will be done:**
- Create `GET /users/me` endpoint
- Create `PATCH /users/me` endpoint
- Set up multer for avatar file uploads
- Save avatar files to `./uploads/avatars/`
- Store avatar URL in user profile

**Status:** ✅ Complete

---

## Deliverable 11: Health Check

**What it is for:** A simple endpoint that tells you if the server is alive and working. Used by load balancers and monitoring tools.

**How it will be developed:**
- Create `GET /healthz` route
- Return JSON with status "ok" and timestamp
- No authentication required

**What things will be done:**
- Add health check route to Express app
- Return `{"status": "ok", "timestamp": "..."}`
- Test: `curl http://localhost:3001/healthz` returns 200

**Status:** ✅ Complete (implemented in Deliverable 5 on all 13 services)

---

## Deliverable 12: Logging

**What it is for:** Records what the server is doing in a structured format. Helps debug problems and track user actions. Uses JSON format with request IDs.

**How it will be developed:**
- Set up Pino logger in each service
- Create request ID middleware (adds unique ID to each request)
- Log important events: login, errors, data changes
- Redact secrets (passwords, tokens) from logs

**What things will be done:**
- Install and configure Pino logger
- Create `src/lib/logger.ts`
- Create request ID middleware
- Log login attempts, successes, and failures
- Redact `Authorization` header and `password` field from logs
- Test: logs appear in console in JSON format

**Status:** ✅ Complete (implemented in Deliverable 5 on all 13 services)

---

## Deliverable 13: Error Handling

**What it is for:** Catches errors consistently and returns clear error messages to clients. Never shows stack traces or database internals to users.

**How it will be developed:**
- Create custom error classes (NotFoundError, ValidationError, etc.)
- Create global error middleware that catches all errors
- Map Prisma database errors to HTTP status codes
- Return structured error JSON

**What things will be done:**
- Create `src/lib/errors.ts` with AppError subclasses
- Create `src/middleware/error-handler.ts`
- Map Prisma P2002 (duplicate) → 409 Conflict
- Map Prisma P2025 (not found) → 404 Not Found
- Strip stack traces in production
- Test: invalid request returns 422 with error details

**Status:** ✅ Complete (implemented in Deliverable 5 on all 13 services)

---

## Deliverable 14: Graceful Shutdown

**What it is for:** When the server stops (deploy, crash, restart), it finishes current requests, closes database connections, and exits cleanly. Prevents data loss.

**How it will be developed:**
- Handle SIGTERM and SIGINT signals
- Stop accepting new HTTP connections
- Wait for in-flight requests to finish
- Close Prisma database connection
- Close Redis connection
- Force exit after 10 seconds if shutdown takes too long

**What things will be done:**
- Separate `app.ts` (build app) from `server.ts` (listen + shutdown)
- Add signal handlers for SIGTERM and SIGINT
- Call `server.close()` to stop new connections
- Call `prisma.$disconnect()` to close DB
- Call `redis.quit()` to close Redis
- Add 10-second force exit timer
- Test: send SIGTERM, server closes gracefully

**Status:** ✅ Complete (implemented in Deliverable 5 on all 13 services)

---

## Progress Summary

| # | Deliverable | Status |
|---|-------------|--------|
| 1 | Project Scaffold | ✅ Complete |
| 2 | Docker Compose | ✅ Complete |
| 3 | Prisma Schema | ✅ Complete |
| 4 | Config Validation | ✅ Complete |
| 5 | Express Server Setup | ✅ Complete |
| 6 | Auth Core | ✅ Complete |
| 7 | Auth Endpoints | ✅ Complete |
| 8 | Email Verification | ✅ Complete |
| 9 | Password Reset | ✅ Complete |
| 10 | User Profile | ✅ Complete |
| 11 | Health Check | ✅ Complete |
| 12 | Logging | ✅ Complete |
| 13 | Error Handling | ✅ Complete |
| 14 | Graceful Shutdown | ✅ Complete |

**Completed:** 14 / 14  
**Phase 0: Foundation — DONE**

---

## How to Use This File

- Mark each deliverable as ✅ Complete when finished
- Move `⏳ Pending` to `🔄 In Progress` when starting work
- Update this file after each deliverable is done
- Before starting any new deliverable, read the corresponding `skills/*.md` file
- After finishing all 14, run `npm run check` (typecheck + lint + test + audit)

**Next step:** Phase 0 complete. Ready for Phase 1 — Core Domain Services (Workspace, Project, Board, Task, Comment, etc.)
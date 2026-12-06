# Backend Tooling

**Language:** TypeScript  
**Framework:** Express.js  
**Runtime:** Node.js  
**Database:** PostgreSQL  
**ORM:** Prisma  
**Authentication:** JWT (access token + refresh token) with httpOnly cookies  
**File storage:** Local filesystem (`./uploads/`)  
**Real-time:** WebSockets (Socket.io)  
**Email:** Mailpit (local SMTP capture at localhost:8025)  
**Local services:** Docker Compose (PostgreSQL, Redis, Mailpit)  
**Testing:** Vitest  
**Project structure:** Layer-based (`src/controllers/`, `src/services/`, `src/routes/`, `src/middleware/`, `src/lib/`, `src/config/`)

**Reasoning:** Beginner-friendly, large tutorial ecosystem, abundant StackOverflow answers, simple middleware model. PostgreSQL is reliable and industry-standard; Prisma provides type-safe queries, migrations, and Prisma Studio. JWT with httpOnly cookies provides modern, secure authentication with XSS protection.

**Status:** Decided
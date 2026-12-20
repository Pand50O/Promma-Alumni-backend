# Promma Alumni Backend — Developer Guide (`developer.md`)

Guide for setting up, developing, testing, and deploying the **Promma Alumni** Express.js + PostgreSQL backend.

---

## 0. Quick Start (สำหรับเพื่อนร่วมทีมหลัง `git clone`)

ไม่ต้องโหลดไฟล์อะไรแยกครับ — ไฟล์ `docker-compose.yml`, `.env.example`, `package.json`, และ `prisma/schema.prisma` อยู่ใน GitHub repo ครบแล้ว สิ่งที่ต้องมีบนเครื่องแค่ **Node.js (20/24 LTS)** และ **Docker Desktop** (เปิดแอปค้างไว้)

```bash
# 1. Clone repo (ถ้าทำงานบน branch develop ให้ git checkout develop)
git clone https://github.com/Pand50O/Promma-Alumni-backend.git
cd Promma-Alumni-backend

# 2. สร้างไฟล์ .env จากไฟล์ตัวอย่าง (เพราะ .env ไม่ถูก push ขึ้น GitHub)
cp .env.example .env

# 3. เปิด PostgreSQL ใน Docker (โหลด image postgres:16-alpine ให้อัตโนมัติ)
docker compose up -d

# 4. ลง dependencies + สร้าง Prisma Client + สร้างตาราง + สร้างบัญชี admin/alumni และรายชื่อคณะกรรมการเริ่มต้น (ใส่เฉพาะตอนตารางว่าง)
npm install
npm run db:generate
npm run db:push
npm run db:seed

# 5. สตาร์ท Express dev server
npm run dev
```

- **API Health Check**: `http://localhost:4000/api/health`
- **Interactive API Docs (Scalar)**: `http://localhost:4000/docs`
- **บัญชีทดสอบเริ่มต้น**: `admin` / `admin1234` (Admin) และ `alumni` / `promma1234` (User)

---

## 1. Tech Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Runtime | Node.js 20 LTS + TypeScript | Type-safe backend runtime |
| Framework | Express.js | HTTP server & modular routing |
| Validation | Zod | Request (`body`/`query`/`params`) & `.env` validation |
| Database | PostgreSQL 16 | Primary relational database |
| ORM | Prisma 7 + `@prisma/adapter-pg` + `pg` | Schema management, migrations, type-safe queries & transactions |
| API Docs | `zod-openapi` + `@scalar/express-api-reference` | Auto-generated OpenAPI 3.1.0 (`/openapi.json`) & Interactive Scalar UI (`/docs`) |
| Auth | `jsonwebtoken` + `cookie-parser` + `bcryptjs` | Stateless JWT in `HttpOnly` cookie (supports shared credentials) + RBAC |
| File Upload | `multer` | Image & PDF upload handling with strict 10 MB size & MIME limits |
| Security | `helmet`, `cors`, `express-rate-limit` | HTTP security headers, CORS for Next.js, abuse protection |
| Container | Docker + Docker Compose | Local PostgreSQL + VPS production deployment |

---

## 2. Prerequisites

- **Node.js** `>= 20.x` (`node -v`)
- **npm** `>= 10.x` (or `pnpm`)
- **Docker** & **Docker Compose** (`docker compose version`)

---

## 3. Initial Project Setup & Installation Commands

Run these commands inside the `backend/` directory:

### 3.1 Initialize Node.js Project
```bash
npm init -y
```

### 3.2 Install Runtime Dependencies
```bash
npm install express zod @prisma/client @prisma/adapter-pg pg bcryptjs jsonwebtoken cookie-parser multer cors helmet morgan dotenv express-rate-limit zod-openapi @scalar/express-api-reference
```

### 3.3 Install Development & TypeScript Dependencies
```bash
npm install -D typescript tsx prisma @types/node @types/express @types/pg @types/bcryptjs @types/jsonwebtoken @types/cookie-parser @types/multer @types/cors @types/morgan
```

### 3.4 Initialize TypeScript & Prisma
```bash
npx tsc --init
npx prisma init --datasource-provider postgresql
```

### 3.5 Recommended `package.json` Scripts
```json
{
  "scripts": {
    "test": "tsx --test tests/api.test.ts",
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/src/index.js",
    "typecheck": "tsc --noEmit",
    "db:generate": "prisma generate",
    "db:migrate": "prisma migrate dev",
    "db:deploy": "prisma migrate deploy",
    "db:push": "prisma db push",
    "db:seed": "tsx prisma/seed.ts",
    "db:studio": "prisma studio"
  }
}
```

### 3.6 Running API Tests & Viewing Interactive Docs
- **Interactive API Docs (Scalar)**: `http://localhost:4000/docs`
- **OpenAPI 3.1.0 JSON Spec**: `http://localhost:4000/openapi.json`
- **Run E2E API Tests** (requires local Docker PostgreSQL running + `npm run db:seed`):
  ```bash
  npm test
  ```

---

## 4. Environment Variables (`.env.example`)

Create `.env` from `.env.example` (never commit `.env` to git):

```env
NODE_ENV=development
PORT=4000

# PostgreSQL (matches docker-compose.yml)
POSTGRES_USER=promma
POSTGRES_PASSWORD=promma_password
POSTGRES_DB=promma_alumni
DATABASE_URL="postgresql://promma:promma_password@localhost:5432/promma_alumni?schema=public"

# JWT Auth
JWT_SECRET="replace-with-a-long-random-secret-at-least-32-chars"
JWT_EXPIRES_IN="7d"

# CORS (Next.js frontend URL)
CORS_ORIGIN="http://localhost:3000"

# File Upload
UPLOAD_DIR="uploads"
MAX_FILE_SIZE_MB=10
```

Validate all environment variables at startup using Zod in `src/config/env.ts` so the server fails fast if a required variable is missing.

---

## 5. Docker Setup (Local Dev & VPS Production)

### Local PostgreSQL with Docker Compose
Start PostgreSQL locally:
```bash
docker compose up -d db
```

Run migrations & seed initial data (admin/alumni accounts and committee members; static pages are not seeded):
```bash
npm run db:migrate
npm run db:seed
```

> **Database created earlier with `db:push`?** It already has the poll tables, so mark that migration as applied once, then apply the rest. Back up the database first.
> ```bash
> npx prisma migrate resolve --applied 20261220070000_add_polls
> npm run db:deploy
> ```
> If `migrate status` shows earlier migrations as not applied either, resolve those the same way (only for tables that already exist). Do not accept a database reset unless you want to lose the data.

Start the Express dev server with hot-reload:
```bash
npm run dev
```

### Full Stack Container (Backend + PostgreSQL)
```bash
docker compose up -d --build
```

> **Persistent Uploads Volume**: Always mount `./uploads:/app/uploads` in `docker-compose.yml` so uploaded images survive container rebuilds and redeployments on the VPS.

---

## 6. Architecture & Coding Conventions

### Modular Layered Structure
Every feature lives in `src/modules/<feature>/`:

```text
src/modules/news/
├── news.schema.ts      # Zod validation schemas (body, query, params)
├── news.service.ts     # Business logic + Prisma database access
├── news.controller.ts  # Parses validated req, calls service, sends standard response
└── news.routes.ts      # Attaches auth, RBAC, validate middlewares to routes
```

### Zod Validation Pattern
Define a single schema per endpoint covering `body`, `query`, and `params`:

```ts
import { z } from 'zod';

export const createNewsSchema = z.object({
  body: z.object({
    title: z.string().min(1).max(200),
    summary: z.string().max(500).optional(),
    content: z.string().min(1),
    coverImageUrl: z.string().url().or(z.string().startsWith('/uploads/')).optional(),
    tagIds: z.array(z.number().int().positive()).default([]),
    status: z.enum(['DRAFT', 'PUBLISHED', 'SCHEDULED']).default('DRAFT'),
  }),
});
```

Attach it in routes before the controller:
```ts
router.post(
  '/',
  authenticate,
  requireRole('ADMIN'),
  validate(createNewsSchema),
  newsController.create
);
```

### Error Handling
- Throw a custom `AppError(statusCode, code, message)` from services for expected domain errors (`NOT_FOUND`, `FORBIDDEN`, `CONFLICT`).
- Let `error.middleware.ts` catch `ZodError`, `MulterError` (e.g., `LIMIT_FILE_SIZE` -> `413 FILE_TOO_LARGE`), Prisma errors (`P2002` -> `409 CONFLICT`, `P2025` -> `404 NOT_FOUND`), and unexpected `500` errors.

---

## 7. Key Implementation Details

### 7.1 Authentication & Shared Credentials (`[F-01]`)
- Users log in with `username` + `password`.
- Hash passwords with `bcryptjs` (salt rounds: `10`–`12`).
- Issue a stateless JWT stored in an **`HttpOnly` cookie** (`access_token`) so multiple people can safely use a shared account simultaneously without kicking each other out, while protecting the token from XSS:
  ```ts
  res.cookie('access_token', token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
  ```
- Register `cookieParser()` in `src/app.ts` and configure `cors({ origin: env.CORS_ORIGIN, credentials: true })` (never use `*` when `credentials: true`).

### 7.2 Real-Time & Concurrency Control (`[F-06]` Polls)
- Always validate the poll time window (`status === 'PUBLISHED'` and `startsAt <= new Date() <= endsAt`) using the **database/server clock**, never trust client timestamps.
- Wrap vote creation in `prisma.$transaction(...)` to avoid race conditions.
- Enforce a database-level composite unique constraint on `(poll_id, phone)` (`@@unique([pollId, phone])`) so each phone number can vote once per poll without requiring login.
- Return updated vote counts & percentages in the `POST /api/polls/:id/vote` response so the Next.js UI updates immediately (and restrict raw voter PII to `GET /api/polls/:id/votes` for Admins only).

### 7.3 File Uploads: Images & PDFs (Max 10 MB)
- Configure `multer` with:
  - `limits: { fileSize: 10 * 1024 * 1024 }` (10 MB)
  - `fileFilter`:
    - Image-only middleware (`/api/uploads/image`): `image/jpeg`, `image/png`, `image/webp`
    - Attachment middleware (`/api/uploads/file`): `image/jpeg`, `image/png`, `image/webp`, `application/pdf`
  - Randomized filenames on disk (`crypto.randomUUID()` + safe extension) to prevent path traversal and collisions, while returning and storing the original `fileName` in `news_attachments` / `activity_attachments` for user-friendly PDF downloads.
- Serve static files via `app.use('/uploads', express.static(uploadDir))` (or via Nginx in production), with `helmet` keeping `X-Content-Type-Options: nosniff` enabled.

---

## 8. VPS Deployment Checklist

1. **Reverse Proxy**: Put **Nginx** or **Caddy** in front of the Dockerized Express container for HTTPS (Let's Encrypt) and set `client_max_body_size 12M;` so 10 MB image uploads are not blocked by Nginx's default 1 MB limit.
2. **Environment**: Set `NODE_ENV=production`, a strong `JWT_SECRET`, and the production `CORS_ORIGIN` (your Next.js domain).
3. **Database Migrations**: Run `docker compose exec api npx prisma migrate deploy` on each release.
4. **Backups**: Schedule daily `pg_dump` backups of PostgreSQL and sync the `uploads/` volume.
5. **Health Check**: Expose `GET /api/health` (verifying DB connectivity) for Docker healthchecks and VPS uptime monitoring.

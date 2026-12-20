# Promma Alumni Backend — AI Agent Context (`llm.md`)

> Read this file first before modifying or adding code in this repository.
> For full endpoint payloads see [api.md](./api.md). For setup & conventions see [developer.md](./developer.md).

---

## 1. Project Overview

- **Project**: Promma Alumni Website Backend (ชมรมศิษย์เก่าโรงเรียนพรหมานุสรณ์จังหวัดเพชรบุรี)
- **SRS Version**: v1.4 (14 Dec 2569)
- **Architecture**: Monolithic REST API (layered modular architecture)
- **Runtime & Stack**:
  - **Node.js (v20+)** + **TypeScript**
  - **Express.js** (HTTP server & routing)
  - **Zod** (request `body` / `query` / `params` validation + env validation)
  - **PostgreSQL 16** + **Prisma ORM** (schema, migrations, transactional queries)
  - **Docker & Docker Compose** (local dev DB + production VPS container)
  - **Multer** (local disk or S3-compatible image & PDF uploads, max **10 MB**, auto-saved to `media_assets`)
  - **OpenAPI 3.1.0 (`zod-openapi`)** + **Scalar (`@scalar/express-api-reference`)** (`/openapi.json` & `/docs`)
  - **JWT (`jsonwebtoken`)** + **`cookie-parser`** + **`bcryptjs`** (HttpOnly cookie authentication & RBAC)

---

## 2. Core Domain Rules & Edge Cases (DO NOT VIOLATE)

1. **Admin-Provisioned & Shared Credentials (`[F-01]`)**:
   - **No public self-registration** (`POST /api/auth/register` is disabled). Accounts are created only by Admins via `POST /api/admin/users` (or `prisma/seed.ts` / database).
   - Users authenticate with `username` + `password` (email is optional).
   - Pre-created accounts may be shared across multiple concurrent users.
   - **Never** invalidate existing sessions/tokens on login; issue stateless JWTs stored in an **`HttpOnly` cookie** (`access_token`).
   - Read tokens from `req.cookies.access_token` via `cookie-parser`; require `cors({ origin: env.CORS_ORIGIN, credentials: true })`.
2. **Role-Based Access Control (RBAC)**:
   - Roles: `USER`, `ADMIN`.
   - Public (unauthenticated) read access is allowed for public pages (`home`, `navbar`, `banners`, `popups`, `featured-news`, `news`, `activities`, `calendar`, `polls`, `pages/about`, `pages/members`, `pages/contacts`, `committee-members`).
   - Public (unauthenticated) write access is allowed **only** for `POST /api/auth/login` and `POST /api/polls/:id/vote` (verified via alumni identity fields + unique phone per poll).
   - `ADMIN` is required for all content/user mutations, unpublished items, Media Library (`/api/media`), poll voter lists (`GET /api/polls/:id/votes`), and `/api/admin/*`.
3. **Poll Voting Concurrency, Identity & Time Window (`[F-06]`)**:
   - Voters do **not** need to log in; they submit `optionId`, `firstName` (ชื่อ), `lastName` (นามสกุล), `generation` (รุ่น), and Thai `phone` (เบอร์โทรศัพท์, normalized & validated against `/^0\d{8,9}$/`).
   - Votes are accepted **only** when `status === 'PUBLISHED'` AND `startsAt <= NOW() <= endsAt` (validated using server clock).
   - Always execute vote insertion inside a database transaction (`prisma.$transaction`).
   - Enforces **1 vote per phone number per poll** via `@@unique([pollId, phone])` (`409 ALREADY_VOTED`).
   - Voter records (`firstName`, `lastName`, `generation`, `phone`) are never exposed publicly; only Admins may view them via `GET /api/polls/:id/votes`.
4. **Primary Key Strategy**:
   - All PostgreSQL tables use auto-incrementing integer primary keys (`Int @id @default(autoincrement())`). Public-facing detail URLs (`news`, `polls`) use human-readable unique `slug`s.
5. **Calendar Unification (`[F-05]`)**:
   - `GET /api/calendar?start=...&end=...` merges **Activities** and **Polls** overlapping `[start, end]`, returning `startDate`, `endDate`, `color` (from primary tag or default), and `type` (`ACTIVITY` | `POLL`) to support multi-day bars.
6. **File Uploads (`[F-03]`, `[F-04]`, `[F-06]`, `[F-07]`, `[F-08]`)**:
   - Strict **10 MB** limit (`10 * 1024 * 1024` bytes) per file.
   - Allowed MIME types:
     - Image-only endpoints (`/api/uploads/image`, for covers/banners/polls): `image/jpeg`, `image/png`, `image/webp`.
     - Attachment endpoint (`/api/uploads/file`, for news & activity attachments): `image/jpeg`, `image/png`, `image/webp`, `application/pdf`.
   - Store randomized UUID filenames on disk and preserve the original filename (`file_name`) in `news_attachments` / `activity_attachments` for downloads.
   - Return standardized URL path (`/uploads/<filename>`).
7. **Validation & Error Contract**:
   - Every route MUST validate inputs using Zod middleware (`validate(schema)`).
   - Never leak stack traces or raw Prisma errors in production; map Prisma errors (`P2002`, `P2025`, etc.) in the global error handler.

---

## 3. Target Directory Structure

```text
backend/
├── docs/
│   ├── llm.md                  # AI agent context (this file)
│   ├── api.md                  # Human-readable REST API specification
│   └── developer.md            # Developer setup, architecture & deployment guide
├── prisma/
│   ├── schema.prisma           # PostgreSQL data model
│   ├── migrations/             # Prisma migrations
│   └── seed.ts                 # Default admin, sample tags, static pages
├── src/
│   ├── index.ts                # Entry point (starts HTTP server)
│   ├── app.ts                  # Express app wiring (middlewares, routes, errors)
│   ├── config/
│   │   ├── env.ts              # Zod-validated environment variables
│   │   ├── openapi.ts          # OpenAPI 3.1.0 spec (/openapi.json) & Scalar (/docs)
│   │   └── prisma.ts           # Singleton PrismaClient (@prisma/adapter-pg)
│   ├── middlewares/
│   │   ├── auth.middleware.ts  # authenticate, optionalAuth, requireRole('ADMIN')
│   │   ├── validate.middleware.ts # Zod validation wrapper (body/query/params)
│   │   ├── upload.middleware.ts   # Multer config (10 MB, image & PDF MIME filter)
│   │   └── error.middleware.ts    # AppError + global error handler
│   ├── modules/
│   │   ├── health/             # Health check (implemented)
│   │   ├── auth/               # [F-01] login, logout, me (implemented)
│   │   ├── banners/            # [F-02] homepage banners from Media Library (implemented)
│   │   ├── popups/             # [F-02] homepage welcome popup slides from Media Library (implemented)
│   │   ├── featured-news/      # [F-02] homepage primary & secondary featured news (implemented)
│   │   ├── news/               # [F-03] news CRUD, search, tag filter, attachments (implemented)
│   │   ├── polls/              # [F-06] polls CRUD, public voting (1/phone), voter list (implemented)
│   │   ├── tags/               # [F-03/04/05] shared tags with color (implemented)
│   │   ├── media/              # Media Library management (implemented)
│   │   ├── uploads/            # Image & PDF upload endpoints <= 10 MB (implemented)
│   │   ├── committee-members/  # [F-08] committee list (implemented)
│   │   ├── admin/              # [F-09] user management (implemented); dashboard (planned)
│   │   ├── home/               # [F-02/10] summary feed & navbar feed (planned)
│   │   ├── activities/         # [F-04] activities CRUD (planned)
│   │   ├── calendar/           # [F-05] unified calendar feed (planned)
│   │   ├── presets/            # [F-03/04] content preset templates (planned)
│   │   └── pages/              # [F-07] static pages `about`, `contacts` (implemented); members (planned)
│   └── utils/
│       ├── response.ts         # Standardized { success, data, meta, error } helpers
│       └── slug.ts             # Slug generator
├── tests/
│   └── api.test.ts             # E2E API test suite (npm test)
├── uploads/                    # Local uploaded images & PDFs
├── docker-compose.yml          # Local PostgreSQL 16 container (Dockerfile planned for VPS)
├── prisma7.config.ts           # Prisma 7 datasource & schema config
├── .env.example
├── package.json
└── tsconfig.json
```

Each module under `src/modules/<name>/` follows a consistent 4-file pattern:
- `<name>.schema.ts` — Zod schemas & inferred TypeScript types
- `<name>.service.ts` — Business logic & Prisma queries
- `<name>.controller.ts` — Express request/response handlers
- `<name>.routes.ts` — Express `Router` binding middlewares + controllers

---

## 4. Database Schema Summary (PostgreSQL / Prisma)

| Table | Key Columns | Purpose / Feature |
| --- | --- | --- |
| `users` | `id`, `username` (unique), `password_hash`, `display_name`, `role` (`USER`\|`ADMIN`), `is_active`, `created_at` | `[F-01]`, `[F-09]` |
| `tags` | `id`, `name`, `slug` (unique), `color` (hex), `scope` (`NEWS`\|`ACTIVITY`\|`BOTH`) | `[F-03]`, `[F-04]`, `[F-05]` |
| `content_presets` | `id`, `name`, `type` (`NEWS`\|`ACTIVITY`), `template_body`, `created_at` | `[F-03]`, `[F-04]` |
| `news` | `id`, `title`, `slug` (unique), `summary`, `body`, `cover_image_url`, `status` (`DRAFT`\|`PUBLISHED`\|`SCHEDULED`), `published_at`, `author_id` | `[F-03]`, `[F-02]`, `[F-10]` |
| `media_assets` | `id`, `title` (e.g. `คืนสู่เหย้า#1`), `file_type` (`IMAGE`\|`PDF`), `file_url`, `original_file_name`, `mime_type`, `file_size`, `news_id`, `sequence_no`, `uploaded_by_id` | Media Library & Uploads |
| `news_attachments` | `id`, `news_id`, `file_type` (`IMAGE`\|`PDF`), `file_url`, `file_name`, `mime_type`, `file_size`, `display_order` | `[F-03]` Multi-image & PDF |
| `news_tags` | `news_id`, `tag_id` (composite PK) | `[F-03]` |
| `banners` | `id`, `title`, `subtitle`, `media_id` (FK -> `media_assets`), `link_url`, `news_id` (nullable FK), `display_order` (`1, 2, ...`), `is_active` | `[F-02]` |
| `popups` | `id`, `title`, `description`, `media_id` (FK -> `media_assets`), `link_url`, `display_order` (`1, 2, ...`), `is_active` | `[F-02]` |
| `featured_news` | `id`, `news_id` (unique FK -> `news`), `display_order` (`1` = PRIMARY, `2+` = SECONDARY `#1, #2, ...`) | `[F-02]` |
| `activities` *(planned)* | `id`, `title`, `slug` (unique), `summary`, `content`, `cover_image_url`, `location`, `start_date`, `end_date`, `is_published`, `author_id` | `[F-04]`, `[F-05]`, `[F-10]` |
| `activity_attachments` *(planned)* | `id`, `activity_id`, `file_type` (`IMAGE`\|`PDF`), `file_url`, `file_name`, `mime_type`, `file_size`, `display_order` | `[F-04]` Multi-image & PDF |
| `activity_tags` *(planned)* | `activity_id`, `tag_id` (composite PK) | `[F-04]`, `[F-05]` |
| `polls` | `id`, `title`, `slug` (unique), `description`, `starts_at`, `ends_at`, `status` (`DRAFT`\|`PUBLISHED`\|`CLOSED`), `show_results_public`, `news_id` (nullable FK), `author_id` | `[F-05]`, `[F-06]` |
| `poll_options` | `id`, `poll_id`, `label`, `description`, `image_url`, `display_order` | `[F-06]` |
| `poll_votes` | `id`, `poll_id`, `option_id`, `first_name`, `last_name`, `generation`, `phone`, `created_at` (`UNIQUE(poll_id, phone)`) | `[F-06]` |
| `site_pages` | `slug` (PK: `about`\|`contacts`; `members` planned), `title`, `banner_image_url`, `content`, `metadata` (JSONB, `about`: `events[]`; `contacts`: `name`, `address`, `phone`, `email`, `hours`, `fax`, `channels[]`, `mapEmbedUrl`), `updated_at` | `[F-07]`, `[F-08]` |
| `committee_members` | `id`, `name`, `position`, `generation`, `image_url`, `bio`, `display_order`, `is_active` | `[F-08]` Member Page |

---

## 5. Feature-to-Endpoint Map

| Feature | Base Path | Key Endpoints |
| --- | --- | --- |
| `[F-01]` Auth | `/api/auth` | `POST /login`, `POST /logout`, `GET /me` (no public register; Admin adds users via `/api/admin/users`) |
| `[F-02]` Banners | `/api/banners` | `GET /`, `POST /`, `PATCH /reorder`, `PATCH /:id`, `DELETE /:id` (picks `mediaId` from Media Library) |
| `[F-02]` Popups | `/api/popups` | `GET /`, `GET /available-media`, `POST /`, `PATCH /reorder`, `PATCH /:id`, `DELETE /:id` (picks `mediaId` from Media Library) |
| `[F-02]` Featured News | `/api/featured-news` | `GET /`, `GET /available` (excludes already featured), `POST /`, `PATCH /reorder`, `DELETE /:id` |
| `[F-03]` News | `/api/news` | `GET /` (`?excludeFeatured=true`), `GET /:idOrSlug`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| Media Library | `/api/media` | `GET /`, `PATCH /:id`, `DELETE /:id` (Admin only) |
| `[F-04]` Activities *(planned)* | `/api/activities` | `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| `[F-05]` Calendar *(planned)* | `/api/calendar` | `GET /?start=&end=` |
| `[F-06]` Polls | `/api/polls` | `GET /`, `GET /:idOrSlug`, `POST /`, `PATCH /:id`, `DELETE /:id`, `POST /:id/vote` (Public), `GET /:id/votes` (Admin) |
| `[F-03/04]` Tags & Presets | `/api/tags`, `/api/presets` | CRUD `/api/tags`, CRUD `/api/presets` |
| `[F-07/08]` Static Pages | `/api/pages`, `/api/committee-members` | `GET/PATCH /api/pages/about` and `/api/pages/contacts` (`members` planned), CRUD `/api/committee-members` |
| `[F-09]` Admin Dashboard | `/api/admin` | `GET /dashboard`, CRUD `/users` |
| `[F-10]` Navbar | `/api/navbar` | `GET /api/navbar` |
| Uploads | `/api/uploads` | `POST /image` (images <= 10 MB), `POST /file` (images & PDF <= 10 MB) |

---

## 6. Response Envelope Convention

Always return JSON matching this structure:

```json
// Success
{
  "success": true,
  "data": { ... },
  "meta": { "page": 1, "limit": 12, "total": 42, "totalPages": 4 }
}

// Error
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request payload",
    "details": [{ "path": "title", "message": "Required" }]
  }
}
```

---

## 7. Agent Working Checklist

When implementing or modifying a feature:
1. Check `docs/api.md` for exact request/response shapes and status codes.
2. Update `prisma/schema.prisma` if data model changes, then run `npx prisma migrate dev`.
3. Define Zod schemas first in `<module>.schema.ts`.
4. Enforce `authenticate` and `requireRole('ADMIN')` on protected routes.
5. Keep controllers thin — put all Prisma queries and business rules in `<module>.service.ts`.
6. Update `docs/api.md` and `docs/llm.md` whenever endpoints or schema change.

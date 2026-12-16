# Promma Alumni Backend — API Specification (`api.md`)

REST API documentation for the **Promma Alumni Website** (ชมรมศิษย์เก่าโรงเรียนพรหมานุสรณ์จังหวัดเพชรบุรี), based on SRS Version 1.4.

- **Base URL (Local)**: `http://localhost:4000/api`
- **Content-Type**: `application/json` (except file uploads: `multipart/form-data`)
- **Date Format**: ISO 8601 UTC strings (e.g., `2026-12-20T09:00:00.000Z`)

---

## 1. Conventions

### Authentication & Roles
Authentication uses a **JWT stored in an `HttpOnly` cookie** (`access_token`), set automatically by `/api/auth/login` and `/api/auth/register`.

Frontend (Next.js) requests to protected endpoints must include credentials:
```ts
fetch('http://localhost:4000/api/auth/me', { credentials: 'include' });
```

| Access Level | Description |
| --- | --- |
| `Public` | No token required. |
| `USER` | Any logged-in user (`USER` or `ADMIN`). |
| `ADMIN` | Logged-in user with `role = "ADMIN"`. |

> **Shared Accounts (`[F-01]`)**: Multiple devices/users may log in simultaneously with the same `username` and `password`. Logging in does not revoke existing tokens.

### Standard Response Format

**Success**
```json
{
  "success": true,
  "data": {},
  "meta": {
    "page": 1,
    "limit": 12,
    "total": 35,
    "totalPages": 3
  }
}
```
*(The `meta` field is included only on paginated list responses.)*

**Error**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input",
    "details": [
      { "path": "title", "message": "Title is required" }
    ]
  }
}
```

### Common HTTP Status & Error Codes
| Status | Code | Meaning |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | Zod schema validation failed |
| `401` | `UNAUTHORIZED` | Missing, invalid, or expired token |
| `403` | `FORBIDDEN` | Insufficient role (`ADMIN` required) or poll closed |
| `404` | `NOT_FOUND` | Resource does not exist |
| `409` | `CONFLICT` | Duplicate username/slug or user already voted |
| `413` | `FILE_TOO_LARGE` | Uploaded image exceeds 10 MB |
| `500` | `INTERNAL_ERROR` | Unexpected server error |

### Common List Query Parameters
Most list endpoints (`news`, `activities`, `polls`, `admin/users`) support:
- `q` — Case-insensitive search query (title, summary, username, etc.)
- `page` — Page number (default `1`)
- `limit` — Items per page (default `12`, max `100`)
- `sortBy` — Field name to sort by
- `order` — `asc` or `desc` (default `desc`)
- `includeUnpublished` — `true` (Admin only, used by Admin Dashboard tables)

---

## 2. `[F-01]` Authentication (`/api/auth`)

### `POST /api/auth/register` — `Public`
Register a new `USER` account.

**Request Body**
```json
{
  "username": "alumni_65",
  "password": "securePassword123",
  "displayName": "Somchai Promma"
}
```
- `username`: string, 3–50 chars, alphanumeric + `_` / `-`
- `password`: string, min 6 chars
- `displayName`: optional string, max 100 chars

**Response `201 Created`** *(sets `HttpOnly` cookie `access_token`)*
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "username": "alumni_65",
      "displayName": "Somchai Promma",
      "role": "USER"
    }
  }
}
```

### `POST /api/auth/login` — `Public`
Sign in with `username` and `password`. Supports shared credentials across concurrent sessions.

**Request Body**
```json
{
  "username": "alumni_shared",
  "password": "sharedPassword"
}
```

**Response `200 OK`** *(sets `HttpOnly` cookie `access_token`)*
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "username": "alumni_shared",
      "displayName": "Alumni Guest",
      "role": "USER"
    }
  }
}
```

### `GET /api/auth/me` — `USER`
Returns the currently authenticated user profile and role (used by `[F-10]` Navbar to display Admin status & Dashboard button).

### `POST /api/auth/logout` — `USER`
Clears the `access_token` `HttpOnly` cookie and returns `{ "success": true, "data": { "loggedOut": true } }`.

---

## 3. `[F-02]` & `[F-10]` Home, Navbar & Banners

### `GET /api/home` — `Public`
Returns compact summary data for the Home Page (`[F-02]`).

**Response `200 OK`**
```json
{
  "success": true,
  "data": {
    "banners": [
      {
        "id": "uuid",
        "title": "งานคืนสู่เหย้าพรหมานุสรณ์ 2569",
        "subtitle": "พบปะศิษย์เก่าทุกรุ่น วันที่ 20 ธ.ค. 2569",
        "imageUrl": "/uploads/banner-homecoming.jpg",
        "linkUrl": "/news/homecoming-2569",
        "newsId": "uuid",
        "displayOrder": 1
      }
    ],
    "latestNews": [ /* top 5 published news summaries */ ],
    "upcomingActivities": [ /* top 5 upcoming published activities */ ],
    "activePolls": [ /* top 3 open published polls */ ]
  }
}
```

### `GET /api/navbar` — `Public`
Lightweight summary payload for the Desktop Navbar dropdown/preview (`[F-10]`).

**Response `200 OK`**
```json
{
  "success": true,
  "data": {
    "latestNews": [
      { "id": "uuid", "title": "...", "slug": "...", "publishedAt": "..." }
    ],
    "latestActivities": [
      { "id": "uuid", "title": "...", "slug": "...", "startDate": "...", "endDate": "..." }
    ]
  }
}
```

### Banners Management (`/api/banners`)
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/banners` | `Public` | List active banners ordered by `displayOrder` (`?includeInactive=true` for Admin) |
| `POST` | `/api/banners` | `ADMIN` | Create banner (can link an existing `newsId` to feature news) |
| `PATCH` | `/api/banners/:id` | `ADMIN` | Update banner fields, order, or `isActive` |
| `DELETE` | `/api/banners/:id` | `ADMIN` | Delete banner |

**`POST /api/banners` Body**
```json
{
  "title": "ข่าวเด่นประจำเดือน",
  "subtitle": "รายละเอียดสั้นๆ",
  "imageUrl": "/uploads/banner-1.jpg",
  "linkUrl": "/news/important-news",
  "newsId": "optional-news-uuid",
  "displayOrder": 1,
  "isActive": true
}
```

---

## 4. `[F-03]` News (`/api/news`)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/news` | `Public` | List news with search (`?q=`), tag toggle (`?tags=slug1,slug2`), pagination |
| `GET` | `/api/news/:idOrSlug` | `Public` | Get full news article by UUID or slug |
| `POST` | `/api/news` | `ADMIN` | Create news article |
| `PATCH` | `/api/news/:id` | `ADMIN` | Update news article |
| `DELETE` | `/api/news/:id` | `ADMIN` | Delete news article |

**`GET /api/news` Query Parameters**
- `q`: Search in `title`, `summary`, `content`
- `tags`: Comma-separated tag IDs or slugs (e.g., `?tags=announcement,reunion`)
- `page`, `limit`, `sortBy`, `order`
- `includeUnpublished`: `true` (Admin only)

**`POST /api/news` Body**
```json
{
  "title": "ประกาศจัดงานคืนสู่เหย้าประจำปี",
  "summary": "สรุปข่าวสั้นๆ สำหรับแสดงในการ์ด",
  "content": "## รายละเอียดงาน\n...",
  "coverImageUrl": "/uploads/news-cover.jpg",
  "attachments": [
    {
      "fileType": "IMAGE",
      "fileUrl": "/uploads/1734321000-photo1.webp",
      "fileName": "photo1.webp",
      "mimeType": "image/webp",
      "fileSize": 412000,
      "displayOrder": 1
    },
    {
      "fileType": "PDF",
      "fileUrl": "/uploads/1734321001-schedule.pdf",
      "fileName": "กำหนดการงานคืนสู่เหย้า_2569.pdf",
      "mimeType": "application/pdf",
      "fileSize": 1048576,
      "displayOrder": 2
    }
  ],
  "tagIds": ["tag-uuid-1", "tag-uuid-2"],
  "isPublished": true
}
```

---

## 5. `[F-04]` Activities (`/api/activities`)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/activities` | `Public` | List activities with optional search (`?q=`), tag filter (`?tags=`), date filter (`?from=&to=`) |
| `GET` | `/api/activities/:idOrSlug` | `Public` | Get activity detail |
| `POST` | `/api/activities` | `ADMIN` | Create activity |
| `PATCH` | `/api/activities/:id` | `ADMIN` | Update activity |
| `DELETE` | `/api/activities/:id` | `ADMIN` | Delete activity |

**`POST /api/activities` Body**
```json
{
  "title": "นัดเตะบอลศิษย์เก่าพรหมานุสรณ์",
  "summary": "กระชับมิตรทุกรุ่น ณ สนามโรงเรียน",
  "content": "รายละเอียดการแต่งกายและเวลาลงทะเบียน...",
  "coverImageUrl": "/uploads/football.jpg",
  "attachments": [
    {
      "fileType": "PDF",
      "fileUrl": "/uploads/1734322000-rules.pdf",
      "fileName": "กติกาการแข่งขันฟุตบอล.pdf",
      "mimeType": "application/pdf",
      "fileSize": 820000,
      "displayOrder": 1
    }
  ],
  "location": "สนามฟุตบอลโรงเรียนพรหมานุสรณ์",
  "startDate": "2026-12-27T15:00:00.000Z",
  "endDate": "2026-12-27T18:30:00.000Z",
  "tagIds": ["sport-tag-uuid"],
  "isPublished": true
}
```
- Validation: `endDate >= startDate`. Multi-day events are supported (`endDate` > `startDate`).

---

## 6. `[F-05]` Calendar (`/api/calendar`)

### `GET /api/calendar` — `Public`
Returns a unified list of **Activities** and **Polls** overlapping the requested date window, designed for Google Calendar-style multi-day bars and day-click popups.

**Query Parameters (Required)**
- `start`: ISO date/datetime (e.g., `2026-12-01`)
- `end`: ISO date/datetime (e.g., `2026-12-31`)
- `tags`: Optional comma-separated tag filter

**Response `200 OK`**
```json
{
  "success": true,
  "data": [
    {
      "id": "activity-uuid",
      "type": "ACTIVITY",
      "title": "งานเลี้ยงรุ่นประจำปี",
      "summary": "รายละเอียดสั้นๆ",
      "location": "หอประชุมโรงเรียน",
      "startDate": "2026-12-20T17:00:00.000Z",
      "endDate": "2026-12-21T22:00:00.000Z",
      "isMultiDay": true,
      "color": "#1E40AF",
      "tags": [{ "id": "uuid", "name": "งานเลี้ยงรุ่น", "color": "#1E40AF" }]
    },
    {
      "id": "poll-uuid",
      "type": "POLL",
      "title": "โหวตวันนัดเตะบอลเดือนมกราคม",
      "description": "เลือกวันที่สะดวก",
      "startDate": "2026-12-15T00:00:00.000Z",
      "endDate": "2026-12-25T23:59:59.000Z",
      "isMultiDay": true,
      "color": "#EC4899",
      "isOpen": true,
      "options": [
        { "id": "opt-1", "label": "เสาร์ที่ 10 ม.ค.", "voteCount": 24, "percentage": 60 },
        { "id": "opt-2", "label": "อาทิตย์ที่ 11 ม.ค.", "voteCount": 16, "percentage": 40 }
      ]
    }
  ]
}
```
> **Admin inline popup editing**: Admins create/edit calendar items directly via `POST/PATCH /api/activities` and `POST/PATCH /api/polls` without navigating away from the calendar view.

---

## 7. `[F-06]` Polls (`/api/polls`)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/polls` | `Public` | List published polls (`?status=open\|upcoming\|closed`, `?includeUnpublished=true` for Admin) |
| `GET` | `/api/polls/:id` | `Public` | Get poll detail, options, vote counts/percentages, and `userVotedOptionId` (if authenticated) |
| `POST` | `/api/polls` | `ADMIN` | Create poll with options and optional alert threshold |
| `PATCH` | `/api/polls/:id` | `ADMIN` | Update poll details, visibility (`isPublished`), options, or alert threshold |
| `DELETE` | `/api/polls/:id` | `ADMIN` | Delete poll and its votes |
| `POST` | `/api/polls/:id/vote` | `USER` | Cast a vote (enforces `startsAt <= now <= endsAt`) |

**`POST /api/polls` Body**
```json
{
  "title": "โหวตสถานที่จัดงานเลี้ยงรุ่น",
  "description": "กรุณาโหวตภายในวันที่ 25 ธ.ค.",
  "imageUrl": "/uploads/venue-poll.jpg",
  "startsAt": "2026-12-16T00:00:00.000Z",
  "endsAt": "2026-12-25T23:59:59.000Z",
  "isPublished": true,
  "allowMultiplePerAccount": false,
  "color": "#EC4899",
  "alertThresholdType": "COUNT",
  "alertThresholdValue": 50,
  "options": [
    { "label": "โรงแรมในตัวเมืองเพชรบุรี" },
    { "label": "หอประชุมโรงเรียนพรหมานุสรณ์" }
  ]
}
```
- `alertThresholdType`: `"COUNT"` | `"PERCENTAGE"` | `null` (optional Admin Dashboard alert trigger)
- `alertThresholdValue`: positive number (e.g., `50` votes or `70` percent)

**`POST /api/polls/:id/vote` Body**
```json
{
  "optionId": "opt-uuid-1",
  "voterName": "สมชาย รุ่น 95"
}
```
- `voterName` is optional by default, and **required** if `poll.allowMultiplePerAccount === true` (for shared accounts).
- Returns `201 Created` with updated poll option counts and percentages.
- Returns `403 FORBIDDEN` if current server time is outside `[startsAt, endsAt]` or poll is unpublished.
- Returns `409 CONFLICT` if `allowMultiplePerAccount === false` and the user has already voted.

---

## 8. Tags & Content Presets (`[F-03]` / `[F-04]`)

### Tags (`/api/tags`)
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/tags` | `Public` | List tags (`?scope=NEWS\|ACTIVITY\|BOTH`) |
| `POST` | `/api/tags` | `ADMIN` | Create tag (`name`, `color` hex e.g. `#2563EB`, `scope`) |
| `PATCH` | `/api/tags/:id` | `ADMIN` | Update tag |
| `DELETE` | `/api/tags/:id` | `ADMIN` | Delete tag |

### Content Presets (`/api/presets`)
Reusable formatting templates to help Admins draft News or Activity posts faster.

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/presets` | `ADMIN` | List presets (`?type=NEWS\|ACTIVITY`) |
| `POST` | `/api/presets` | `ADMIN` | Create preset (`name`, `type`, `templateBody`) |
| `PATCH` | `/api/presets/:id` | `ADMIN` | Update preset |
| `DELETE` | `/api/presets/:id` | `ADMIN` | Delete preset |

---

## 9. `[F-07]` & `[F-08]` Static Pages & Committee Members

*(Note: SRS v1.4 numbers both Member Page and Contacts Page as `[F-08]`.)*

### Static Pages (`/api/pages/:slug`)
Supported slugs: `about`, `members`, `contacts`.

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/pages/:slug` | `Public` | Get page title, banner image, content, and structured metadata |
| `PATCH` | `/api/pages/:slug` | `ADMIN` | Update page title, `bannerImageUrl`, `content`, or `metadata` |

**Example `PATCH /api/pages/about`**
```json
{
  "title": "เกี่ยวกับชมรมศิษย์เก่าโรงเรียนพรหมานุสรณ์",
  "bannerImageUrl": "/uploads/about-banner.jpg",
  "content": "ความเป็นมาและวัตถุประสงค์ของชมรม...",
  "metadata": {
    "foundedDate": "2540-01-15",
    "objectives": ["ส่งเสริมความสามัคคี", "สนับสนุนการศึกษาโรงเรียน"],
    "duties": ["จัดกิจกรรมศิษย์เก่าประจำปี"]
  }
}
```

**Example `PATCH /api/pages/contacts`**
```json
{
  "title": "ติดต่อชมรมศิษย์เก่า",
  "bannerImageUrl": "/uploads/contacts-banner.jpg",
  "content": "ช่องทางการติดต่อและแจ้งข่าวสาร",
  "metadata": {
    "channels": [
      { "type": "facebook", "label": "Facebook Page", "value": "https://facebook.com/..." },
      { "type": "line", "label": "Line Official", "value": "@promma-alumni" },
      { "type": "phone", "label": "โทรศัพท์", "value": "032-xxx-xxx" },
      { "type": "email", "label": "อีเมล", "value": "contact@promma-alumni.org" }
    ]
  }
}
```

### Committee Members (`/api/committee-members`)
Powers the structured list of President (ประธาน), Vice President (รองประธาน), Treasurer (เหรัญญิก), and Committee members (คณะกรรมการ) on the Member Page (`[F-08]`).

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/committee-members` | `Public` | List active committee members ordered by `displayOrder` |
| `POST` | `/api/committee-members` | `ADMIN` | Add committee member |
| `PATCH` | `/api/committee-members/:id` | `ADMIN` | Update committee member |
| `DELETE` | `/api/committee-members/:id` | `ADMIN` | Delete committee member |

**`POST /api/committee-members` Body**
```json
{
  "name": "นายสมชาย ใจดี",
  "position": "ประธานชมรม",
  "generation": "รุ่น 85",
  "imageUrl": "/uploads/member-1.jpg",
  "bio": "ข้อมูลเพิ่มเติม (optional)",
  "displayOrder": 1,
  "isActive": true
}
```

---

## 10. File Uploads (`/api/uploads`)

### `POST /api/uploads/image` — `ADMIN`
Uploads an image for Cover Images, Polls, Banners, Committee Members, or Static Pages.
- **Content-Type**: `multipart/form-data`
- **Field name**: `file`
- **Max size**: **10 MB** (`10,485,760` bytes)
- **Allowed MIME types**: `image/jpeg`, `image/png`, `image/webp`

**Response `201 Created`**
```json
{
  "success": true,
  "data": {
    "fileType": "IMAGE",
    "url": "/uploads/1734321000-a1b2c3.webp",
    "fileName": "banner.webp",
    "mimeType": "image/webp",
    "size": 524288
  }
}
```

### `POST /api/uploads/file` — `ADMIN`
Uploads an attachment (Image or PDF) for News (`[F-03]`) or Activities (`[F-04]`).
- **Content-Type**: `multipart/form-data`
- **Field name**: `file`
- **Max size**: **10 MB** (`10,485,760` bytes)
- **Allowed MIME types**: `image/jpeg`, `image/png`, `image/webp`, `application/pdf`

**Response `201 Created`**
```json
{
  "success": true,
  "data": {
    "fileType": "PDF",
    "url": "/uploads/1734321001-f9e8d7.pdf",
    "fileName": "กำหนดการงานคืนสู่เหย้า_2569.pdf",
    "mimeType": "application/pdf",
    "size": 1048576
  }
}
```

---

## 11. `[F-09]` Admin Dashboard (`/api/admin`)

### `GET /api/admin/dashboard` — `ADMIN`
Returns summary statistics and triggered poll threshold alerts.

**Response `200 OK`**
```json
{
  "success": true,
  "data": {
    "stats": {
      "totalUsers": 120,
      "totalNews": 45,
      "totalActivities": 18,
      "upcomingActivities": 4,
      "activePolls": 3,
      "totalVotes": 342
    },
    "pollAlerts": [
      {
        "pollId": "poll-uuid",
        "title": "โหวตสถานที่จัดงานเลี้ยงรุ่น",
        "totalVotes": 62,
        "topOption": { "label": "หอประชุมโรงเรียน", "voteCount": 48, "percentage": 77.4 },
        "thresholdType": "COUNT",
        "thresholdValue": 50
      }
    ]
  }
}
```

### User Management (`/api/admin/users`)
Supports the Admin Dashboard table view for searching, creating (e.g., shared accounts), editing roles, and deleting users.

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/admin/users` | `ADMIN` | List users with `?q=`, `?role=USER\|ADMIN`, pagination |
| `POST` | `/api/admin/users` | `ADMIN` | Create user or admin account |
| `PATCH` | `/api/admin/users/:id` | `ADMIN` | Update `displayName`, `role`, `isActive`, or reset `password` |
| `DELETE` | `/api/admin/users/:id` | `ADMIN` | Delete user |

> **Admin Database Table Views (`[F-09]`)**: For News, Activities, Polls, Tags, Banners, Presets, Committee Members, and Site Pages, the Admin Dashboard consumes the standard REST endpoints above with `?includeUnpublished=true&page=1&limit=20&q=...` to render clean, image-free CRUD tables.

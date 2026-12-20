# Promma Alumni Backend — API Specification (`api.md`)

REST API documentation for the **Promma Alumni Website** (ชมรมศิษย์เก่าโรงเรียนพรหมานุสรณ์จังหวัดเพชรบุรี), based on SRS Version 1.4.

- **Base URL (Local)**: `http://localhost:4000/api`
- **Content-Type**: `application/json` (except file uploads: `multipart/form-data`)
- **Primary Keys**: Auto-incrementing `Int` (`1`, `2`, `3`, ...); public detail pages (`news`, `polls`) also support `slug`
- **Date Format**: ISO 8601 UTC strings (e.g., `2026-12-20T09:00:00.000Z`)

---

## 1. Conventions

### Authentication & Roles
Authentication uses a **JWT stored in an `HttpOnly` cookie** (`access_token`), set automatically by `/api/auth/login`. Public self-registration is disabled — only Admins create user accounts (via `POST /api/admin/users` or database seeding).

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

> **Note**: Public registration is disabled. Only Admins can create accounts via `POST /api/admin/users` (or database seed).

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
      "id": 2,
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
        "id": 1,
        "title": "งานคืนสู่เหย้าพรหมานุสรณ์ 2569",
        "subtitle": "พบปะศิษย์เก่าทุกรุ่น วันที่ 20 ธ.ค. 2569",
        "imageUrl": "/uploads/banner-homecoming.jpg",
        "linkUrl": "/news/homecoming-2569",
        "newsId": 5,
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
      { "id": 1, "title": "...", "slug": "...", "publishedAt": "..." }
    ],
    "latestActivities": [
      { "id": 1, "title": "...", "slug": "...", "startDate": "...", "endDate": "..." }
    ]
  }
}
```

### Banners Management (`/api/banners`)
Banners pick an `IMAGE` asset from the **Media Library (`media_assets`)** and are ordered `1, 2, 3, ...`.

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/banners` | `Public` | List active banners ordered by `displayOrder` (`?includeInactive=true` for Admin), includes `media` object |
| `POST` | `/api/banners` | `ADMIN` | Create banner referencing `mediaId` (must be `IMAGE`) and optional `newsId` |
| `PATCH` | `/api/banners/reorder` | `ADMIN` | Reorder banners into `1, 2, 3, ...` (`{ orderedIds: number[] }`) |
| `PATCH` | `/api/banners/:id` | `ADMIN` | Update banner fields, `mediaId`, `displayOrder`, or `isActive` |
| `DELETE` | `/api/banners/:id` | `ADMIN` | Delete banner |

**`POST /api/banners` Body**
```json
{
  "title": "ข่าวเด่นประจำเดือน",
  "subtitle": "รายละเอียดสั้นๆ",
  "mediaId": 1,
  "linkUrl": "/news/important-news",
  "newsId": 5,
  "displayOrder": 1,
  "isActive": true
}
```

### Popups Management (`/api/popups`)
Homepage welcome popup slides pick an `IMAGE` asset from the **Media Library (`media_assets`)** and are ordered `1, 2, 3, ...`.

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/popups` | `Public` | List active popup slides ordered by `displayOrder` (`?includeInactive=true` for Admin), includes `media` object |
| `GET` | `/api/popups/available-media` | `ADMIN` | List `IMAGE` assets in Media Library **not yet used** by any popup (`?q=`, `?page=`, `?limit=`) |
| `POST` | `/api/popups` | `ADMIN` | Create popup slide referencing `mediaId` (must be `IMAGE`) |
| `PATCH` | `/api/popups/reorder` | `ADMIN` | Reorder popup slides into `1, 2, 3, ...` (`{ orderedIds: number[] }`) |
| `PATCH` | `/api/popups/:id` | `ADMIN` | Update popup fields (`title`, `description`, `mediaId`, `linkUrl`, `displayOrder`, `isActive`) |
| `DELETE` | `/api/popups/:id` | `ADMIN` | Delete popup slide and automatically re-compact remaining orders to `1..N` |

**`POST /api/popups` Body**
```json
{
  "title": "ขอเชิญศิษย์เก่าร่วมงานประชุมใหญ่สามัญประจำปี",
  "description": "ดูรายละเอียดวัน เวลา และสถานที่ได้ที่ปฏิทินกิจกรรม",
  "mediaId": 2,
  "linkUrl": "/calendar",
  "displayOrder": 1,
  "isActive": true
}
```

### Featured News on Home Page (`/api/featured-news`)
Selects published news items to highlight on the Home Page (`displayOrder = 1` is `PRIMARY` / ข่าวเด่นหลัก, `displayOrder >= 2` are `SECONDARY` / ข่าวรอง `#1, #2, ...`). Duplicate selection is blocked at DB level (`UNIQUE(news_id)`).

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/featured-news` | `Public` | List featured news ordered `1..N` with computed `slotType` (`PRIMARY`\|`SECONDARY`) & `secondaryRank` |
| `GET` | `/api/featured-news/available` | `ADMIN` | List published/scheduled news **not yet selected** as featured (`?q=`, `?page=`, `?limit=`) |
| `POST` | `/api/featured-news` | `ADMIN` | Add `{ newsId, displayOrder? }` to featured list (`409 CONFLICT` if already selected) |
| `PATCH` | `/api/featured-news/reorder` | `ADMIN` | Reorder `{ orderedIds: number[] }` (index `0` becomes `PRIMARY`) |
| `DELETE` | `/api/featured-news/:id` | `ADMIN` | Remove from featured list and automatically re-compact remaining orders to `1..N` |

---

## 4. `[F-03]` News (`/api/news`)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/news` | `Public` | List news with search (`?q=`), tag toggle (`?tags=slug1,slug2`), pagination |
| `GET` | `/api/news/:idOrSlug` | `Public` | Get full news article by numeric ID or slug |
| `POST` | `/api/news` | `ADMIN` | Create news article |
| `PATCH` | `/api/news/:id` | `ADMIN` | Update news article |
| `DELETE` | `/api/news/:id` | `ADMIN` | Delete news article |

**`GET /api/news` Query Parameters**
- `q`: Search in `title`, `summary`, `body`
- `tags`: Comma-separated tag IDs or slugs (e.g., `?tags=announcement,reunion`)
- `status`: `DRAFT` | `PUBLISHED` | `SCHEDULED` (Admin with `includeUnpublished=true`)
- `excludeFeatured`: `true` — excludes news already selected in `featured_news`
- `page`, `limit`, `order`
- `includeUnpublished`: `true` (Admin only)

**`POST /api/news` Body**
```json
{
  "title": "ประกาศจัดงานคืนสู่เหย้าประจำปี",
  "summary": "สรุปข่าวสั้นๆ สำหรับแสดงในการ์ด",
  "body": "<h2>รายละเอียดงาน</h2><p>...</p>",
  "coverImageUrl": "/uploads/news-cover.jpg",
  "status": "PUBLISHED",
  "publishedAt": "2026-12-20T09:00:00.000Z",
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
  "tagIds": [1, 2]
}
```
> **News Status Rules**:
> - `DRAFT` (ฉบับร่าง) — visible only to Admins.
> - `PUBLISHED` (เผยแพร่แล้ว) — visible immediately to everyone.
> - `SCHEDULED` (ตั้งเวลาเผยแพร่) — requires `publishedAt`; becomes publicly visible automatically once `publishedAt <= NOW()`.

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
  "tagIds": [1],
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
      "id": 1,
      "type": "ACTIVITY",
      "title": "งานเลี้ยงรุ่นประจำปี",
      "summary": "รายละเอียดสั้นๆ",
      "location": "หอประชุมโรงเรียน",
      "startDate": "2026-12-20T17:00:00.000Z",
      "endDate": "2026-12-21T22:00:00.000Z",
      "isMultiDay": true,
      "color": "#1E40AF",
      "tags": [{ "id": 1, "name": "งานเลี้ยงรุ่น", "color": "#1E40AF" }]
    },
    {
      "id": 1,
      "type": "POLL",
      "title": "โหวตวันนัดเตะบอลเดือนมกราคม",
      "description": "เลือกวันที่สะดวก",
      "startDate": "2026-12-15T00:00:00.000Z",
      "endDate": "2026-12-25T23:59:59.000Z",
      "isMultiDay": true,
      "color": "#EC4899",
      "isOpen": true,
      "options": [
        { "id": 1, "label": "เสาร์ที่ 10 ม.ค.", "voteCount": 24, "percentage": 60 },
        { "id": 2, "label": "อาทิตย์ที่ 11 ม.ค.", "voteCount": 16, "percentage": 40 }
      ]
    }
  ]
}
```
> **Admin inline popup editing**: Admins create/edit calendar items directly via `POST/PATCH /api/activities` and `POST/PATCH /api/polls` without navigating away from the calendar view.

---

## 7. `[F-06]` Polls (`/api/polls`)

Public alumni polls with image options (e.g., homecoming shirt voting). Voters do **not** need to log in — they submit their alumni identity (`firstName`, `lastName`, `generation`, `phone`) and the backend enforces **1 vote per phone number per poll** (`@@unique([pollId, phone])`).

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/polls` | `Public` | List `PUBLISHED` / `CLOSED` polls (`?includeDrafts=true&status=DRAFT\|PUBLISHED\|CLOSED` for Admin, `?page=`, `?limit=`) |
| `GET` | `/api/polls/:idOrSlug` | `Public` | Get poll detail by numeric ID or slug, including `isOpen`, options, and vote counts/percentages (if `showResultsPublic = true` or Admin) |
| `POST` | `/api/polls` | `ADMIN` | Create poll with at least 2 options (each option supports `label`, `description`, `imageUrl`, `displayOrder`) |
| `PATCH` | `/api/polls/:id` | `ADMIN` | Update poll metadata, status (`DRAFT`\|`PUBLISHED`\|`CLOSED`), or replace options |
| `DELETE` | `/api/polls/:id` | `ADMIN` | Delete poll, its options, and its votes |
| `POST` | `/api/polls/:id/vote` | `Public` | Cast a vote without login (enforces `status = PUBLISHED`, `startsAt <= now <= endsAt`, and 1 vote per `phone`) |
| `GET` | `/api/polls/:id/votes` | `ADMIN` | List all submitted voter records (`firstName`, `lastName`, `generation`, `phone`, chosen option, `createdAt`) |

**`POST /api/polls` Body**
```json
{
  "title": "โหวตสีเสื้องานคืนสู่เหย้า",
  "slug": "homecoming-shirt-2569",
  "description": "สมาคมศิษย์เก่าโรงเรียนพรหมานุสรณ์จังหวัดเพชรบุรี จัดกิจกรรมคืนสู่เหย้า จึงอยากทราบว่าแต่ละคนอยากได้เสื้อแบบไหน",
  "startsAt": "2026-12-01T00:00:00.000Z",
  "endsAt": "2026-12-31T16:59:59.000Z",
  "status": "PUBLISHED",
  "showResultsPublic": true,
  "newsId": null,
  "options": [
    {
      "label": "กรมท่า  ลายอาคารเรียน",
      "description": "เสื้อสีกรมท่า ลายเส้นอาคารเรียนสีชมพู",
      "imageUrl": "/assets/vote/shirt-1.png",
      "displayOrder": 1
    },
    {
      "label": "ครีม  ลายริ้วพลิ้วไหว",
      "description": "เสื้อสีครีม ลายริ้วสีกรมท่า ชมพู และฟ้า",
      "imageUrl": "/assets/vote/shirt-2.png",
      "displayOrder": 2
    },
    {
      "label": "ชมพู  ลายตะวันริมน้ำ",
      "description": "เสื้อสีชมพู ลายดวงอาทิตย์และสายน้ำ",
      "imageUrl": "/assets/vote/shirt-3.png",
      "displayOrder": 3
    }
  ]
}
```

**`POST /api/polls/:id/vote` Body**
```json
{
  "optionId": 2,
  "firstName": "สมชาย",
  "lastName": "ใจดี",
  "generation": "45",
  "phone": "081-234-5678"
}
```
- `phone` is normalized (spaces/hyphens stripped) and validated against `/^0\d{8,9}$/`.
- Returns `201 Created` with updated poll option counts and percentages.
- Returns `403 POLL_CLOSED` if current server time is outside `[startsAt, endsAt]` or `status !== 'PUBLISHED'`.
- Returns `409 ALREADY_VOTED` if the phone number has already voted in this poll.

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
Implemented for `about`, `contacts` and `members` (other slugs return `400`).

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/pages/about` | `Public` | Get the saved page. `404 NOT_FOUND` until it is first saved (the frontend then shows its built-in content) |
| `PATCH` | `/api/pages/about` | `ADMIN` | Create or update `title`, `bannerImageUrl`, `content`, `metadata` (all optional) |
| `GET` | `/api/pages/contacts` | `Public` | Same as above. Until first saved the footer shows its built-in contact details |
| `PATCH` | `/api/pages/contacts` | `ADMIN` | Same fields; `metadata` has the contacts shape below |
| `GET` | `/api/pages/members` | `Public` | Committee page header. Until first saved the frontend shows its built-in banner |
| `PATCH` | `/api/pages/members` | `ADMIN` | `title`, `bannerImageUrl`, `content` (no `metadata`; the member list comes from `/api/committee-members`) |

**Example `PATCH /api/pages/about`**
```json
{
  "bannerImageUrl": "/uploads/about-banner.jpg",
  "metadata": {
    "events": [
      {
        "year": "2528",
        "title": "จุดเริ่มต้นของการรวมตัว",
        "html": "<p>ศิษย์เก่าต่างรุ่นเริ่มนัดพบกัน...</p>",
        "imageUrl": "/uploads/about-2528.jpg"
      }
    ]
  }
}
```
- `metadata.events`: up to 50 items. `year` is 4 digits, `title` max 200, `imageUrl` is nullable.
- `html` is sanitized to `p`, `strong`, `em`, `br` (no attributes); its plain text must be 1-1500 characters.
- `metadata` is replaced as a whole. The response is the saved row (`slug`, `title`, `bannerImageUrl`, `content`, `metadata`, `updatedAt`).
- An image used by this page cannot be deleted from the Media Library (`409 CONFLICT`).

**Example `PATCH /api/pages/contacts`**
```json
{
  "bannerImageUrl": "/uploads/contacts-banner.jpg",
  "metadata": {
    "name": "สมาคมศิษย์เก่าโรงเรียนพรหมานุสรณ์จังหวัดเพชรบุรี",
    "address": "278 ถนนบันไดอิฐ ...",
    "phone": "032-425-070",
    "email": "info@promma.ac.th",
    "hours": "จันทร์–ศุกร์ 08:30–16:30 น.",
    "fax": "",
    "channels": [
      { "id": "facebook", "name": "Facebook", "url": "facebook.com/promma.alumni", "enabled": true }
    ],
    "mapEmbedUrl": "https://www.google.com/maps/embed?pb=..."
  }
}
```
- `metadata` is replaced as a whole and every field above must be sent.
- `name` (max 200), `address` (max 500), `phone` (max 50) and `email` (valid address) are required; `hours` and `fax` may be empty.
- `channels`: up to 20. `name` is required; `url` is empty or a web address (`http`/`https` or no scheme); an enabled channel needs a `url`.
- `mapEmbedUrl` is empty or starts with `https://www.google.com/maps/embed`.

### Committee Members (`/api/committee-members`)
Powers the structured list of President (ประธาน), Vice President (รองประธาน), Treasurer (เหรัญญิก), and Committee members (คณะกรรมการ) on the Member Page (`[F-08]`).

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/committee-members` | `Public` | List active committee members ordered by `displayOrder` (`?includeInactive=true` for Admin) |
| `POST` | `/api/committee-members` | `ADMIN` | Add committee member |
| `PATCH` | `/api/committee-members/:id` | `ADMIN` | Update committee member |
| `DELETE` | `/api/committee-members/:id` | `ADMIN` | Delete committee member |

**`GET /api/committee-members` Response `200 OK`** *(no pagination)*
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "นายสมชาย วงศ์ประเสริฐ",
      "position": "ประธานสมาคม",
      "generation": "ศิษย์เก่ารุ่นที่ 18 (ปีการศึกษา 2526)",
      "imageUrl": "/assets/members/president.webp",
      "bio": null,
      "displayOrder": 1,
      "isActive": true,
      "createdAt": "2026-12-19T09:00:00.000Z",
      "updatedAt": "2026-12-19T09:00:00.000Z"
    }
  ]
}
```
- `name` and `position` are required (max 100). `generation` (max 100), `imageUrl` (max 500), `bio` (max 2000) are optional and nullable.
- `displayOrder` defaults to the current maximum + 1. `PATCH` accepts any subset of the fields.
- `imageUrl` is either an uploaded file (`/uploads/...`) or a frontend static path (`/assets/...`, used by the seed data).
- The Member Page groups by `position`: starts with `ประธาน` = large card, `กรรมการ` = committee grid, anything else = executives.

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

## 10. File Uploads (`/api/uploads`) & Media Library (`/api/media`)

Uploading a file automatically saves a record in `media_assets`. If `newsId` or `newsTitle` is provided as a multipart form field, the asset is automatically named `<newsTitle>#1`, `<newsTitle>#2`, etc.

### `POST /api/uploads/image` — `ADMIN`
Uploads an image for Cover Images, Polls, Banners, Committee Members, or Static Pages.
- **Content-Type**: `multipart/form-data`
- **Fields**: `file` (required), `newsId` (optional), `newsTitle` (optional)
- **Max size**: **10 MB** (`10,485,760` bytes)
- **Allowed MIME types**: `image/jpeg`, `image/png`, `image/webp`

**Response `201 Created`**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "title": "คืนสู่เหย้า#1",
    "sequenceNo": 1,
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
- **Fields**: `file` (required), `newsId` (optional), `newsTitle` (optional)
- **Max size**: **10 MB** (`10,485,760` bytes)
- **Allowed MIME types**: `image/jpeg`, `image/png`, `image/webp`, `application/pdf`

### Media Library (`/api/media`) — `ADMIN`
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/media` | `ADMIN` | List uploaded images & PDFs (`?q=`, `?fileType=IMAGE\|PDF`, `?newsId=`, pagination) |
| `PATCH` | `/api/media/:id` | `ADMIN` | Rename media asset `title` |
| `DELETE` | `/api/media/:id` | `ADMIN` | Delete media asset (`409 CONFLICT` if currently used by a Banner, Popup, News, Poll or the About page) |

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
        "pollId": 1,
        "title": "โหวตสีเสื้องานคืนสู่เหย้า",
        "totalVotes": 62,
        "topOption": { "label": "ครีม  ลายริ้วพลิ้วไหว", "voteCount": 48, "percentage": 77.4 },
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

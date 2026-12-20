import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app';
import { disconnectPrisma, prisma } from '../src/config/prisma';
import { uploadDirectory } from '../src/middlewares/upload.middleware';

// Minimal valid 1x1 PNG binary
const SAMPLE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
  'base64'
);

// Minimal valid PDF binary
const SAMPLE_PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'utf-8');

const RUN_TAG = `t${Date.now()}`;

let server: Server;
let baseUrl = '';
let adminCookie = '';
let userCookie = '';

// Track created records for clean teardown
const created = {
  userIds: [] as number[],
  tagIds: [] as number[],
  newsIds: [] as number[],
  bannerIds: [] as number[],
  featuredIds: [] as number[],
  mediaIds: [] as number[],
  uploadUrls: [] as string[],
};

async function apiFetch(
  route: string,
  options: RequestInit & { cookie?: string } = {}
): Promise<{ status: number; headers: Headers; body: any }> {
  const { cookie, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders);
  if (cookie) {
    headers.set('cookie', cookie);
  }
  const res = await fetch(`${baseUrl}${route}`, { ...rest, headers });
  const contentType = res.headers.get('content-type') ?? '';
  const body = contentType.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, headers: res.headers, body };
}

function extractCookieHeader(headers: Headers): string {
  const setCookie = headers.get('set-cookie');
  assert.ok(setCookie, 'Expected Set-Cookie header to be present');
  return setCookie.split(';')[0];
}

describe('Promma Alumni Backend — E2E API Test Suite', () => {
  before(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    // Clean up DB rows created during tests in reverse dependency order
    if (created.featuredIds.length > 0) {
      await prisma.featuredNews.deleteMany({ where: { id: { in: created.featuredIds } } });
    }
    if (created.bannerIds.length > 0) {
      await prisma.banner.deleteMany({ where: { id: { in: created.bannerIds } } });
    }
    if (created.newsIds.length > 0) {
      await prisma.news.deleteMany({ where: { id: { in: created.newsIds } } });
    }
    if (created.mediaIds.length > 0) {
      await prisma.mediaAsset.deleteMany({ where: { id: { in: created.mediaIds } } });
    }
    if (created.tagIds.length > 0) {
      await prisma.tag.deleteMany({ where: { id: { in: created.tagIds } } });
    }
    if (created.userIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: created.userIds } } });
    }

    // Remove uploaded test files from disk
    for (const url of created.uploadUrls) {
      const filename = path.basename(url);
      const fullPath = path.join(uploadDirectory, filename);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }

    await new Promise<void>((resolve) => server.close(() => resolve()));
    await disconnectPrisma();
  });

  // ---------------------------------------------------------------------------
  // 1. Health & OpenAPI Docs
  // ---------------------------------------------------------------------------
  it('GET /api/health returns database connected', async () => {
    const res = await apiFetch('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.status, 'ok');
    assert.equal(res.body.data.database, 'connected');
  });

  it('GET /openapi.json and GET /docs serve OpenAPI 3.1.0 & Scalar UI', async () => {
    const specRes = await apiFetch('/openapi.json');
    assert.equal(specRes.status, 200);
    assert.equal(specRes.body.openapi, '3.1.0');
    assert.ok(specRes.body.paths['/api/auth/login']);
    assert.ok(specRes.body.paths['/api/featured-news']);

    const docsRes = await apiFetch('/docs');
    assert.equal(docsRes.status, 200);
    assert.equal(typeof docsRes.body, 'string');
  });

  // ---------------------------------------------------------------------------
  // 2. Auth & RBAC ([F-01])
  // ---------------------------------------------------------------------------
  it('Auth: public /api/auth/register is disabled (404)', async () => {
    const res = await apiFetch('/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'hacker', password: 'password123' }),
    });
    assert.equal(res.status, 404);
  });

  it('Auth: unauthenticated /api/auth/me returns 401 and bad password returns 401', async () => {
    const meRes = await apiFetch('/api/auth/me');
    assert.equal(meRes.status, 401);

    const badLogin = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'wrong-password' }),
    });
    assert.equal(badLogin.status, 401);
  });

  it('Auth: admin login sets HttpOnly cookie and /api/auth/me returns ADMIN', async () => {
    const adminUsername = process.env.SEED_ADMIN_USERNAME ?? 'admin';
    const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'admin1234';

    const loginRes = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: adminUsername, password: adminPassword }),
    });

    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.success, true);
    assert.equal(loginRes.body.data.user.role, 'ADMIN');

    const rawSetCookie = loginRes.headers.get('set-cookie') ?? '';
    assert.ok(rawSetCookie.includes('HttpOnly'), 'Cookie must be HttpOnly');
    adminCookie = extractCookieHeader(loginRes.headers);

    const meRes = await apiFetch('/api/auth/me', { cookie: adminCookie });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.username, adminUsername);
  });

  it('Auth RBAC: Admin creates a USER account and USER is blocked (403) from Admin routes', async () => {
    const testUsername = `user_${RUN_TAG}`;
    const createRes = await apiFetch('/api/admin/users', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        username: testUsername,
        password: 'userpass123',
        displayName: 'Test Alumni',
        role: 'USER',
      }),
    });

    assert.equal(createRes.status, 201);
    created.userIds.push(createRes.body.data.id);

    const userLogin = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: testUsername, password: 'userpass123' }),
    });
    assert.equal(userLogin.status, 200);
    userCookie = extractCookieHeader(userLogin.headers);

    // USER cannot create tags or news
    const forbiddenTag = await apiFetch('/api/tags', {
      method: 'POST',
      cookie: userCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Should Fail' }),
    });
    assert.equal(forbiddenTag.status, 403);
  });

  // ---------------------------------------------------------------------------
  // 3. Uploads & Media Library (คลังภาพ)
  // ---------------------------------------------------------------------------
  let image1: { id: number; url: string; title: string };
  let image2: { id: number; url: string; title: string };
  let pdfAsset: { id: number; url: string; fileName: string; size: number };

  it('Uploads & Media: auto-names images as <newsTitle>#1, #2, supports PDF, blocks invalid MIME', async () => {
    const newsTitle = `คืนสู่เหย้า_${RUN_TAG}`;

    // Upload image #1
    const form1 = new FormData();
    form1.append('file', new Blob([SAMPLE_PNG], { type: 'image/png' }), 'photo1.png');
    form1.append('newsTitle', newsTitle);
    const res1 = await apiFetch('/api/uploads/image', {
      method: 'POST',
      cookie: adminCookie,
      body: form1,
    });
    assert.equal(res1.status, 201);
    assert.equal(res1.body.data.title, `${newsTitle}#1`);
    assert.equal(res1.body.data.sequenceNo, 1);
    image1 = res1.body.data;
    created.mediaIds.push(image1.id);
    created.uploadUrls.push(image1.url);

    // Upload image #2
    const form2 = new FormData();
    form2.append('file', new Blob([SAMPLE_PNG], { type: 'image/png' }), 'photo2.png');
    form2.append('newsTitle', newsTitle);
    const res2 = await apiFetch('/api/uploads/image', {
      method: 'POST',
      cookie: adminCookie,
      body: form2,
    });
    assert.equal(res2.status, 201);
    assert.equal(res2.body.data.title, `${newsTitle}#2`);
    assert.equal(res2.body.data.sequenceNo, 2);
    image2 = res2.body.data;
    created.mediaIds.push(image2.id);
    created.uploadUrls.push(image2.url);

    // Upload PDF via /api/uploads/file
    const pdfForm = new FormData();
    pdfForm.append('file', new Blob([SAMPLE_PDF], { type: 'application/pdf' }), 'schedule.pdf');
    pdfForm.append('newsTitle', newsTitle);
    const pdfRes = await apiFetch('/api/uploads/file', {
      method: 'POST',
      cookie: adminCookie,
      body: pdfForm,
    });
    assert.equal(pdfRes.status, 201);
    assert.equal(pdfRes.body.data.fileType, 'PDF');
    pdfAsset = pdfRes.body.data;
    created.mediaIds.push(pdfAsset.id);
    created.uploadUrls.push(pdfAsset.url);

    // Reject invalid file type (.txt)
    const badForm = new FormData();
    badForm.append('file', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');
    const badRes = await apiFetch('/api/uploads/file', {
      method: 'POST',
      cookie: adminCookie,
      body: badForm,
    });
    assert.equal(badRes.status, 400);
    assert.equal(badRes.body.error.code, 'INVALID_FILE_TYPE');

    // Static serving works
    const staticRes = await apiFetch(image1.url);
    assert.equal(staticRes.status, 200);

    // Media Library list & rename
    const listMedia = await apiFetch(`/api/media?q=${encodeURIComponent(newsTitle)}`, {
      cookie: adminCookie,
    });
    assert.equal(listMedia.status, 200);
    assert.ok(listMedia.body.data.length >= 3);

    const renameRes = await apiFetch(`/api/media/${image2.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: `${newsTitle}#2-renamed` }),
    });
    assert.equal(renameRes.status, 200);
    assert.equal(renameRes.body.data.title, `${newsTitle}#2-renamed`);
  });

  // ---------------------------------------------------------------------------
  // 4. Tags & News (DRAFT / PUBLISHED / SCHEDULED + PDF attachments)
  // ---------------------------------------------------------------------------
  let tagId: number;
  let publishedNews1: { id: number; slug: string };
  let publishedNews2: { id: number; slug: string };
  let draftNewsId: number;
  let scheduledNewsId: number;

  it('Tags & News: creates PUBLISHED, DRAFT, SCHEDULED news and enforces visibility rules', async () => {
    const tagRes = await apiFetch('/api/tags', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: `Tag_${RUN_TAG}`,
        slug: `tag-${RUN_TAG}`,
        color: '#EC4899',
        scope: 'NEWS',
      }),
    });
    assert.equal(tagRes.status, 201);
    tagId = tagRes.body.data.id;
    created.tagIds.push(tagId);

    // SCHEDULED without publishedAt must fail validation (400)
    const badScheduled = await apiFetch('/api/news', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: `Bad Scheduled ${RUN_TAG}`,
        body: '<p>Missing publishedAt</p>',
        status: 'SCHEDULED',
      }),
    });
    assert.equal(badScheduled.status, 400);

    // Create PUBLISHED news #1 with inline image & PDF attachment
    const news1Res = await apiFetch('/api/news', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: `ข่าวคืนสู่เหย้า 1 ${RUN_TAG}`,
        summary: 'สรุปข่าวที่ 1',
        body: `<p>เนื้อหา</p><img src="${image1.url}" />`,
        coverImageUrl: image1.url,
        status: 'PUBLISHED',
        tagIds: [tagId],
        attachments: [
          {
            fileType: 'PDF',
            fileUrl: pdfAsset.url,
            fileName: pdfAsset.fileName,
            mimeType: 'application/pdf',
            fileSize: pdfAsset.size,
            displayOrder: 1,
          },
        ],
      }),
    });
    assert.equal(news1Res.status, 201);
    publishedNews1 = news1Res.body.data;
    created.newsIds.push(publishedNews1.id);

    // Create PUBLISHED news #2
    const news2Res = await apiFetch('/api/news', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: `ข่าวคืนสู่เหย้า 2 ${RUN_TAG}`,
        body: '<p>เนื้อหาข่าวที่ 2</p>',
        status: 'PUBLISHED',
        tagIds: [tagId],
      }),
    });
    assert.equal(news2Res.status, 201);
    publishedNews2 = news2Res.body.data;
    created.newsIds.push(publishedNews2.id);

    // Create DRAFT news
    const draftRes = await apiFetch('/api/news', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: `Draft News ${RUN_TAG}`,
        body: '<p>Draft only</p>',
        status: 'DRAFT',
      }),
    });
    assert.equal(draftRes.status, 201);
    draftNewsId = draftRes.body.data.id;
    created.newsIds.push(draftNewsId);

    // Create future SCHEDULED news
    const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const schedRes = await apiFetch('/api/news', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: `Scheduled News ${RUN_TAG}`,
        body: '<p>Future publish</p>',
        status: 'SCHEDULED',
        publishedAt: futureDate,
      }),
    });
    assert.equal(schedRes.status, 201);
    scheduledNewsId = schedRes.body.data.id;
    created.newsIds.push(scheduledNewsId);

    // Public list sees ONLY the 2 published items for RUN_TAG (not draft or future scheduled)
    const publicList = await apiFetch(`/api/news?q=${RUN_TAG}`);
    assert.equal(publicList.status, 200);
    assert.equal(publicList.body.data.length, 2);

    // Admin with includeUnpublished=true sees all 4
    const adminList = await apiFetch(`/api/news?q=${RUN_TAG}&includeUnpublished=true`, {
      cookie: adminCookie,
    });
    assert.equal(adminList.status, 200);
    assert.equal(adminList.body.data.length, 4);

    // Public detail by slug returns tags & PDF attachment
    const detailRes = await apiFetch(`/api/news/${publishedNews1.slug}`);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.data.tags.length, 1);
    assert.equal(detailRes.body.data.attachments.length, 1);
  });

  // ---------------------------------------------------------------------------
  // 5. Banners (เลือกรูปจากคลังภาพ + เรียงลำดับ 1, 2, ...)
  // ---------------------------------------------------------------------------
  let banner1Id: number;
  let banner2Id: number;

  it('Banners: selects IMAGE from media library, rejects PDF, blocks deleting used media, reorders 1..N', async () => {
    // Reject PDF as banner media
    const pdfBanner = await apiFetch('/api/banners', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Invalid PDF Banner',
        mediaId: pdfAsset.id,
      }),
    });
    assert.equal(pdfBanner.status, 400);

    // Create Banner #1 & Banner #2
    const b1 = await apiFetch('/api/banners', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: `Banner 1 ${RUN_TAG}`,
        mediaId: image1.id,
        newsId: publishedNews1.id,
      }),
    });
    assert.equal(b1.status, 201);
    banner1Id = b1.body.data.id;
    created.bannerIds.push(banner1Id);

    const b2 = await apiFetch('/api/banners', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: `Banner 2 ${RUN_TAG}`,
        mediaId: image2.id,
      }),
    });
    assert.equal(b2.status, 201);
    banner2Id = b2.body.data.id;
    created.bannerIds.push(banner2Id);

    // Deleting image1 while used by banner1 must return 409 CONFLICT
    const delUsedMedia = await apiFetch(`/api/media/${image1.id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(delUsedMedia.status, 409);

    // Reorder banners: [banner2, banner1]
    const reorderRes = await apiFetch('/api/banners/reorder', {
      method: 'PATCH',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ orderedIds: [banner2Id, banner1Id] }),
    });
    assert.equal(reorderRes.status, 200);

    const publicBanners = await apiFetch('/api/banners');
    assert.equal(publicBanners.status, 200);
    const ours = publicBanners.body.data.filter((b: any) =>
      [banner1Id, banner2Id].includes(b.id)
    );
    assert.equal(ours[0].id, banner2Id);
    assert.equal(ours[0].displayOrder, 1);
    assert.equal(ours[0].media.fileUrl, image2.url);
    assert.equal(ours[1].id, banner1Id);
    assert.equal(ours[1].displayOrder, 2);
  });

  // ---------------------------------------------------------------------------
  // 6. Featured News (ข่าวเด่นหลัก + ข่าวรอง #1, #2 + filter ข่าวที่เลือกแล้ว)
  // ---------------------------------------------------------------------------
  it('Featured News: assigns PRIMARY & SECONDARY, prevents duplicates, filters available list, reorders & compacts on delete', async () => {
    // Initially both published news items are available
    const availBefore = await apiFetch(`/api/featured-news/available?q=${RUN_TAG}`, {
      cookie: adminCookie,
    });
    assert.equal(availBefore.status, 200);
    const availIdsBefore = availBefore.body.data.map((n: any) => n.id);
    assert.ok(availIdsBefore.includes(publishedNews1.id));
    assert.ok(availIdsBefore.includes(publishedNews2.id));

    // Add news1 (1st -> PRIMARY) and news2 (2nd -> SECONDARY #1)
    const f1 = await apiFetch('/api/featured-news', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ newsId: publishedNews1.id }),
    });
    assert.equal(f1.status, 201);
    const feat1Id = f1.body.data.id;
    created.featuredIds.push(feat1Id);

    const f2 = await apiFetch('/api/featured-news', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ newsId: publishedNews2.id }),
    });
    assert.equal(f2.status, 201);
    const feat2Id = f2.body.data.id;
    created.featuredIds.push(feat2Id);

    // Duplicate selection must fail with 409 CONFLICT
    const dup = await apiFetch('/api/featured-news', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ newsId: publishedNews1.id }),
    });
    assert.equal(dup.status, 409);

    // Available list must now EXCLUDE both publishedNews1 & publishedNews2
    const availAfter = await apiFetch(`/api/featured-news/available?q=${RUN_TAG}`, {
      cookie: adminCookie,
    });
    assert.equal(availAfter.status, 200);
    const availIdsAfter = availAfter.body.data.map((n: any) => n.id);
    assert.equal(availIdsAfter.includes(publishedNews1.id), false);
    assert.equal(availIdsAfter.includes(publishedNews2.id), false);

    // Reorder so feat2 is PRIMARY (#1) and feat1 is SECONDARY #1 (#2)
    const reorderRes = await apiFetch('/api/featured-news/reorder', {
      method: 'PATCH',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ orderedIds: [feat2Id, feat1Id] }),
    });
    assert.equal(reorderRes.status, 200);

    const listFeatured = await apiFetch('/api/featured-news');
    assert.equal(listFeatured.status, 200);
    const first = listFeatured.body.data.find((x: any) => x.id === feat2Id);
    const second = listFeatured.body.data.find((x: any) => x.id === feat1Id);
    assert.equal(first.slotType, 'PRIMARY');
    assert.equal(first.secondaryRank, null);
    assert.equal(second.slotType, 'SECONDARY');
    assert.equal(second.secondaryRank, 1);

    // Delete feat2 -> feat1 should automatically compact to displayOrder 1 (PRIMARY)
    const delFeat2 = await apiFetch(`/api/featured-news/${feat2Id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(delFeat2.status, 200);

    const afterDelete = await apiFetch('/api/featured-news');
    const remainingFeat1 = afterDelete.body.data.find((x: any) => x.id === feat1Id);
    assert.equal(remainingFeat1.displayOrder, 1);
    assert.equal(remainingFeat1.slotType, 'PRIMARY');
  });

  // ---------------------------------------------------------------------------
  // Static Pages ([F-07])
  // ---------------------------------------------------------------------------
  it('Pages: admin-only upsert of about page, sanitizes story HTML, protects used images', async () => {
    const before = await prisma.sitePage.findUnique({ where: { slug: 'about' } });
    try {
      const form = new FormData();
      form.append('file', new Blob([SAMPLE_PNG], { type: 'image/png' }), `${RUN_TAG}-about.png`);
      const upload = await apiFetch('/api/uploads/image', {
        method: 'POST',
        cookie: adminCookie,
        body: form,
      });
      assert.equal(upload.status, 201);
      created.mediaIds.push(upload.body.data.id);
      created.uploadUrls.push(upload.body.data.url);

      const patch = (cookie: string | undefined, body: unknown, slug = 'about') =>
        apiFetch(`/api/pages/${slug}`, {
          method: 'PATCH',
          cookie,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        });
      const event = {
        year: '2528',
        title: 'Start',
        html: '<p onclick="x()"><strong>Hello</strong><script>alert(1)</script></p>',
        imageUrl: upload.body.data.url,
      };
      const body = { bannerImageUrl: null, metadata: { events: [event] } };

      assert.equal((await patch(undefined, body)).status, 401);
      assert.equal((await patch(userCookie, body)).status, 403);
      assert.equal((await patch(adminCookie, body, 'unknown')).status, 400);
      assert.equal(
        (await patch(adminCookie, { metadata: { events: [{ ...event, year: '25' }] } })).status,
        400
      );
      assert.equal(
        (await patch(adminCookie, { metadata: { events: [{ ...event, html: '<p></p>' }] } })).status,
        400
      );

      const saved = await patch(adminCookie, body);
      assert.equal(saved.status, 200);

      const got = await apiFetch('/api/pages/about');
      assert.equal(got.status, 200);
      assert.equal(got.body.data.metadata.events[0].html, '<p><strong>Hello</strong></p>');

      const blocked = await apiFetch(`/api/media/${upload.body.data.id}`, {
        method: 'DELETE',
        cookie: adminCookie,
      });
      assert.equal(blocked.status, 409);
    } finally {
      await prisma.sitePage.deleteMany({ where: { slug: 'about' } });
      if (before) {
        await prisma.sitePage.create({ data: { ...before, metadata: before.metadata ?? undefined } });
      }
    }
  });

  it('Pages: validates and saves the contacts page', async () => {
    const before = await prisma.sitePage.findUnique({ where: { slug: 'contacts' } });
    try {
      const patch = (cookie: string | undefined, metadata: unknown) =>
        apiFetch('/api/pages/contacts', {
          method: 'PATCH',
          cookie,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ metadata }),
        });
      const channel = { id: 'facebook', name: 'Facebook', url: 'facebook.com/x', enabled: true };
      const metadata = {
        name: 'Alumni',
        address: 'Phetchaburi',
        phone: '032-000-000',
        email: 'info@example.com',
        hours: '',
        fax: '',
        channels: [channel],
        mapEmbedUrl: 'https://www.google.com/maps/embed?pb=1',
      };
      const invalid = [
        { ...metadata, name: ' ' },
        { ...metadata, email: 'bad' },
        { ...metadata, channels: [{ ...channel, url: 'javascript:alert(1)' }] },
        { ...metadata, channels: [{ ...channel, url: '' }] },
        { ...metadata, mapEmbedUrl: 'https://example.com/map' },
      ];

      assert.equal((await patch(undefined, metadata)).status, 401);
      assert.equal((await patch(userCookie, metadata)).status, 403);
      for (const item of invalid) {
        assert.equal((await patch(adminCookie, item)).status, 400);
      }

      assert.equal((await patch(adminCookie, metadata)).status, 200);
      const got = await apiFetch('/api/pages/contacts');
      assert.equal(got.status, 200);
      assert.deepEqual(got.body.data.metadata, metadata);
    } finally {
      await prisma.sitePage.deleteMany({ where: { slug: 'contacts' } });
      if (before) {
        await prisma.sitePage.create({ data: { ...before, metadata: before.metadata ?? undefined } });
      }
    }
  });

  it('Pages: saves the members page banner', async () => {
    const before = await prisma.sitePage.findUnique({ where: { slug: 'members' } });
    try {
      const patch = (cookie: string | undefined, body: unknown) =>
        apiFetch('/api/pages/members', {
          method: 'PATCH',
          cookie,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        });
      const body = { bannerImageUrl: '/uploads/members-banner.png' };

      assert.equal((await patch(undefined, body)).status, 401);
      assert.equal((await patch(userCookie, body)).status, 403);
      assert.equal((await patch(adminCookie, { bannerImageUrl: '' })).status, 400);

      assert.equal((await patch(adminCookie, body)).status, 200);
      const got = await apiFetch('/api/pages/members');
      assert.equal(got.status, 200);
      assert.equal(got.body.data.bannerImageUrl, body.bannerImageUrl);
    } finally {
      await prisma.sitePage.deleteMany({ where: { slug: 'members' } });
      if (before) {
        await prisma.sitePage.create({ data: { ...before, metadata: before.metadata ?? undefined } });
      }
    }
  });

  // ---------------------------------------------------------------------------
  // 7. Logout
  // ---------------------------------------------------------------------------
  it('Auth: POST /api/auth/logout clears cookie', async () => {
    const logoutRes = await apiFetch('/api/auth/logout', {
      method: 'POST',
      cookie: userCookie,
    });
    assert.equal(logoutRes.status, 200);
    assert.equal(logoutRes.body.data.loggedOut, true);
  });
});

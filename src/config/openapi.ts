import { Scalar } from '@scalar/express-api-reference';
import type { Express } from 'express';
import { z } from 'zod';
import { createDocument } from 'zod-openapi';
import {
  adminUserIdParamSchema,
  createAdminUserSchema,
  listAdminUsersSchema,
  updateAdminUserSchema,
} from '../modules/admin/users.schema';
import { loginSchema } from '../modules/auth/auth.schema';
import {
  bannerIdParamSchema,
  createBannerSchema,
  listBannersSchema,
  reorderBannersSchema,
  updateBannerSchema,
} from '../modules/banners/banners.schema';
import {
  committeeMemberIdParamSchema,
  createCommitteeMemberSchema,
  listCommitteeMembersSchema,
  updateCommitteeMemberSchema,
} from '../modules/committee-members/committee-members.schema';
import {
  addFeaturedNewsSchema,
  availableFeaturedNewsSchema,
  featuredNewsIdParamSchema,
  reorderFeaturedNewsSchema,
} from '../modules/featured-news/featured-news.schema';
import {
  listMediaSchema,
  mediaIdParamSchema,
  updateMediaSchema,
} from '../modules/media/media.schema';
import {
  createNewsSchema,
  listNewsSchema,
  newsIdOrSlugParamSchema,
  newsIdParamSchema,
  updateNewsSchema,
} from '../modules/news/news.schema';
import { pageSlugParamSchema, updatePageBodySchema } from '../modules/pages/pages.schema';
import {
  createPollSchema,
  listPollsSchema,
  pollIdOrSlugParamSchema,
  pollIdParamSchema,
  submitVoteSchema,
  updatePollSchema,
} from '../modules/polls/polls.schema';
import {
  availablePopupMediaSchema,
  createPopupSchema,
  listPopupsSchema,
  popupIdParamSchema,
  reorderPopupsSchema,
  updatePopupSchema,
} from '../modules/popups/popups.schema';
import {
  createTagSchema,
  listTagsSchema,
  tagIdParamSchema,
  updateTagSchema,
} from '../modules/tags/tags.schema';
import { env } from './env';

const errorResponseSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

const successEnvelope = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    success: z.literal(true),
    data: dataSchema,
  });

const cookieAuthSecurity = [{ cookieAuth: [] }];

const uploadFileResponseSchema = successEnvelope(
  z.object({
    id: z.number().int(),
    title: z.string(),
    sequenceNo: z.number().int().nullable(),
    fileType: z.enum(['IMAGE', 'PDF']),
    url: z.string(),
    fileName: z.string(),
    mimeType: z.string(),
    size: z.number().int(),
  })
);

export const openApiDocument = createDocument({
  openapi: '3.1.0',
  info: {
    title: 'Promma Alumni API',
    version: '1.0.0',
    description:
      'REST API for Promma Alumni Website (ชมรมศิษย์เก่าโรงเรียนพรหมานุสรณ์จังหวัดเพชรบุรี). Auth uses JWT stored in an HttpOnly cookie (`access_token`).',
  },
  servers: [
    {
      url: `http://localhost:${env.PORT}`,
      description: 'Local Development Server',
    },
  ],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'access_token',
        description: 'JWT stored in HttpOnly cookie (set automatically on /api/auth/login)',
      },
    },
  },
  tags: [
    { name: 'Health', description: 'Server & database health checks' },
    { name: 'Auth', description: '[F-01] Login & Session (HttpOnly Cookie JWT, no public register)' },
    { name: 'Admin Users', description: '[F-01/09] Admin-only user account management' },
    { name: 'Uploads', description: 'Image & PDF uploads (max 10 MB, auto-saved to Media Library)' },
    { name: 'Media Library', description: 'Uploaded image & PDF gallery with auto-naming (e.g. คืนสู่เหย้า#1)' },
    { name: 'Tags', description: '[F-03/04] News & Activity category tags' },
    { name: 'Banners', description: '[F-02] Home Page banners selected from Media Library (ordered 1, 2, ...)' },
    { name: 'Popups', description: '[F-02] Home Page welcome popup slides selected from Media Library (ordered 1, 2, ...)' },
    { name: 'Committee Members', description: '[F-08] Member Page committee list' },
    { name: 'Pages', description: '[F-07] Static page content (about, contacts, members)' },
    { name: 'Featured News', description: '[F-02] Home Page primary & secondary featured news' },
    { name: 'News', description: '[F-03] News articles (DRAFT / PUBLISHED / SCHEDULED) with tags & PDF attachments' },
    { name: 'Polls', description: '[F-06] Public voting / polls (1 vote per phone per poll, with option images & voter identity)' },
  ],
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        responses: {
          '200': {
            description: 'Server and PostgreSQL are healthy',
            content: {
              'application/json': {
                schema: successEnvelope(
                  z.object({
                    status: z.literal('ok'),
                    database: z.literal('connected'),
                    timestamp: z.string(),
                  })
                ),
              },
            },
          },
        },
      },
    },

    // --- Auth ---
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Sign in with username & password',
        description:
          'Sets an `access_token` HttpOnly cookie. Supports shared credentials across concurrent sessions.',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: loginSchema.shape.body },
          },
        },
        responses: {
          '200': { description: 'Logged in and HttpOnly cookie set' },
          '401': {
            description: 'Invalid credentials',
            content: { 'application/json': { schema: errorResponseSchema } },
          },
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Log out and clear auth cookie',
        security: cookieAuthSecurity,
        responses: {
          '200': { description: 'Logged out' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get currently authenticated user profile',
        security: cookieAuthSecurity,
        responses: {
          '200': { description: 'Current user profile and role' },
          '401': {
            description: 'Unauthorized',
            content: { 'application/json': { schema: errorResponseSchema } },
          },
        },
      },
    },

    // --- Admin Users ---
    '/api/admin/users': {
      get: {
        tags: ['Admin Users'],
        summary: 'List all users — Admin only',
        security: cookieAuthSecurity,
        requestParams: { query: listAdminUsersSchema.shape.query },
        responses: { '200': { description: 'Paginated list of users' } },
      },
      post: {
        tags: ['Admin Users'],
        summary: 'Create a new user or admin account — Admin only',
        security: cookieAuthSecurity,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: createAdminUserSchema.shape.body } },
        },
        responses: {
          '201': { description: 'User created' },
          '409': {
            description: 'Username already taken',
            content: { 'application/json': { schema: errorResponseSchema } },
          },
        },
      },
    },
    '/api/admin/users/{id}': {
      patch: {
        tags: ['Admin Users'],
        summary: 'Update user role, displayName, isActive, or password — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: updateAdminUserSchema.shape.params },
        requestBody: {
          required: true,
          content: { 'application/json': { schema: updateAdminUserSchema.shape.body } },
        },
        responses: { '200': { description: 'User updated' } },
      },
      delete: {
        tags: ['Admin Users'],
        summary: 'Delete user — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: adminUserIdParamSchema.shape.params },
        responses: { '200': { description: 'User deleted' } },
      },
    },

    // --- Uploads ---
    '/api/uploads/image': {
      post: {
        tags: ['Uploads'],
        summary: 'Upload an image (JPEG/PNG/WEBP, max 10 MB) — Admin only',
        security: cookieAuthSecurity,
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: z.object({
                file: z.string().meta({ format: 'binary' }),
                newsId: z.string().optional(),
                newsTitle: z.string().optional(),
              }),
            },
          },
        },
        responses: {
          '201': {
            description: 'Image uploaded',
            content: { 'application/json': { schema: uploadFileResponseSchema } },
          },
          '413': {
            description: 'File exceeds 10 MB limit',
            content: { 'application/json': { schema: errorResponseSchema } },
          },
        },
      },
    },
    '/api/uploads/file': {
      post: {
        tags: ['Uploads'],
        summary: 'Upload an image or PDF (JPEG/PNG/WEBP/PDF, max 10 MB) — Admin only',
        security: cookieAuthSecurity,
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: z.object({
                file: z.string().meta({ format: 'binary' }),
                newsId: z.string().optional(),
                newsTitle: z.string().optional(),
              }),
            },
          },
        },
        responses: {
          '201': {
            description: 'File uploaded',
            content: { 'application/json': { schema: uploadFileResponseSchema } },
          },
          '413': {
            description: 'File exceeds 10 MB limit',
            content: { 'application/json': { schema: errorResponseSchema } },
          },
        },
      },
    },

    // --- Media Library ---
    '/api/media': {
      get: {
        tags: ['Media Library'],
        summary: 'List uploaded images & PDFs in Media Library — Admin only',
        security: cookieAuthSecurity,
        requestParams: { query: listMediaSchema.shape.query },
        responses: { '200': { description: 'Paginated media library items' } },
      },
    },
    '/api/media/{id}': {
      patch: {
        tags: ['Media Library'],
        summary: 'Rename media asset title — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: updateMediaSchema.shape.params },
        requestBody: {
          required: true,
          content: { 'application/json': { schema: updateMediaSchema.shape.body } },
        },
        responses: { '200': { description: 'Media asset updated' } },
      },
      delete: {
        tags: ['Media Library'],
        summary: 'Delete media asset — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: mediaIdParamSchema.shape.params },
        responses: {
          '200': { description: 'Media asset deleted' },
          '409': { description: 'Asset is currently used by a banner' },
        },
      },
    },

    // --- Tags ---
    '/api/tags': {
      get: {
        tags: ['Tags'],
        summary: 'List tags',
        requestParams: { query: listTagsSchema.shape.query },
        responses: { '200': { description: 'List of tags' } },
      },
      post: {
        tags: ['Tags'],
        summary: 'Create tag — Admin only',
        security: cookieAuthSecurity,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: createTagSchema.shape.body } },
        },
        responses: { '201': { description: 'Tag created' } },
      },
    },
    '/api/tags/{id}': {
      patch: {
        tags: ['Tags'],
        summary: 'Update tag — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: updateTagSchema.shape.params },
        requestBody: {
          required: true,
          content: { 'application/json': { schema: updateTagSchema.shape.body } },
        },
        responses: { '200': { description: 'Tag updated' } },
      },
      delete: {
        tags: ['Tags'],
        summary: 'Delete tag — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: tagIdParamSchema.shape.params },
        responses: { '200': { description: 'Tag deleted' } },
      },
    },

    // --- Banners ---
    '/api/banners': {
      get: {
        tags: ['Banners'],
        summary: 'List banners',
        requestParams: { query: listBannersSchema.shape.query },
        responses: { '200': { description: 'Ordered list of banners' } },
      },
      post: {
        tags: ['Banners'],
        summary: 'Create banner — Admin only',
        security: cookieAuthSecurity,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: createBannerSchema.shape.body } },
        },
        responses: { '201': { description: 'Banner created' } },
      },
    },
    '/api/banners/reorder': {
      patch: {
        tags: ['Banners'],
        summary: 'Reorder banners (1, 2, 3, ...) — Admin only',
        security: cookieAuthSecurity,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: reorderBannersSchema.shape.body } },
        },
        responses: { '200': { description: 'Banners reordered' } },
      },
    },
    '/api/banners/{id}': {
      patch: {
        tags: ['Banners'],
        summary: 'Update banner — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: updateBannerSchema.shape.params },
        requestBody: {
          required: true,
          content: { 'application/json': { schema: updateBannerSchema.shape.body } },
        },
        responses: { '200': { description: 'Banner updated' } },
      },
      delete: {
        tags: ['Banners'],
        summary: 'Delete banner — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: bannerIdParamSchema.shape.params },
        responses: { '200': { description: 'Banner deleted' } },
      },
    },

    // --- Popups ---
    '/api/popups': {
      get: {
        tags: ['Popups'],
        summary: 'List homepage popup slides ordered 1, 2, ...',
        requestParams: { query: listPopupsSchema.shape.query },
        responses: { '200': { description: 'Ordered list of popup slides' } },
      },
      post: {
        tags: ['Popups'],
        summary: 'Create homepage popup slide from Media Library — Admin only',
        security: cookieAuthSecurity,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: createPopupSchema.shape.body } },
        },
        responses: { '201': { description: 'Popup created' } },
      },
    },
    '/api/popups/available-media': {
      get: {
        tags: ['Popups'],
        summary: 'List IMAGE assets in Media Library NOT yet used by any popup — Admin only',
        security: cookieAuthSecurity,
        requestParams: { query: availablePopupMediaSchema.shape.query },
        responses: { '200': { description: 'Paginated available image assets' } },
      },
    },
    '/api/popups/reorder': {
      patch: {
        tags: ['Popups'],
        summary: 'Reorder popup slides (1, 2, 3, ...) — Admin only',
        security: cookieAuthSecurity,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: reorderPopupsSchema.shape.body } },
        },
        responses: { '200': { description: 'Popups reordered' } },
      },
    },
    '/api/popups/{id}': {
      patch: {
        tags: ['Popups'],
        summary: 'Update popup slide — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: updatePopupSchema.shape.params },
        requestBody: {
          required: true,
          content: { 'application/json': { schema: updatePopupSchema.shape.body } },
        },
        responses: { '200': { description: 'Popup updated' } },
      },
      delete: {
        tags: ['Popups'],
        summary: 'Delete popup slide (auto re-compacts order) — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: popupIdParamSchema.shape.params },
        responses: { '200': { description: 'Popup deleted' } },
      },
    },

    // --- Committee Members ---
    '/api/pages/{slug}': {
      get: {
        tags: ['Pages'],
        summary: 'Get static page content',
        requestParams: { path: pageSlugParamSchema.shape.params },
        responses: {
          '200': { description: 'Page content' },
          '404': { description: 'Page has not been saved yet' },
        },
      },
      patch: {
        tags: ['Pages'],
        summary: 'Create or update static page content — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: pageSlugParamSchema.shape.params },
        requestBody: {
          required: true,
          content: { 'application/json': { schema: updatePageBodySchema } },
        },
        responses: { '200': { description: 'Page saved' } },
      },
    },
    '/api/committee-members': {
      get: {
        tags: ['Committee Members'],
        summary: 'List active committee members ordered by displayOrder',
        requestParams: { query: listCommitteeMembersSchema.shape.query },
        responses: { '200': { description: 'Ordered list of committee members' } },
      },
      post: {
        tags: ['Committee Members'],
        summary: 'Add committee member — Admin only',
        security: cookieAuthSecurity,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: createCommitteeMemberSchema.shape.body } },
        },
        responses: { '201': { description: 'Committee member created' } },
      },
    },
    '/api/committee-members/{id}': {
      patch: {
        tags: ['Committee Members'],
        summary: 'Update committee member — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: updateCommitteeMemberSchema.shape.params },
        requestBody: {
          required: true,
          content: { 'application/json': { schema: updateCommitteeMemberSchema.shape.body } },
        },
        responses: { '200': { description: 'Committee member updated' } },
      },
      delete: {
        tags: ['Committee Members'],
        summary: 'Delete committee member — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: committeeMemberIdParamSchema.shape.params },
        responses: { '200': { description: 'Committee member deleted' } },
      },
    },

    // --- Featured News ---
    '/api/featured-news': {
      get: {
        tags: ['Featured News'],
        summary: 'List featured news (1 = PRIMARY, 2+ = SECONDARY #1, #2, ...)',
        responses: { '200': { description: 'Ordered featured news list' } },
      },
      post: {
        tags: ['Featured News'],
        summary: 'Add a news article to featured list — Admin only',
        security: cookieAuthSecurity,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: addFeaturedNewsSchema.shape.body } },
        },
        responses: {
          '201': { description: 'News added to featured list' },
          '409': { description: 'News already selected as featured' },
        },
      },
    },
    '/api/featured-news/available': {
      get: {
        tags: ['Featured News'],
        summary: 'List published/scheduled news NOT yet selected as featured — Admin only',
        security: cookieAuthSecurity,
        requestParams: { query: availableFeaturedNewsSchema.shape.query },
        responses: { '200': { description: 'Paginated available news to pick from' } },
      },
    },
    '/api/featured-news/reorder': {
      patch: {
        tags: ['Featured News'],
        summary: 'Reorder featured news (index 0 becomes PRIMARY, rest SECONDARY #1, #2, ...) — Admin only',
        security: cookieAuthSecurity,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: reorderFeaturedNewsSchema.shape.body } },
        },
        responses: { '200': { description: 'Featured news reordered' } },
      },
    },
    '/api/featured-news/{id}': {
      delete: {
        tags: ['Featured News'],
        summary: 'Remove a news article from featured list (auto re-compacts order) — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: featuredNewsIdParamSchema.shape.params },
        responses: { '200': { description: 'Removed from featured news' } },
      },
    },

    // --- News ---
    '/api/news': {
      get: {
        tags: ['News'],
        summary: 'List news articles (search, tag filter, pagination)',
        requestParams: { query: listNewsSchema.shape.query },
        responses: { '200': { description: 'Paginated news list' } },
      },
      post: {
        tags: ['News'],
        summary: 'Create news article — Admin only',
        security: cookieAuthSecurity,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: createNewsSchema.shape.body } },
        },
        responses: { '201': { description: 'News article created' } },
      },
    },
    '/api/news/{idOrSlug}': {
      get: {
        tags: ['News'],
        summary: 'Get a news article by numeric ID or slug',
        requestParams: { path: newsIdOrSlugParamSchema.shape.params },
        responses: {
          '200': { description: 'News article details with tags & attachments' },
          '404': {
            description: 'Not found',
            content: { 'application/json': { schema: errorResponseSchema } },
          },
        },
      },
    },
    '/api/news/{id}': {
      patch: {
        tags: ['News'],
        summary: 'Update news article — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: updateNewsSchema.shape.params },
        requestBody: {
          required: true,
          content: { 'application/json': { schema: updateNewsSchema.shape.body } },
        },
        responses: { '200': { description: 'News article updated' } },
      },
      delete: {
        tags: ['News'],
        summary: 'Delete news article — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: newsIdParamSchema.shape.params },
        responses: { '200': { description: 'News article deleted' } },
      },
    },

    // --- Polls ---
    '/api/polls': {
      get: {
        tags: ['Polls'],
        summary: 'List polls (published by default; admin may pass includeDrafts=true)',
        requestParams: { query: listPollsSchema.shape.query },
        responses: { '200': { description: 'Paginated list of polls with options and vote totals' } },
      },
      post: {
        tags: ['Polls'],
        summary: 'Create a poll with options — Admin only',
        security: cookieAuthSecurity,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: createPollSchema.shape.body } },
        },
        responses: { '201': { description: 'Poll created' } },
      },
    },
    '/api/polls/{idOrSlug}': {
      get: {
        tags: ['Polls'],
        summary: 'Get poll detail by numeric ID or slug',
        requestParams: { path: pollIdOrSlugParamSchema.shape.params },
        responses: {
          '200': { description: 'Poll detail with options, status, and vote counts' },
          '404': {
            description: 'Not found',
            content: { 'application/json': { schema: errorResponseSchema } },
          },
        },
      },
    },
    '/api/polls/{id}': {
      patch: {
        tags: ['Polls'],
        summary: 'Update poll metadata or replace options — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: updatePollSchema.shape.params },
        requestBody: {
          required: true,
          content: { 'application/json': { schema: updatePollSchema.shape.body } },
        },
        responses: { '200': { description: 'Poll updated' } },
      },
      delete: {
        tags: ['Polls'],
        summary: 'Delete poll — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: pollIdParamSchema.shape.params },
        responses: { '200': { description: 'Poll deleted' } },
      },
    },
    '/api/polls/{id}/vote': {
      post: {
        tags: ['Polls'],
        summary: 'Submit a public vote (no login required, 1 vote per phone per poll)',
        requestParams: { path: submitVoteSchema.shape.params },
        requestBody: {
          required: true,
          content: { 'application/json': { schema: submitVoteSchema.shape.body } },
        },
        responses: {
          '201': { description: 'Vote recorded' },
          '400': {
            description: 'Poll not open or invalid option',
            content: { 'application/json': { schema: errorResponseSchema } },
          },
          '409': {
            description: 'Phone number already voted in this poll',
            content: { 'application/json': { schema: errorResponseSchema } },
          },
        },
      },
    },
    '/api/polls/{id}/votes': {
      get: {
        tags: ['Polls'],
        summary: 'List all submitted voter records for a poll — Admin only',
        security: cookieAuthSecurity,
        requestParams: { path: pollIdParamSchema.shape.params },
        responses: { '200': { description: 'List of voter submissions' } },
      },
    },
  },
});

export function setupOpenApi(app: Express): void {
  app.get('/openapi.json', (_req, res) => {
    res.json(openApiDocument);
  });

  app.use(
    '/docs',
    Scalar({
      url: '/openapi.json',
      theme: 'default',
    })
  );
}

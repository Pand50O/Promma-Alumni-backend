import { z } from 'zod';
import { AttachmentType, NewsStatus } from '../../../generated/prisma/enums';

const attachmentInputSchema = z.object({
  fileType: z.nativeEnum(AttachmentType),
  fileUrl: z.string().trim().min(1).max(500),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(100),
  fileSize: z.number().int().positive().max(10 * 1024 * 1024),
  displayOrder: z.number().int().default(0),
});

export const listNewsSchema = z.object({
  query: z.object({
    q: z.string().trim().optional(),
    tags: z.string().trim().optional(),
    status: z.nativeEnum(NewsStatus).optional(),
    includeUnpublished: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    excludeFeatured: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(12),
    order: z.enum(['asc', 'desc']).default('desc'),
  }),
});

export const createNewsSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(1).max(200),
      slug: z.string().trim().min(1).max(220).optional(),
      summary: z.string().trim().max(500).nullable().optional(),
      body: z.string().min(1),
      coverImageUrl: z.string().trim().max(500).nullable().optional(),
      status: z.nativeEnum(NewsStatus).default(NewsStatus.PUBLISHED),
      publishedAt: z.string().datetime().nullable().optional(),
      tagIds: z.array(z.number().int().positive()).default([]),
      attachments: z.array(attachmentInputSchema).default([]),
    })
    .refine(
      (data) => data.status !== NewsStatus.SCHEDULED || Boolean(data.publishedAt),
      {
        message: 'publishedAt is required when status is SCHEDULED',
        path: ['publishedAt'],
      }
    ),
});

export const updateNewsSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  body: z
    .object({
      title: z.string().trim().min(1).max(200).optional(),
      slug: z.string().trim().min(1).max(220).optional(),
      summary: z.string().trim().max(500).nullable().optional(),
      body: z.string().min(1).optional(),
      coverImageUrl: z.string().trim().max(500).nullable().optional(),
      status: z.nativeEnum(NewsStatus).optional(),
      publishedAt: z.string().datetime().nullable().optional(),
      tagIds: z.array(z.number().int().positive()).optional(),
      attachments: z.array(attachmentInputSchema).optional(),
    })
    .refine(
      (data) => data.status !== NewsStatus.SCHEDULED || Boolean(data.publishedAt),
      {
        message: 'publishedAt is required when status is SCHEDULED',
        path: ['publishedAt'],
      }
    ),
});

export const newsIdParamSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
});

export const newsIdOrSlugParamSchema = z.object({
  params: z.object({
    idOrSlug: z.string().trim().min(1),
  }),
});

export type ListNewsQuery = z.infer<typeof listNewsSchema>['query'];
export type CreateNewsInput = z.infer<typeof createNewsSchema>['body'];
export type UpdateNewsInput = z.infer<typeof updateNewsSchema>['body'];

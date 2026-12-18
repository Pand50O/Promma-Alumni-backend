import { z } from 'zod';
import { AttachmentType } from '../../../generated/prisma/enums';

export const listMediaSchema = z.object({
  query: z.object({
    q: z.string().trim().optional(),
    fileType: z.nativeEnum(AttachmentType).optional(),
    newsId: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(24),
  }),
});

export const updateMediaSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  body: z.object({
    title: z.string().trim().min(1).max(255),
  }),
});

export const mediaIdParamSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
});

export type ListMediaQuery = z.infer<typeof listMediaSchema>['query'];
export type UpdateMediaInput = z.infer<typeof updateMediaSchema>['body'];

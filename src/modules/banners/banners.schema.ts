import { z } from 'zod';

const urlOrUploadPath = z.string().trim().min(1).max(500);

export const listBannersSchema = z.object({
  query: z.object({
    includeInactive: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  }),
});

export const createBannerSchema = z.object({
  body: z.object({
    title: z.string().trim().min(1).max(200),
    subtitle: z.string().trim().max(300).nullable().optional(),
    mediaId: z.number().int().positive(),
    linkUrl: urlOrUploadPath.nullable().optional(),
    newsId: z.number().int().positive().nullable().optional(),
    displayOrder: z.number().int().min(1).optional(),
    isActive: z.boolean().default(true),
  }),
});

export const updateBannerSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  body: z.object({
    title: z.string().trim().min(1).max(200).optional(),
    subtitle: z.string().trim().max(300).nullable().optional(),
    mediaId: z.number().int().positive().optional(),
    linkUrl: urlOrUploadPath.nullable().optional(),
    newsId: z.number().int().positive().nullable().optional(),
    displayOrder: z.number().int().min(1).optional(),
    isActive: z.boolean().optional(),
  }),
});

export const reorderBannersSchema = z.object({
  body: z.object({
    orderedIds: z.array(z.number().int().positive()).min(1),
  }),
});

export const bannerIdParamSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
});

export type CreateBannerInput = z.infer<typeof createBannerSchema>['body'];
export type UpdateBannerInput = z.infer<typeof updateBannerSchema>['body'];
export type ReorderBannersInput = z.infer<typeof reorderBannersSchema>['body'];

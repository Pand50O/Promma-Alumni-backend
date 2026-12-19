import { z } from 'zod';

const urlOrUploadPath = z.string().trim().min(1).max(500);

export const listPopupsSchema = z.object({
  query: z.object({
    includeInactive: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  }),
});

export const availablePopupMediaSchema = z.object({
  query: z.object({
    q: z.string().trim().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(24),
  }),
});

export const createPopupSchema = z.object({
  body: z.object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(500).nullable().optional(),
    mediaId: z.number().int().positive(),
    linkUrl: urlOrUploadPath.nullable().optional(),
    displayOrder: z.number().int().min(1).optional(),
    isActive: z.boolean().default(true),
  }),
});

export const updatePopupSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  body: z.object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    mediaId: z.number().int().positive().optional(),
    linkUrl: urlOrUploadPath.nullable().optional(),
    displayOrder: z.number().int().min(1).optional(),
    isActive: z.boolean().optional(),
  }),
});

export const reorderPopupsSchema = z.object({
  body: z.object({
    orderedIds: z.array(z.number().int().positive()).min(1),
  }),
});

export const popupIdParamSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
});

export type AvailablePopupMediaQuery = z.infer<typeof availablePopupMediaSchema>['query'];
export type CreatePopupInput = z.infer<typeof createPopupSchema>['body'];
export type UpdatePopupInput = z.infer<typeof updatePopupSchema>['body'];
export type ReorderPopupsInput = z.infer<typeof reorderPopupsSchema>['body'];

import { z } from 'zod';

export const availableFeaturedNewsSchema = z.object({
  query: z.object({
    q: z.string().trim().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
});

export const addFeaturedNewsSchema = z.object({
  body: z
    .object({
      newsId: z.number().int().positive().optional(),
      pollId: z.number().int().positive().optional(),
      displayOrder: z.number().int().min(1).optional(),
    })
    .refine((d) => Boolean(d.newsId) !== Boolean(d.pollId), {
      message: 'Provide exactly one of newsId or pollId',
    }),
});

export const reorderFeaturedNewsSchema = z.object({
  body: z.object({
    orderedIds: z.array(z.number().int().positive()).min(1),
  }),
});

export const featuredNewsIdParamSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
});

export type AvailableFeaturedNewsQuery = z.infer<typeof availableFeaturedNewsSchema>['query'];
export type AddFeaturedNewsInput = z.infer<typeof addFeaturedNewsSchema>['body'];
export type ReorderFeaturedNewsInput = z.infer<typeof reorderFeaturedNewsSchema>['body'];

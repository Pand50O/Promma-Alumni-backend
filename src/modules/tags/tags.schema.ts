import { z } from 'zod';
import { TagScope } from '../../../generated/prisma/enums';

export const listTagsSchema = z.object({
  query: z.object({
    scope: z.nativeEnum(TagScope).optional(),
  }),
});

export const createTagSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).max(50),
    slug: z.string().trim().min(1).max(60).optional(),
    color: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a 6-digit hex code like #1E40AF')
      .default('#1E40AF'),
    scope: z.nativeEnum(TagScope).default(TagScope.BOTH),
  }),
});

export const updateTagSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  body: z.object({
    name: z.string().trim().min(1).max(50).optional(),
    slug: z.string().trim().min(1).max(60).optional(),
    color: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a 6-digit hex code like #1E40AF')
      .optional(),
    scope: z.nativeEnum(TagScope).optional(),
  }),
});

export const tagIdParamSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
});

export type CreateTagInput = z.infer<typeof createTagSchema>['body'];
export type UpdateTagInput = z.infer<typeof updateTagSchema>['body'];

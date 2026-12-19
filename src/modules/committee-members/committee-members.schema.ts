import { z } from 'zod';

const urlOrUploadPath = z.string().trim().min(1).max(500);

export const listCommitteeMembersSchema = z.object({
  query: z.object({
    includeInactive: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  }),
});

export const createCommitteeMemberSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).max(100),
    position: z.string().trim().min(1).max(100),
    generation: z.string().trim().max(100).nullable().optional(),
    imageUrl: urlOrUploadPath.nullable().optional(),
    bio: z.string().trim().max(2000).nullable().optional(),
    displayOrder: z.number().int().min(1).optional(),
    isActive: z.boolean().default(true),
  }),
});

export const updateCommitteeMemberSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  body: z.object({
    name: z.string().trim().min(1).max(100).optional(),
    position: z.string().trim().min(1).max(100).optional(),
    generation: z.string().trim().max(100).nullable().optional(),
    imageUrl: urlOrUploadPath.nullable().optional(),
    bio: z.string().trim().max(2000).nullable().optional(),
    displayOrder: z.number().int().min(1).optional(),
    isActive: z.boolean().optional(),
  }),
});

export const committeeMemberIdParamSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
});

export type CreateCommitteeMemberInput = z.infer<typeof createCommitteeMemberSchema>['body'];
export type UpdateCommitteeMemberInput = z.infer<typeof updateCommitteeMemberSchema>['body'];

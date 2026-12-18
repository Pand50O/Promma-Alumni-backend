import { z } from 'zod';
import { UserRole } from '../../../generated/prisma/enums';

export const listAdminUsersSchema = z.object({
  query: z.object({
    q: z.string().trim().optional(),
    role: z.nativeEnum(UserRole).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
});

export const createAdminUserSchema = z.object({
  body: z.object({
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(50, 'Username must be at most 50 characters')
      .regex(/^[a-zA-Z0-9_-]+$/, 'Username may only contain letters, numbers, _ and -'),
    password: z.string().min(6, 'Password must be at least 6 characters').max(100),
    displayName: z.string().trim().min(1).max(100).nullable().optional(),
    role: z.nativeEnum(UserRole).default(UserRole.USER),
    isActive: z.boolean().default(true),
  }),
});

export const updateAdminUserSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  body: z.object({
    displayName: z.string().trim().min(1).max(100).nullable().optional(),
    password: z.string().min(6).max(100).optional(),
    role: z.nativeEnum(UserRole).optional(),
    isActive: z.boolean().optional(),
  }),
});

export const adminUserIdParamSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
});

export type ListAdminUsersQuery = z.infer<typeof listAdminUsersSchema>['query'];
export type CreateAdminUserInput = z.infer<typeof createAdminUserSchema>['body'];
export type UpdateAdminUserInput = z.infer<typeof updateAdminUserSchema>['body'];

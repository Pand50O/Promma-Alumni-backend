import { z } from 'zod';
import { PollStatus } from '../../../generated/prisma/enums';

const pollOptionInputSchema = z.object({
  label: z.string().trim().min(1, 'Option label is required').max(200),
  description: z.string().trim().max(500).nullable().optional(),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  displayOrder: z.number().int().min(1).optional(),
});

export const listPollsSchema = z.object({
  query: z.object({
    includeDrafts: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    status: z.nativeEnum(PollStatus).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
});

export const pollIdOrSlugParamSchema = z.object({
  params: z.object({
    idOrSlug: z.string().trim().min(1),
  }),
});

export const pollIdParamSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
});

export const createPollSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(1).max(200),
      slug: z.string().trim().min(1).max(220).optional(),
      description: z.string().trim().nullable().optional(),
      startsAt: z.string().datetime(),
      endsAt: z.string().datetime(),
      status: z.nativeEnum(PollStatus).default(PollStatus.PUBLISHED),
      showResultsPublic: z.boolean().default(true),
      newsId: z.number().int().positive().nullable().optional(),
      options: z.array(pollOptionInputSchema).min(2, 'Poll must have at least 2 options'),
    })
    .refine((d) => new Date(d.endsAt).getTime() > new Date(d.startsAt).getTime(), {
      message: 'endsAt must be after startsAt',
      path: ['endsAt'],
    }),
});

export const updatePollSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  body: z.object({
    title: z.string().trim().min(1).max(200).optional(),
    slug: z.string().trim().min(1).max(220).optional(),
    description: z.string().trim().nullable().optional(),
    startsAt: z.string().datetime().optional(),
    endsAt: z.string().datetime().optional(),
    status: z.nativeEnum(PollStatus).optional(),
    showResultsPublic: z.boolean().optional(),
    newsId: z.number().int().positive().nullable().optional(),
    options: z.array(pollOptionInputSchema).min(2).optional(),
  }),
});

export const submitVoteSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  body: z.object({
    optionId: z.number().int().positive('Please select an option'),
    firstName: z.string().trim().min(1, 'กรุณากรอกชื่อ').max(100),
    lastName: z.string().trim().min(1, 'กรุณากรอกนามสกุล').max(100),
    generation: z.string().trim().min(1, 'กรุณากรอกรุ่น').max(50),
    phone: z
      .string()
      .trim()
      .transform((val) => val.replace(/[\s-]/g, ''))
      .refine((val) => /^0\d{8,9}$/.test(val), {
        message: 'กรุณากรอกเบอร์โทรศัพท์ที่ถูกต้อง (9–10 หลัก ขึ้นต้นด้วย 0)',
      }),
  }),
});

export type ListPollsQuery = z.infer<typeof listPollsSchema>['query'];
export type CreatePollInput = z.infer<typeof createPollSchema>['body'];
export type UpdatePollInput = z.infer<typeof updatePollSchema>['body'];
export type SubmitVoteInput = z.infer<typeof submitVoteSchema>['body'];

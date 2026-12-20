import sanitizeHtml from 'sanitize-html';
import { z } from 'zod';

const urlOrUploadPath = z.string().trim().min(1).max(500);

export const MAX_STORY_LENGTH = 1500;

/** เก็บเฉพาะย่อหน้า ตัวหนา ตัวเอียง และขึ้นบรรทัด เพื่อกันสคริปต์แฝงในหน้าเว็บสาธารณะ */
const storyHtml = z
  .string()
  .max(20000)
  .transform((html) =>
    sanitizeHtml(html, { allowedTags: ['p', 'strong', 'em', 'br'], allowedAttributes: {} })
  )
  .refine(
    (html) => {
      const text = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
        .replace(/&(amp|lt|gt|quot);/g, '_')
        .trim();
      return text.length > 0 && text.length <= MAX_STORY_LENGTH;
    },
    { message: `Story text must be 1-${MAX_STORY_LENGTH} characters` }
  );

const aboutMetadata = z.object({
  events: z
    .array(
      z.object({
        year: z.string().regex(/^\d{4}$/, 'Year must be 4 digits'),
        title: z.string().trim().min(1).max(200),
        html: storyHtml,
        imageUrl: urlOrUploadPath.nullable(),
      })
    )
    .max(50),
});

// รองรับเฉพาะ about ก่อน (members / contacts ยังไม่ได้ทำ)
const pageParams = z.object({ slug: z.literal('about') });

export const pageSlugParamSchema = z.object({
  params: pageParams,
});

export const updatePageSchema = z.object({
  params: pageParams,
  body: z.object({
    title: z.string().trim().min(1).max(200).optional(),
    bannerImageUrl: urlOrUploadPath.nullable().optional(),
    content: z.string().max(20000).nullable().optional(),
    metadata: aboutMetadata.optional(),
  }),
});

export type UpdatePageInput = z.infer<typeof updatePageSchema>['body'];

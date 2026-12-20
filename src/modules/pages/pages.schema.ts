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

/** รับเฉพาะที่อยู่เว็บ (ใส่หรือไม่ใส่ http/https ก็ได้) เพื่อกันลิงก์ javascript: ในหน้าสาธารณะ */
const webAddress = z
  .string()
  .trim()
  .max(500)
  .regex(/^$|^(https?:\/\/)?[\w-]+(\.[\w-]+)+([/?#]\S*)?$/i, 'Link must be a web address');

const contactChannel = z
  .object({
    id: z.string().trim().min(1).max(50),
    name: z.string().trim().min(1).max(100),
    url: webAddress,
    enabled: z.boolean(),
  })
  .refine((channel) => !channel.enabled || channel.url !== '', {
    message: 'An enabled channel needs a link',
    path: ['url'],
  });

const contactsMetadata = z.object({
  name: z.string().trim().min(1).max(200),
  address: z.string().trim().min(1).max(500),
  phone: z.string().trim().min(1).max(50),
  email: z.string().trim().max(200).email(),
  hours: z.string().trim().max(200),
  fax: z.string().trim().max(50),
  channels: z.array(contactChannel).max(20),
  mapEmbedUrl: z
    .string()
    .trim()
    .max(2000)
    .refine(
      (url) => url === '' || url.startsWith('https://www.google.com/maps/embed'),
      'Map link must be a Google Maps embed URL'
    ),
});

const pageParams = z.object({ slug: z.enum(['about', 'contacts', 'members']) });

export type PageSlug = z.infer<typeof pageParams>['slug'];

const pageFields = {
  title: z.string().trim().min(1).max(200).optional(),
  bannerImageUrl: urlOrUploadPath.nullable().optional(),
  content: z.string().max(20000).nullable().optional(),
};

const aboutBody = z.object({ ...pageFields, metadata: aboutMetadata.optional() });
const contactsBody = z.object({ ...pageFields, metadata: contactsMetadata.optional() });
// หน้าคณะกรรมการไม่มี metadata รายชื่ออยู่ที่ /api/committee-members
const membersBody = z.object(pageFields);

export const pageSlugParamSchema = z.object({
  params: pageParams,
});

/** แต่ละหน้ามี metadata คนละรูปแบบ จึงเลือก schema ตาม slug */
export const updatePageSchemas = {
  about: z.object({ body: aboutBody }),
  contacts: z.object({ body: contactsBody }),
  members: z.object({ body: membersBody }),
} satisfies Record<PageSlug, z.ZodTypeAny>;

/** ใช้สร้างเอกสาร OpenAPI */
export const updatePageBodySchema = z.union([aboutBody, contactsBody, membersBody]);

export type UpdatePageInput = z.infer<typeof updatePageBodySchema>;

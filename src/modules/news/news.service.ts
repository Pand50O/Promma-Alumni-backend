import type { Prisma } from '../../../generated/prisma/client';
import { NewsStatus } from '../../../generated/prisma/enums';
import { prisma } from '../../config/prisma';
import { AppError, buildPaginationMeta } from '../../utils/response';
import { slugify } from '../../utils/slug';
import type { CreateNewsInput, ListNewsQuery, UpdateNewsInput } from './news.schema';

const newsInclude = {
  author: {
    select: { id: true, username: true, displayName: true },
  },
  tags: {
    include: { tag: true },
  },
  attachments: {
    orderBy: { displayOrder: 'asc' as const },
  },
  featuredNews: {
    select: { id: true, displayOrder: true },
  },
} satisfies Prisma.NewsInclude;

function formatNews<
  T extends {
    tags: Array<{ tag: { id: number; name: string; slug: string; color: string; scope: string } }>;
  },
>(item: T) {
  return {
    ...item,
    tags: item.tags.map((nt) => nt.tag),
  };
}

function buildPublicVisibilityFilter(): Prisma.NewsWhereInput {
  const now = new Date();
  return {
    OR: [
      { status: NewsStatus.PUBLISHED },
      { status: NewsStatus.SCHEDULED, publishedAt: { lte: now } },
    ],
  };
}

export const newsService = {
  async list(query: ListNewsQuery, isAdmin: boolean) {
    const andFilters: Prisma.NewsWhereInput[] = [];

    if (!isAdmin || !query.includeUnpublished) {
      andFilters.push(buildPublicVisibilityFilter());
    } else if (query.status) {
      andFilters.push({ status: query.status });
    }

    if (query.excludeFeatured) {
      andFilters.push({ featuredNews: null });
    }

    if (query.q) {
      andFilters.push({
        OR: [
          { title: { contains: query.q, mode: 'insensitive' } },
          { summary: { contains: query.q, mode: 'insensitive' } },
          { body: { contains: query.q, mode: 'insensitive' } },
        ],
      });
    }

    if (query.tags) {
      const rawTags = query.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      if (rawTags.length > 0) {
        const numericIds = rawTags.filter((t) => /^\d+$/.test(t)).map(Number);
        const slugs = rawTags.filter((t) => !/^\d+$/.test(t));
        andFilters.push({
          tags: {
            some: {
              OR: [
                ...(numericIds.length > 0 ? [{ tagId: { in: numericIds } }] : []),
                ...(slugs.length > 0 ? [{ tag: { slug: { in: slugs } } }] : []),
              ],
            },
          },
        });
      }
    }

    const where: Prisma.NewsWhereInput = andFilters.length > 0 ? { AND: andFilters } : {};
    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      prisma.news.findMany({
        where,
        include: newsInclude,
        orderBy: [{ publishedAt: query.order }, { createdAt: query.order }],
        skip,
        take: query.limit,
      }),
      prisma.news.count({ where }),
    ]);

    return {
      items: items.map(formatNews),
      meta: buildPaginationMeta(query.page, query.limit, total),
    };
  },

  async getByIdOrSlug(idOrSlug: string, isAdmin: boolean) {
    const isNumeric = /^\d+$/.test(idOrSlug);
    const where: Prisma.NewsWhereInput = {
      AND: [
        isNumeric ? { id: Number(idOrSlug) } : { slug: idOrSlug },
        ...(isAdmin ? [] : [buildPublicVisibilityFilter()]),
      ],
    };

    const item = await prisma.news.findFirst({
      where,
      include: newsInclude,
    });

    if (!item) {
      throw new AppError(404, 'NOT_FOUND', 'News article not found');
    }

    return formatNews(item);
  },

  async create(input: CreateNewsInput, authorId: number) {
    const slug = input.slug ? slugify(input.slug) : slugify(input.title, true);

    let publishedAt: Date | null = null;
    if (input.publishedAt) {
      publishedAt = new Date(input.publishedAt);
    } else if (input.status === NewsStatus.PUBLISHED) {
      publishedAt = new Date();
    }

    const created = await prisma.news.create({
      data: {
        title: input.title,
        slug,
        summary: input.summary ?? null,
        body: input.body,
        coverImageUrl: input.coverImageUrl ?? null,
        status: input.status,
        authorId,
        publishedAt,
        tags: {
          create: input.tagIds.map((tagId) => ({ tagId })),
        },
        attachments: {
          create: input.attachments.map((att) => ({
            fileType: att.fileType,
            fileUrl: att.fileUrl,
            fileName: att.fileName,
            mimeType: att.mimeType,
            fileSize: att.fileSize,
            displayOrder: att.displayOrder,
          })),
        },
      },
      include: newsInclude,
    });

    return formatNews(created);
  },

  async update(id: number, input: UpdateNewsInput) {
    const existing = await prisma.news.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'News article not found');
    }

    let nextPublishedAt: Date | null | undefined;
    if (input.publishedAt !== undefined) {
      nextPublishedAt = input.publishedAt ? new Date(input.publishedAt) : null;
    } else if (input.status === NewsStatus.PUBLISHED && !existing.publishedAt) {
      nextPublishedAt = new Date();
    }

    const updated = await prisma.news.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.slug !== undefined ? { slug: slugify(input.slug) } : {}),
        ...(input.summary !== undefined ? { summary: input.summary } : {}),
        ...(input.body !== undefined ? { body: input.body } : {}),
        ...(input.coverImageUrl !== undefined ? { coverImageUrl: input.coverImageUrl } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(nextPublishedAt !== undefined ? { publishedAt: nextPublishedAt } : {}),
        ...(input.tagIds !== undefined
          ? {
              tags: {
                deleteMany: {},
                create: input.tagIds.map((tagId) => ({ tagId })),
              },
            }
          : {}),
        ...(input.attachments !== undefined
          ? {
              attachments: {
                deleteMany: {},
                create: input.attachments.map((att) => ({
                  fileType: att.fileType,
                  fileUrl: att.fileUrl,
                  fileName: att.fileName,
                  mimeType: att.mimeType,
                  fileSize: att.fileSize,
                  displayOrder: att.displayOrder,
                })),
              },
            }
          : {}),
      },
      include: newsInclude,
    });

    return formatNews(updated);
  },

  async remove(id: number) {
    await prisma.news.delete({ where: { id } });
  },
};

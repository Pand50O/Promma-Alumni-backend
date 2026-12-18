import type { Prisma } from '../../../generated/prisma/client';
import { NewsStatus } from '../../../generated/prisma/enums';
import { prisma } from '../../config/prisma';
import { AppError, buildPaginationMeta } from '../../utils/response';
import type {
  AddFeaturedNewsInput,
  AvailableFeaturedNewsQuery,
  ReorderFeaturedNewsInput,
} from './featured-news.schema';

const featuredNewsInclude = {
  news: {
    select: {
      id: true,
      title: true,
      slug: true,
      summary: true,
      coverImageUrl: true,
      status: true,
      publishedAt: true,
      createdAt: true,
    },
  },
} satisfies Prisma.FeaturedNewsInclude;

function formatFeaturedItem<T extends { displayOrder: number }>(item: T) {
  const isPrimary = item.displayOrder === 1;
  return {
    ...item,
    slotType: isPrimary ? ('PRIMARY' as const) : ('SECONDARY' as const),
    secondaryRank: isPrimary ? null : item.displayOrder - 1,
  };
}

export const featuredNewsService = {
  async list(isAdmin: boolean) {
    const now = new Date();
    const items = await prisma.featuredNews.findMany({
      where: isAdmin
        ? undefined
        : {
            news: {
              OR: [
                { status: NewsStatus.PUBLISHED },
                { status: NewsStatus.SCHEDULED, publishedAt: { lte: now } },
              ],
            },
          },
      orderBy: { displayOrder: 'asc' },
      include: featuredNewsInclude,
    });

    return items.map(formatFeaturedItem);
  },

  async listAvailable(query: AvailableFeaturedNewsQuery) {
    const where: Prisma.NewsWhereInput = {
      featuredNews: null,
      status: { in: [NewsStatus.PUBLISHED, NewsStatus.SCHEDULED] },
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' } },
              { summary: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      prisma.news.findMany({
        where,
        select: {
          id: true,
          title: true,
          slug: true,
          summary: true,
          coverImageUrl: true,
          status: true,
          publishedAt: true,
          createdAt: true,
        },
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: query.limit,
      }),
      prisma.news.count({ where }),
    ]);

    return {
      items,
      meta: buildPaginationMeta(query.page, query.limit, total),
    };
  },

  async add(input: AddFeaturedNewsInput) {
    const news = await prisma.news.findUnique({
      where: { id: input.newsId },
      select: { id: true },
    });
    if (!news) {
      throw new AppError(404, 'NOT_FOUND', 'News article not found');
    }

    const existing = await prisma.featuredNews.findUnique({
      where: { newsId: input.newsId },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(409, 'CONFLICT', 'This news article is already selected as featured news');
    }

    let displayOrder = input.displayOrder;
    if (displayOrder === undefined) {
      const maxOrder = await prisma.featuredNews.aggregate({ _max: { displayOrder: true } });
      displayOrder = (maxOrder._max.displayOrder ?? 0) + 1;
    }

    const created = await prisma.featuredNews.create({
      data: {
        newsId: input.newsId,
        displayOrder,
      },
      include: featuredNewsInclude,
    });

    return formatFeaturedItem(created);
  },

  async reorder(input: ReorderFeaturedNewsInput) {
    await prisma.$transaction(
      input.orderedIds.map((id, index) =>
        prisma.featuredNews.update({
          where: { id },
          data: { displayOrder: index + 1 },
        })
      )
    );
    return this.list(true);
  },

  async remove(id: number) {
    await prisma.$transaction(async (tx) => {
      await tx.featuredNews.delete({ where: { id } });

      const remaining = await tx.featuredNews.findMany({
        orderBy: { displayOrder: 'asc' },
        select: { id: true },
      });

      for (let i = 0; i < remaining.length; i++) {
        await tx.featuredNews.update({
          where: { id: remaining[i].id },
          data: { displayOrder: i + 1 },
        });
      }
    });
  },
};

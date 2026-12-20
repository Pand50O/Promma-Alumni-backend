import type { Prisma } from '../../../generated/prisma/client';
import { NewsStatus, PollStatus } from '../../../generated/prisma/enums';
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
      tags: {
        select: {
          tag: {
            select: {
              id: true,
              name: true,
              slug: true,
              color: true,
            },
          },
        },
      },
    },
  },
  poll: {
    select: {
      id: true,
      title: true,
      slug: true,
      description: true,
      status: true,
      startsAt: true,
      endsAt: true,
      createdAt: true,
      options: {
        orderBy: { displayOrder: 'asc' as const },
        take: 1,
        select: {
          imageUrl: true,
        },
      },
    },
  },
} satisfies Prisma.FeaturedNewsInclude;

type FeaturedNewsWithRelations = Prisma.FeaturedNewsGetPayload<{
  include: typeof featuredNewsInclude;
}>;

function formatFeaturedItem(item: FeaturedNewsWithRelations) {
  const isPrimary = item.displayOrder === 1;
  return {
    id: item.id,
    newsId: item.newsId,
    pollId: item.pollId,
    itemType: item.pollId ? ('POLL' as const) : ('NEWS' as const),
    displayOrder: item.displayOrder,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    slotType: isPrimary ? ('PRIMARY' as const) : ('SECONDARY' as const),
    secondaryRank: isPrimary ? null : item.displayOrder - 1,
    news: item.news
      ? {
          id: item.news.id,
          title: item.news.title,
          slug: item.news.slug,
          summary: item.news.summary,
          coverImageUrl: item.news.coverImageUrl,
          status: item.news.status,
          publishedAt: item.news.publishedAt,
          createdAt: item.news.createdAt,
          tags: item.news.tags.map((nt) => nt.tag),
        }
      : null,
    poll: item.poll
      ? {
          id: item.poll.id,
          title: item.poll.title,
          slug: item.poll.slug,
          description: item.poll.description,
          status: item.poll.status,
          startsAt: item.poll.startsAt,
          endsAt: item.poll.endsAt,
          createdAt: item.poll.createdAt,
          coverImageUrl: item.poll.options[0]?.imageUrl ?? null,
        }
      : null,
  };
}

export const featuredNewsService = {
  async list(isAdmin: boolean) {
    const now = new Date();
    const items = await prisma.featuredNews.findMany({
      where: isAdmin
        ? undefined
        : {
            OR: [
              {
                news: {
                  OR: [
                    { status: NewsStatus.PUBLISHED },
                    { status: NewsStatus.SCHEDULED, publishedAt: { lte: now } },
                  ],
                },
              },
              {
                poll: {
                  status: { in: [PollStatus.PUBLISHED, PollStatus.CLOSED] },
                },
              },
            ],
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
          tags: {
            select: {
              tag: { select: { id: true, name: true, slug: true, color: true } },
            },
          },
        },
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: query.limit,
      }),
      prisma.news.count({ where }),
    ]);

    return {
      items: items.map((n) => ({
        ...n,
        tags: n.tags.map((nt) => nt.tag),
      })),
      meta: buildPaginationMeta(query.page, query.limit, total),
    };
  },

  async add(input: AddFeaturedNewsInput) {
    if (input.newsId) {
      const news = await prisma.news.findUnique({
        where: { id: input.newsId },
        select: { id: true },
      });
      if (!news) {
        throw new AppError(404, 'NOT_FOUND', 'ไม่พบข่าวสารที่เลือก');
      }

      const existing = await prisma.featuredNews.findUnique({
        where: { newsId: input.newsId },
        select: { id: true },
      });
      if (existing) {
        throw new AppError(409, 'CONFLICT', 'ข่าวนี้ถูกเลือกเป็นข่าวเด่น/ข่าวรองแล้ว');
      }
    } else if (input.pollId) {
      const poll = await prisma.poll.findUnique({
        where: { id: input.pollId },
        select: { id: true },
      });
      if (!poll) {
        throw new AppError(404, 'NOT_FOUND', 'ไม่พบกิจกรรมโหวตที่เลือก');
      }

      const existing = await prisma.featuredNews.findUnique({
        where: { pollId: input.pollId },
        select: { id: true },
      });
      if (existing) {
        throw new AppError(409, 'CONFLICT', 'กิจกรรมโหวตนี้ถูกเลือกเป็นข่าวเด่น/ข่าวรองแล้ว');
      }
    }

    let displayOrder = input.displayOrder;
    if (displayOrder === undefined) {
      const maxOrder = await prisma.featuredNews.aggregate({ _max: { displayOrder: true } });
      displayOrder = (maxOrder._max.displayOrder ?? 0) + 1;
    }

    const created = await prisma.featuredNews.create({
      data: {
        newsId: input.newsId ?? null,
        pollId: input.pollId ?? null,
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

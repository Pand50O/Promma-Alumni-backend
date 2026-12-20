import type { Prisma } from '../../../generated/prisma/client';
import { PollStatus } from '../../../generated/prisma/enums';
import { prisma } from '../../config/prisma';
import { AppError, buildPaginationMeta } from '../../utils/response';
import { slugify } from '../../utils/slug';
import type {
  CreatePollInput,
  ListPollsQuery,
  SubmitVoteInput,
  UpdatePollInput,
} from './polls.schema';

const pollInclude = {
  options: {
    orderBy: { displayOrder: 'asc' as const },
    include: {
      _count: { select: { votes: true } },
    },
  },
  _count: { select: { votes: true } },
} satisfies Prisma.PollInclude;

type PollWithCounts = Prisma.PollGetPayload<{ include: typeof pollInclude }>;

function formatPoll(poll: PollWithCounts, includeCounts: boolean) {
  const now = Date.now();
  const startsAtMs = poll.startsAt.getTime();
  const endsAtMs = poll.endsAt.getTime();
  const isOpen =
    poll.status === PollStatus.PUBLISHED && now >= startsAtMs && now <= endsAtMs;
  const totalVotes = poll._count.votes;

  return {
    id: poll.id,
    title: poll.title,
    slug: poll.slug,
    description: poll.description,
    startsAt: poll.startsAt,
    endsAt: poll.endsAt,
    status: poll.status,
    showResultsPublic: poll.showResultsPublic,
    newsId: poll.newsId,
    isOpen,
    totalVotes: includeCounts ? totalVotes : null,
    createdAt: poll.createdAt,
    updatedAt: poll.updatedAt,
    options: poll.options.map((opt) => {
      const voteCount = opt._count.votes;
      const percentage = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 1000) / 10 : 0;
      return {
        id: opt.id,
        label: opt.label,
        description: opt.description,
        imageUrl: opt.imageUrl,
        displayOrder: opt.displayOrder,
        voteCount: includeCounts ? voteCount : null,
        percentage: includeCounts ? percentage : null,
      };
    }),
  };
}

export const pollsService = {
  async list(query: ListPollsQuery, isAdmin: boolean) {
    const where: Prisma.PollWhereInput = {};
    if (!isAdmin || !query.includeDrafts) {
      where.status = { in: [PollStatus.PUBLISHED, PollStatus.CLOSED] };
    } else if (query.status) {
      where.status = query.status;
    }

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      prisma.poll.findMany({
        where,
        include: pollInclude,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      prisma.poll.count({ where }),
    ]);

    return {
      items: items.map((p) => formatPoll(p, isAdmin || p.showResultsPublic)),
      meta: buildPaginationMeta(query.page, query.limit, total),
    };
  },

  async getByIdOrSlug(idOrSlug: string, isAdmin: boolean) {
    const isNumeric = /^\d+$/.test(idOrSlug);
    const poll = await prisma.poll.findFirst({
      where: {
        ...(isNumeric ? { id: Number(idOrSlug) } : { slug: idOrSlug }),
        ...(isAdmin ? {} : { status: { in: [PollStatus.PUBLISHED, PollStatus.CLOSED] } }),
      },
      include: pollInclude,
    });

    if (!poll) {
      throw new AppError(404, 'NOT_FOUND', 'Poll not found');
    }

    return formatPoll(poll, isAdmin || poll.showResultsPublic);
  },

  async create(input: CreatePollInput, authorId: number) {
    const slug = input.slug ? slugify(input.slug) : slugify(input.title, true);

    const created = await prisma.poll.create({
      data: {
        title: input.title,
        slug,
        description: input.description ?? null,
        startsAt: new Date(input.startsAt),
        endsAt: new Date(input.endsAt),
        status: input.status,
        showResultsPublic: input.showResultsPublic,
        newsId: input.newsId ?? null,
        authorId,
        options: {
          create: input.options.map((opt, idx) => ({
            label: opt.label,
            description: opt.description ?? null,
            imageUrl: opt.imageUrl ?? null,
            displayOrder: opt.displayOrder ?? idx + 1,
          })),
        },
      },
      include: pollInclude,
    });

    return formatPoll(created, true);
  },

  async update(id: number, input: UpdatePollInput) {
    const existing = await prisma.poll.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Poll not found');
    }

    const updated = await prisma.poll.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.slug !== undefined ? { slug: slugify(input.slug) } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.startsAt !== undefined ? { startsAt: new Date(input.startsAt) } : {}),
        ...(input.endsAt !== undefined ? { endsAt: new Date(input.endsAt) } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.showResultsPublic !== undefined
          ? { showResultsPublic: input.showResultsPublic }
          : {}),
        ...(input.newsId !== undefined ? { newsId: input.newsId } : {}),
        ...(input.options !== undefined
          ? {
              options: {
                deleteMany: {},
                create: input.options.map((opt, idx) => ({
                  label: opt.label,
                  description: opt.description ?? null,
                  imageUrl: opt.imageUrl ?? null,
                  displayOrder: opt.displayOrder ?? idx + 1,
                })),
              },
            }
          : {}),
      },
      include: pollInclude,
    });

    return formatPoll(updated, true);
  },

  async remove(id: number) {
    await prisma.poll.delete({ where: { id } });
  },

  async vote(pollId: number, input: SubmitVoteInput) {
    return prisma.$transaction(async (tx) => {
      const poll = await tx.poll.findUnique({
        where: { id: pollId },
        include: { options: { select: { id: true } } },
      });

      if (!poll) {
        throw new AppError(404, 'NOT_FOUND', 'ไม่พบหัวข้อโหวตนี้');
      }

      const now = new Date();
      if (poll.status !== PollStatus.PUBLISHED || now < poll.startsAt || now > poll.endsAt) {
        throw new AppError(403, 'POLL_CLOSED', 'หัวข้อโหวตนี้ปิดรับการลงคะแนนแล้ว');
      }

      const validOption = poll.options.some((o) => o.id === input.optionId);
      if (!validOption) {
        throw new AppError(400, 'VALIDATION_ERROR', 'ตัวเลือกที่เลือกไม่ถูกต้อง');
      }

      const normalizedFirstName = input.firstName.trim().replace(/\s+/g, ' ');
      const normalizedLastName = input.lastName.trim().replace(/\s+/g, ' ');
      const normalizedGeneration = input.generation.trim().replace(/\s+/g, ' ');

      const [existingByPhone, existingByName] = await Promise.all([
        tx.pollVote.findUnique({
          where: { pollId_phone: { pollId, phone: input.phone } },
          select: { id: true },
        }),
        tx.pollVote.findFirst({
          where: {
            pollId,
            firstName: { equals: normalizedFirstName, mode: 'insensitive' },
            lastName: { equals: normalizedLastName, mode: 'insensitive' },
          },
          select: { id: true },
        }),
      ]);

      if (existingByPhone) {
        throw new AppError(
          409,
          'ALREADY_VOTED',
          'เบอร์โทรศัพท์นี้ได้ส่งคำตอบในหัวข้อโหวตนี้ไปแล้ว (1 คน ต่อ 1 เสียง)'
        );
      }

      if (existingByName) {
        throw new AppError(
          409,
          'ALREADY_VOTED_NAME',
          'ชื่อ-นามสกุลนี้ได้ส่งคำตอบในหัวข้อโหวตนี้ไปแล้ว (1 คน ต่อ 1 เสียง)'
        );
      }

      await tx.pollVote.create({
        data: {
          pollId,
          optionId: input.optionId,
          firstName: normalizedFirstName,
          lastName: normalizedLastName,
          generation: normalizedGeneration,
          phone: input.phone,
        },
      });

      const refreshed = await tx.poll.findUniqueOrThrow({
        where: { id: pollId },
        include: pollInclude,
      });

      return formatPoll(refreshed, refreshed.showResultsPublic);
    });
  },

  async listVotes(pollId: number) {
    const poll = await prisma.poll.findUnique({ where: { id: pollId }, select: { id: true } });
    if (!poll) {
      throw new AppError(404, 'NOT_FOUND', 'Poll not found');
    }

    return prisma.pollVote.findMany({
      where: { pollId },
      orderBy: { createdAt: 'desc' },
      include: {
        option: { select: { id: true, label: true, displayOrder: true } },
      },
    });
  },
};

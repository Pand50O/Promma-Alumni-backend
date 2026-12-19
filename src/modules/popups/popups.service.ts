import type { Prisma } from '../../../generated/prisma/client';
import { AttachmentType } from '../../../generated/prisma/enums';
import { prisma } from '../../config/prisma';
import { AppError, buildPaginationMeta } from '../../utils/response';
import type {
  AvailablePopupMediaQuery,
  CreatePopupInput,
  ReorderPopupsInput,
  UpdatePopupInput,
} from './popups.schema';

const popupInclude = {
  media: {
    select: { id: true, title: true, fileUrl: true, fileType: true, mimeType: true },
  },
} as const;

async function ensureImageMedia(mediaId: number) {
  const asset = await prisma.mediaAsset.findUnique({
    where: { id: mediaId },
    select: { id: true, fileType: true },
  });
  if (!asset) {
    throw new AppError(404, 'NOT_FOUND', 'Selected media asset not found');
  }
  if (asset.fileType !== AttachmentType.IMAGE) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Popup media must be an IMAGE asset');
  }
}

export const popupsService = {
  async list(includeInactive = false) {
    return prisma.popup.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
      include: popupInclude,
    });
  },

  async listAvailableMedia(query: AvailablePopupMediaQuery) {
    const where: Prisma.MediaAssetWhereInput = {
      fileType: AttachmentType.IMAGE,
      popups: { none: {} },
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' } },
              { originalFileName: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      prisma.mediaAsset.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        select: {
          id: true,
          title: true,
          fileUrl: true,
          originalFileName: true,
          mimeType: true,
          fileSize: true,
          createdAt: true,
        },
      }),
      prisma.mediaAsset.count({ where }),
    ]);

    return {
      items,
      meta: buildPaginationMeta(query.page, query.limit, total),
    };
  },

  async create(input: CreatePopupInput) {
    await ensureImageMedia(input.mediaId);

    let displayOrder = input.displayOrder;
    if (displayOrder === undefined) {
      const maxOrder = await prisma.popup.aggregate({ _max: { displayOrder: true } });
      displayOrder = (maxOrder._max.displayOrder ?? 0) + 1;
    }

    return prisma.popup.create({
      data: {
        title: input.title,
        description: input.description ?? null,
        mediaId: input.mediaId,
        linkUrl: input.linkUrl ?? null,
        displayOrder,
        isActive: input.isActive,
      },
      include: popupInclude,
    });
  },

  async update(id: number, input: UpdatePopupInput) {
    if (input.mediaId !== undefined) {
      await ensureImageMedia(input.mediaId);
    }

    return prisma.popup.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.mediaId !== undefined ? { mediaId: input.mediaId } : {}),
        ...(input.linkUrl !== undefined ? { linkUrl: input.linkUrl } : {}),
        ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      include: popupInclude,
    });
  },

  async reorder(input: ReorderPopupsInput) {
    await prisma.$transaction(
      input.orderedIds.map((id, index) =>
        prisma.popup.update({
          where: { id },
          data: { displayOrder: index + 1 },
        })
      )
    );
    return this.list(true);
  },

  async remove(id: number) {
    await prisma.$transaction(async (tx) => {
      await tx.popup.delete({ where: { id } });

      const remaining = await tx.popup.findMany({
        orderBy: { displayOrder: 'asc' },
        select: { id: true },
      });

      for (let i = 0; i < remaining.length; i++) {
        await tx.popup.update({
          where: { id: remaining[i].id },
          data: { displayOrder: i + 1 },
        });
      }
    });
  },
};

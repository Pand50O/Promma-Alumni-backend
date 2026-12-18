import { AttachmentType } from '../../../generated/prisma/enums';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/response';
import type {
  CreateBannerInput,
  ReorderBannersInput,
  UpdateBannerInput,
} from './banners.schema';

const bannerInclude = {
  media: {
    select: { id: true, title: true, fileUrl: true, fileType: true, mimeType: true },
  },
  news: {
    select: { id: true, title: true, slug: true },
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
    throw new AppError(400, 'VALIDATION_ERROR', 'Banner media must be an IMAGE asset');
  }
}

export const bannersService = {
  async list(includeInactive = false) {
    return prisma.banner.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
      include: bannerInclude,
    });
  },

  async create(input: CreateBannerInput) {
    await ensureImageMedia(input.mediaId);

    let displayOrder = input.displayOrder;
    if (displayOrder === undefined) {
      const maxOrder = await prisma.banner.aggregate({ _max: { displayOrder: true } });
      displayOrder = (maxOrder._max.displayOrder ?? 0) + 1;
    }

    return prisma.banner.create({
      data: {
        title: input.title,
        subtitle: input.subtitle ?? null,
        mediaId: input.mediaId,
        linkUrl: input.linkUrl ?? null,
        newsId: input.newsId ?? null,
        displayOrder,
        isActive: input.isActive,
      },
      include: bannerInclude,
    });
  },

  async update(id: number, input: UpdateBannerInput) {
    if (input.mediaId !== undefined) {
      await ensureImageMedia(input.mediaId);
    }

    return prisma.banner.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.subtitle !== undefined ? { subtitle: input.subtitle } : {}),
        ...(input.mediaId !== undefined ? { mediaId: input.mediaId } : {}),
        ...(input.linkUrl !== undefined ? { linkUrl: input.linkUrl } : {}),
        ...(input.newsId !== undefined ? { newsId: input.newsId } : {}),
        ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      include: bannerInclude,
    });
  },

  async reorder(input: ReorderBannersInput) {
    await prisma.$transaction(
      input.orderedIds.map((id, index) =>
        prisma.banner.update({
          where: { id },
          data: { displayOrder: index + 1 },
        })
      )
    );
    return this.list(true);
  },

  async remove(id: number) {
    await prisma.banner.delete({ where: { id } });
  },
};

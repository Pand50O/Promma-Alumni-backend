import path from 'node:path';
import type { Prisma } from '../../../generated/prisma/client';
import { AttachmentType } from '../../../generated/prisma/enums';
import { prisma } from '../../config/prisma';
import { AppError, buildPaginationMeta } from '../../utils/response';
import type { ListMediaQuery, UpdateMediaInput } from './media.schema';

interface CreateFromUploadParams {
  file: Express.Multer.File;
  uploadedById?: number;
  newsId?: number;
  newsTitle?: string;
}

export const mediaService = {
  async list(query: ListMediaQuery) {
    const where: Prisma.MediaAssetWhereInput = {
      ...(query.fileType ? { fileType: query.fileType } : {}),
      ...(query.newsId ? { newsId: query.newsId } : {}),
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
        include: {
          news: { select: { id: true, title: true, slug: true } },
        },
      }),
      prisma.mediaAsset.count({ where }),
    ]);

    return {
      items,
      meta: buildPaginationMeta(query.page, query.limit, total),
    };
  },

  async createFromUpload({ file, uploadedById, newsId, newsTitle }: CreateFromUploadParams) {
    const fileType =
      file.mimetype === 'application/pdf' ? AttachmentType.PDF : AttachmentType.IMAGE;

    let resolvedNewsTitle = newsTitle?.trim() || undefined;
    if (newsId && !resolvedNewsTitle) {
      const news = await prisma.news.findUnique({
        where: { id: newsId },
        select: { title: true },
      });
      if (!news) {
        throw new AppError(404, 'NOT_FOUND', 'Referenced news article not found');
      }
      resolvedNewsTitle = news.title;
    }

    let title: string;
    let sequenceNo: number | null = null;

    if (resolvedNewsTitle) {
      const countWhere: Prisma.MediaAssetWhereInput = newsId
        ? { newsId, fileType }
        : { title: { startsWith: `${resolvedNewsTitle}#` }, fileType };

      const existingCount = await prisma.mediaAsset.count({ where: countWhere });
      sequenceNo = existingCount + 1;
      title = `${resolvedNewsTitle}#${sequenceNo}`;
    } else {
      title = path.parse(file.originalname).name || file.originalname;
    }

    return prisma.mediaAsset.create({
      data: {
        title,
        fileType,
        fileUrl: `/uploads/${file.filename}`,
        originalFileName: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        newsId: newsId ?? null,
        sequenceNo,
        uploadedById: uploadedById ?? null,
      },
    });
  },

  async update(id: number, input: UpdateMediaInput) {
    return prisma.mediaAsset.update({
      where: { id },
      data: { title: input.title },
    });
  },

  async remove(id: number) {
    const [usedByBannerCount, usedByPopupCount] = await Promise.all([
      prisma.banner.count({ where: { mediaId: id } }),
      prisma.popup.count({ where: { mediaId: id } }),
    ]);
    if (usedByBannerCount > 0 || usedByPopupCount > 0) {
      throw new AppError(
        409,
        'CONFLICT',
        'Cannot delete this image because it is currently used by a banner or popup'
      );
    }
    await prisma.mediaAsset.delete({ where: { id } });
  },
};

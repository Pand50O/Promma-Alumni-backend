import fs from 'node:fs/promises';
import path from 'node:path';
import type { Prisma } from '../../../generated/prisma/client';
import { AttachmentType } from '../../../generated/prisma/enums';
import { prisma } from '../../config/prisma';
import { uploadDirectory } from '../../middlewares/upload.middleware';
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
    const asset = await prisma.mediaAsset.findUnique({ where: { id } });
    if (!asset) {
      throw new AppError(404, 'NOT_FOUND', 'ไม่พบไฟล์นี้ในคลังภาพ');
    }

    const [usedByBannerCount, usedByPopupCount, usedInNews, usedInPoll, sitePages] = await Promise.all([
      prisma.banner.count({ where: { mediaId: id } }),
      prisma.popup.count({ where: { mediaId: id } }),
      prisma.news.findMany({
        where: {
          OR: [
            { coverImageUrl: asset.fileUrl },
            { body: { contains: asset.fileUrl } },
            { attachments: { some: { fileUrl: asset.fileUrl } } },
          ],
        },
        select: { id: true, title: true },
        take: 3,
      }),
      prisma.pollOption
        .findFirst({
          where: { imageUrl: asset.fileUrl },
          select: { poll: { select: { title: true } } },
        })
        .catch((err: { code?: string }) => {
          if (err?.code === 'P2021') return null;
          throw err;
        }),
      prisma.sitePage.findMany({ select: { bannerImageUrl: true, metadata: true } }),
    ]);

    if (usedByBannerCount > 0 || usedByPopupCount > 0) {
      throw new AppError(
        409,
        'CONFLICT',
        'ไม่สามารถลบรูปนี้ได้ เนื่องจากกำลังใช้งานอยู่ในแบนเนอร์หรือป๊อปอัป กรุณานำออกก่อนแล้วจึงลบจากคลังภาพ'
      );
    }

    if (usedInNews.length > 0) {
      const titles = usedInNews.map((n) => `"${n.title}"`).join(', ');
      throw new AppError(
        409,
        'CONFLICT',
        `ไม่สามารถลบไฟล์นี้ได้ เนื่องจากกำลังใช้งานอยู่ในข่าว ${titles} กรุณาไปลบรูปหรือไฟล์แนบออกจากข่าวดังกล่าวก่อนแล้วค่อยลบจากคลังภาพ`
      );
    }

    if (usedInPoll) {
      throw new AppError(
        409,
        'CONFLICT',
        `ไม่สามารถลบรูปนี้ได้ เนื่องจากกำลังใช้งานอยู่ในโหวต "${usedInPoll.poll.title}" กรุณาแก้ไขตัวเลือกโหวตก่อนแล้วค่อยลบจากคลังภาพ`
      );
    }

    const usedInPage = sitePages.some(
      (page) =>
        page.bannerImageUrl === asset.fileUrl ||
        JSON.stringify(page.metadata).includes(`"${asset.fileUrl}"`)
    );
    if (usedInPage) {
      throw new AppError(
        409,
        'CONFLICT',
        'ไม่สามารถลบรูปนี้ได้ เนื่องจากกำลังใช้งานอยู่ในหน้าเกี่ยวกับสมาคม กรุณาเปลี่ยนรูปในหน้านั้นก่อนแล้วจึงลบจากคลังภาพ'
      );
    }

    await prisma.mediaAsset.delete({ where: { id } });

    // Remove the physical file from uploads/ directory so it cannot still be served
    if (asset.fileUrl.startsWith('/uploads/')) {
      const safeFileName = path.basename(asset.fileUrl);
      const filePath = path.join(uploadDirectory, safeFileName);
      await fs.unlink(filePath).catch((err: NodeJS.ErrnoException) => {
        if (err.code !== 'ENOENT') {
          console.warn(`Failed to unlink uploaded file ${filePath}:`, err.message);
        }
      });
    }
  },
};

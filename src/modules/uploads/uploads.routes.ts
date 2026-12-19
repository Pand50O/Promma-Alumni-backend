import { Router } from 'express';
import type { Request } from 'express';
import { UserRole } from '../../../generated/prisma/enums';
import { authenticate, requireRole } from '../../middlewares/auth.middleware';
import { uploadFile, uploadImage } from '../../middlewares/upload.middleware';
import { AppError, sendSuccess } from '../../utils/response';
import { mediaService } from '../media/media.service';

const router = Router();

function parseUploadContext(req: Request) {
  const rawNewsId = req.body?.newsId;
  const newsId =
    rawNewsId !== undefined && rawNewsId !== '' && /^\d+$/.test(String(rawNewsId))
      ? Number(rawNewsId)
      : undefined;
  const newsTitle =
    typeof req.body?.newsTitle === 'string' && req.body.newsTitle.trim().length > 0
      ? req.body.newsTitle.trim()
      : undefined;
  return { newsId, newsTitle };
}

router.post(
  '/image',
  authenticate,
  requireRole(UserRole.ADMIN),
  uploadImage.single('file'),
  async (req, res) => {
    if (!req.file) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Image file is required (field name: file)');
    }
    const { newsId, newsTitle } = parseUploadContext(req);
    const asset = await mediaService.createFromUpload({
      file: req.file,
      uploadedById: req.user?.userId,
      newsId,
      newsTitle,
    });
    sendSuccess(
      res,
      {
        id: asset.id,
        title: asset.title,
        sequenceNo: asset.sequenceNo,
        fileType: asset.fileType,
        url: asset.fileUrl,
        fileName: asset.originalFileName,
        mimeType: asset.mimeType,
        size: asset.fileSize,
      },
      201
    );
  }
);

router.post(
  '/file',
  authenticate,
  requireRole(UserRole.ADMIN),
  uploadFile.single('file'),
  async (req, res) => {
    if (!req.file) {
      throw new AppError(400, 'VALIDATION_ERROR', 'File is required (field name: file)');
    }
    const { newsId, newsTitle } = parseUploadContext(req);
    const asset = await mediaService.createFromUpload({
      file: req.file,
      uploadedById: req.user?.userId,
      newsId,
      newsTitle,
    });
    sendSuccess(
      res,
      {
        id: asset.id,
        title: asset.title,
        sequenceNo: asset.sequenceNo,
        fileType: asset.fileType,
        url: asset.fileUrl,
        fileName: asset.originalFileName,
        mimeType: asset.mimeType,
        size: asset.fileSize,
      },
      201
    );
  }
);

export const uploadsRouter = router;

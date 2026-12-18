import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env';
import { AppError } from '../utils/response';

const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ATTACHMENT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

export const uploadDirectory = path.resolve(process.cwd(), env.UPLOAD_DIR);

if (!fs.existsSync(uploadDirectory)) {
  fs.mkdirSync(uploadDirectory, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDirectory);
  },
  filename: (_req, file, cb) => {
    const ext = MIME_TO_EXT[file.mimetype] ?? path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`);
  },
});

const maxFileSizeBytes = env.MAX_FILE_SIZE_MB * 1024 * 1024;

function createUploader(allowedMimes: Set<string>, allowedLabel: string) {
  return multer({
    storage,
    limits: { fileSize: maxFileSizeBytes },
    fileFilter: (_req, file, cb) => {
      if (!allowedMimes.has(file.mimetype)) {
        cb(new AppError(400, 'INVALID_FILE_TYPE', `Allowed file types: ${allowedLabel}`));
        return;
      }
      cb(null, true);
    },
  });
}

export const uploadImage = createUploader(IMAGE_MIME_TYPES, 'JPEG, PNG, WEBP');
export const uploadFile = createUploader(ATTACHMENT_MIME_TYPES, 'JPEG, PNG, WEBP, PDF');

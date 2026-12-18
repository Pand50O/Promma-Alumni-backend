import type { Request, Response } from 'express';
import { UserRole } from '../../../generated/prisma/enums';
import { AppError, sendSuccess } from '../../utils/response';
import type { CreateNewsInput, ListNewsQuery, UpdateNewsInput } from './news.schema';
import { newsService } from './news.service';

export const newsController = {
  async list(req: Request, res: Response) {
    const isAdmin = req.user?.role === UserRole.ADMIN;
    const { items, meta } = await newsService.list(req.query as unknown as ListNewsQuery, isAdmin);
    sendSuccess(res, items, 200, meta);
  },

  async getOne(req: Request, res: Response) {
    const isAdmin = req.user?.role === UserRole.ADMIN;
    const item = await newsService.getByIdOrSlug(String(req.params.idOrSlug), isAdmin);
    sendSuccess(res, item);
  },

  async create(req: Request, res: Response) {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const created = await newsService.create(req.body as CreateNewsInput, req.user.userId);
    sendSuccess(res, created, 201);
  },

  async update(req: Request, res: Response) {
    const id = Number(req.params.id);
    const updated = await newsService.update(id, req.body as UpdateNewsInput);
    sendSuccess(res, updated);
  },

  async remove(req: Request, res: Response) {
    const id = Number(req.params.id);
    await newsService.remove(id);
    sendSuccess(res, { deleted: true });
  },
};

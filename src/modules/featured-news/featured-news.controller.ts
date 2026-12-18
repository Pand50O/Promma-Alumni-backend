import type { Request, Response } from 'express';
import { UserRole } from '../../../generated/prisma/enums';
import { sendSuccess } from '../../utils/response';
import type {
  AddFeaturedNewsInput,
  AvailableFeaturedNewsQuery,
  ReorderFeaturedNewsInput,
} from './featured-news.schema';
import { featuredNewsService } from './featured-news.service';

export const featuredNewsController = {
  async list(req: Request, res: Response) {
    const isAdmin = req.user?.role === UserRole.ADMIN;
    const items = await featuredNewsService.list(isAdmin);
    sendSuccess(res, items);
  },

  async listAvailable(req: Request, res: Response) {
    const { items, meta } = await featuredNewsService.listAvailable(
      req.query as unknown as AvailableFeaturedNewsQuery
    );
    sendSuccess(res, items, 200, meta);
  },

  async add(req: Request, res: Response) {
    const created = await featuredNewsService.add(req.body as AddFeaturedNewsInput);
    sendSuccess(res, created, 201);
  },

  async reorder(req: Request, res: Response) {
    const items = await featuredNewsService.reorder(req.body as ReorderFeaturedNewsInput);
    sendSuccess(res, items);
  },

  async remove(req: Request, res: Response) {
    const id = Number(req.params.id);
    await featuredNewsService.remove(id);
    sendSuccess(res, { deleted: true });
  },
};

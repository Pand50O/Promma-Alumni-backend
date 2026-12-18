import type { Request, Response } from 'express';
import { UserRole } from '../../../generated/prisma/enums';
import { sendSuccess } from '../../utils/response';
import type {
  CreateBannerInput,
  ReorderBannersInput,
  UpdateBannerInput,
} from './banners.schema';
import { bannersService } from './banners.service';

export const bannersController = {
  async list(req: Request, res: Response) {
    const isAdmin = req.user?.role === UserRole.ADMIN;
    const includeInactive = isAdmin && Boolean(req.query.includeInactive);
    const banners = await bannersService.list(includeInactive);
    sendSuccess(res, banners);
  },

  async create(req: Request, res: Response) {
    const banner = await bannersService.create(req.body as CreateBannerInput);
    sendSuccess(res, banner, 201);
  },

  async update(req: Request, res: Response) {
    const id = Number(req.params.id);
    const banner = await bannersService.update(id, req.body as UpdateBannerInput);
    sendSuccess(res, banner);
  },

  async reorder(req: Request, res: Response) {
    const banners = await bannersService.reorder(req.body as ReorderBannersInput);
    sendSuccess(res, banners);
  },

  async remove(req: Request, res: Response) {
    const id = Number(req.params.id);
    await bannersService.remove(id);
    sendSuccess(res, { deleted: true });
  },
};

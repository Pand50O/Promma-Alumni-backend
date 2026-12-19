import type { Request, Response } from 'express';
import { UserRole } from '../../../generated/prisma/enums';
import { sendSuccess } from '../../utils/response';
import type {
  AvailablePopupMediaQuery,
  CreatePopupInput,
  ReorderPopupsInput,
  UpdatePopupInput,
} from './popups.schema';
import { popupsService } from './popups.service';

export const popupsController = {
  async list(req: Request, res: Response) {
    const isAdmin = req.user?.role === UserRole.ADMIN;
    const includeInactive = isAdmin && Boolean(req.query.includeInactive);
    const popups = await popupsService.list(includeInactive);
    sendSuccess(res, popups);
  },

  async listAvailableMedia(req: Request, res: Response) {
    const { items, meta } = await popupsService.listAvailableMedia(
      req.query as unknown as AvailablePopupMediaQuery
    );
    sendSuccess(res, items, 200, meta);
  },

  async create(req: Request, res: Response) {
    const popup = await popupsService.create(req.body as CreatePopupInput);
    sendSuccess(res, popup, 201);
  },

  async update(req: Request, res: Response) {
    const id = Number(req.params.id);
    const popup = await popupsService.update(id, req.body as UpdatePopupInput);
    sendSuccess(res, popup);
  },

  async reorder(req: Request, res: Response) {
    const popups = await popupsService.reorder(req.body as ReorderPopupsInput);
    sendSuccess(res, popups);
  },

  async remove(req: Request, res: Response) {
    const id = Number(req.params.id);
    await popupsService.remove(id);
    sendSuccess(res, { deleted: true });
  },
};

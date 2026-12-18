import type { Request, Response } from 'express';
import { AppError, sendSuccess } from '../../utils/response';
import type {
  CreateAdminUserInput,
  ListAdminUsersQuery,
  UpdateAdminUserInput,
} from './users.schema';
import { adminUsersService } from './users.service';

export const adminUsersController = {
  async list(req: Request, res: Response) {
    const { items, meta } = await adminUsersService.list(
      req.query as unknown as ListAdminUsersQuery
    );
    sendSuccess(res, items, 200, meta);
  },

  async create(req: Request, res: Response) {
    const user = await adminUsersService.create(req.body as CreateAdminUserInput);
    sendSuccess(res, user, 201);
  },

  async update(req: Request, res: Response) {
    const id = Number(req.params.id);
    const user = await adminUsersService.update(id, req.body as UpdateAdminUserInput);
    sendSuccess(res, user);
  },

  async remove(req: Request, res: Response) {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const id = Number(req.params.id);
    await adminUsersService.remove(id, req.user.userId);
    sendSuccess(res, { deleted: true });
  },
};

import type { Request, Response } from 'express';
import { UserRole } from '../../../generated/prisma/enums';
import { sendSuccess } from '../../utils/response';
import type {
  CreateCommitteeMemberInput,
  UpdateCommitteeMemberInput,
} from './committee-members.schema';
import { committeeMembersService } from './committee-members.service';

export const committeeMembersController = {
  async list(req: Request, res: Response) {
    const isAdmin = req.user?.role === UserRole.ADMIN;
    const includeInactive = isAdmin && Boolean(req.query.includeInactive);
    const members = await committeeMembersService.list(includeInactive);
    sendSuccess(res, members);
  },

  async create(req: Request, res: Response) {
    const member = await committeeMembersService.create(req.body as CreateCommitteeMemberInput);
    sendSuccess(res, member, 201);
  },

  async update(req: Request, res: Response) {
    const id = Number(req.params.id);
    const member = await committeeMembersService.update(id, req.body as UpdateCommitteeMemberInput);
    sendSuccess(res, member);
  },

  async remove(req: Request, res: Response) {
    const id = Number(req.params.id);
    await committeeMembersService.remove(id);
    sendSuccess(res, { deleted: true });
  },
};

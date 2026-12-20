import type { Request, Response } from 'express';
import { UserRole } from '../../../generated/prisma/enums';
import { AppError, sendSuccess } from '../../utils/response';
import type {
  CreatePollInput,
  ListPollsQuery,
  SubmitVoteInput,
  UpdatePollInput,
} from './polls.schema';
import { pollsService } from './polls.service';

export const pollsController = {
  async list(req: Request, res: Response) {
    const isAdmin = req.user?.role === UserRole.ADMIN;
    const { items, meta } = await pollsService.list(
      req.query as unknown as ListPollsQuery,
      isAdmin
    );
    sendSuccess(res, items, 200, meta);
  },

  async getOne(req: Request, res: Response) {
    const isAdmin = req.user?.role === UserRole.ADMIN;
    const poll = await pollsService.getByIdOrSlug(String(req.params.idOrSlug), isAdmin);
    sendSuccess(res, poll);
  },

  async create(req: Request, res: Response) {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const created = await pollsService.create(req.body as CreatePollInput, req.user.userId);
    sendSuccess(res, created, 201);
  },

  async update(req: Request, res: Response) {
    const id = Number(req.params.id);
    const updated = await pollsService.update(id, req.body as UpdatePollInput);
    sendSuccess(res, updated);
  },

  async remove(req: Request, res: Response) {
    const id = Number(req.params.id);
    await pollsService.remove(id);
    sendSuccess(res, { deleted: true });
  },

  async vote(req: Request, res: Response) {
    const pollId = Number(req.params.id);
    const result = await pollsService.vote(pollId, req.body as SubmitVoteInput);
    sendSuccess(res, result, 201);
  },

  async listVotes(req: Request, res: Response) {
    const pollId = Number(req.params.id);
    const votes = await pollsService.listVotes(pollId);
    sendSuccess(res, votes);
  },
};

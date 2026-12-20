import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { UserRole } from '../../../generated/prisma/enums';
import { authenticate, optionalAuth, requireRole } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { pollsController } from './polls.controller';
import {
  createPollSchema,
  listPollsSchema,
  pollIdOrSlugParamSchema,
  pollIdParamSchema,
  submitVoteSchema,
  updatePollSchema,
} from './polls.schema';

const voteRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'มีการส่งคำตอบบ่อยเกินไป กรุณาลองใหม่อีกครั้งภายหลัง',
    },
  },
});

const router = Router();

router.get('/', optionalAuth, validate(listPollsSchema), pollsController.list);
router.get('/:idOrSlug', optionalAuth, validate(pollIdOrSlugParamSchema), pollsController.getOne);
router.post('/:id/vote', voteRateLimiter, validate(submitVoteSchema), pollsController.vote);

router.post(
  '/',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(createPollSchema),
  pollsController.create
);
router.patch(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(updatePollSchema),
  pollsController.update
);
router.delete(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(pollIdParamSchema),
  pollsController.remove
);
router.get(
  '/:id/votes',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(pollIdParamSchema),
  pollsController.listVotes
);

export const pollsRouter = router;

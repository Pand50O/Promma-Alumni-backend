import { Router } from 'express';
import { UserRole } from '../../../generated/prisma/enums';
import { authenticate, optionalAuth, requireRole } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { committeeMembersController } from './committee-members.controller';
import {
  committeeMemberIdParamSchema,
  createCommitteeMemberSchema,
  listCommitteeMembersSchema,
  updateCommitteeMemberSchema,
} from './committee-members.schema';

const router = Router();

router.get('/', optionalAuth, validate(listCommitteeMembersSchema), committeeMembersController.list);
router.post(
  '/',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(createCommitteeMemberSchema),
  committeeMembersController.create
);
router.patch(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(updateCommitteeMemberSchema),
  committeeMembersController.update
);
router.delete(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(committeeMemberIdParamSchema),
  committeeMembersController.remove
);

export const committeeMembersRouter = router;

import { Router } from 'express';
import { UserRole } from '../../../generated/prisma/enums';
import { authenticate, optionalAuth, requireRole } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { featuredNewsController } from './featured-news.controller';
import {
  addFeaturedNewsSchema,
  availableFeaturedNewsSchema,
  featuredNewsIdParamSchema,
  reorderFeaturedNewsSchema,
} from './featured-news.schema';

const router = Router();

router.get('/', optionalAuth, featuredNewsController.list);
router.get(
  '/available',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(availableFeaturedNewsSchema),
  featuredNewsController.listAvailable
);
router.post(
  '/',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(addFeaturedNewsSchema),
  featuredNewsController.add
);
router.patch(
  '/reorder',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(reorderFeaturedNewsSchema),
  featuredNewsController.reorder
);
router.delete(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(featuredNewsIdParamSchema),
  featuredNewsController.remove
);

export const featuredNewsRouter = router;

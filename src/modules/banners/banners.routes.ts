import { Router } from 'express';
import { UserRole } from '../../../generated/prisma/enums';
import { authenticate, optionalAuth, requireRole } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { bannersController } from './banners.controller';
import {
  bannerIdParamSchema,
  createBannerSchema,
  listBannersSchema,
  reorderBannersSchema,
  updateBannerSchema,
} from './banners.schema';

const router = Router();

router.get('/', optionalAuth, validate(listBannersSchema), bannersController.list);
router.post('/', authenticate, requireRole(UserRole.ADMIN), validate(createBannerSchema), bannersController.create);
router.patch('/reorder', authenticate, requireRole(UserRole.ADMIN), validate(reorderBannersSchema), bannersController.reorder);
router.patch('/:id', authenticate, requireRole(UserRole.ADMIN), validate(updateBannerSchema), bannersController.update);
router.delete('/:id', authenticate, requireRole(UserRole.ADMIN), validate(bannerIdParamSchema), bannersController.remove);

export const bannersRouter = router;

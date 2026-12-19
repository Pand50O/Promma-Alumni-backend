import { Router } from 'express';
import { UserRole } from '../../../generated/prisma/enums';
import { authenticate, optionalAuth, requireRole } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { popupsController } from './popups.controller';
import {
  availablePopupMediaSchema,
  createPopupSchema,
  listPopupsSchema,
  popupIdParamSchema,
  reorderPopupsSchema,
  updatePopupSchema,
} from './popups.schema';

const router = Router();

router.get('/', optionalAuth, validate(listPopupsSchema), popupsController.list);
router.get(
  '/available-media',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(availablePopupMediaSchema),
  popupsController.listAvailableMedia
);
router.post(
  '/',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(createPopupSchema),
  popupsController.create
);
router.patch(
  '/reorder',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(reorderPopupsSchema),
  popupsController.reorder
);
router.patch(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(updatePopupSchema),
  popupsController.update
);
router.delete(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(popupIdParamSchema),
  popupsController.remove
);

export const popupsRouter = router;

import { Router } from 'express';
import { UserRole } from '../../../generated/prisma/enums';
import { authenticate, requireRole } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { pagesController } from './pages.controller';
import { pageSlugParamSchema, updatePageSchema } from './pages.schema';

const router = Router();

router.get('/:slug', validate(pageSlugParamSchema), pagesController.get);
router.patch(
  '/:slug',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(updatePageSchema),
  pagesController.update
);

export const pagesRouter = router;

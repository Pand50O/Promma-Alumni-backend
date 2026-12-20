import { Router } from 'express';
import { UserRole } from '../../../generated/prisma/enums';
import { authenticate, requireRole } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { pagesController } from './pages.controller';
import { pageSlugParamSchema, updatePageSchemas, type PageSlug } from './pages.schema';

const router = Router();

router.get('/:slug', validate(pageSlugParamSchema), pagesController.get);
router.patch(
  '/:slug',
  authenticate,
  requireRole(UserRole.ADMIN),
  validate(pageSlugParamSchema),
  (req, res, next) => validate(updatePageSchemas[req.params.slug as PageSlug])(req, res, next),
  pagesController.update
);

export const pagesRouter = router;

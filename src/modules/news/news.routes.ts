import { Router } from 'express';
import { UserRole } from '../../../generated/prisma/enums';
import { authenticate, optionalAuth, requireRole } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { newsController } from './news.controller';
import {
  createNewsSchema,
  listNewsSchema,
  newsIdOrSlugParamSchema,
  newsIdParamSchema,
  updateNewsSchema,
} from './news.schema';

const router = Router();

router.get('/', optionalAuth, validate(listNewsSchema), newsController.list);
router.get('/:idOrSlug', optionalAuth, validate(newsIdOrSlugParamSchema), newsController.getOne);
router.post('/', authenticate, requireRole(UserRole.ADMIN), validate(createNewsSchema), newsController.create);
router.patch('/:id', authenticate, requireRole(UserRole.ADMIN), validate(updateNewsSchema), newsController.update);
router.delete('/:id', authenticate, requireRole(UserRole.ADMIN), validate(newsIdParamSchema), newsController.remove);

export const newsRouter = router;

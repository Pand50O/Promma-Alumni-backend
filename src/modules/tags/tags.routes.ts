import { Router } from 'express';
import { UserRole } from '../../../generated/prisma/enums';
import { authenticate, requireRole } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { tagsController } from './tags.controller';
import {
  createTagSchema,
  listTagsSchema,
  tagIdParamSchema,
  updateTagSchema,
} from './tags.schema';

const router = Router();

router.get('/', validate(listTagsSchema), tagsController.list);
router.post('/', authenticate, requireRole(UserRole.ADMIN), validate(createTagSchema), tagsController.create);
router.patch('/:id', authenticate, requireRole(UserRole.ADMIN), validate(updateTagSchema), tagsController.update);
router.delete('/:id', authenticate, requireRole(UserRole.ADMIN), validate(tagIdParamSchema), tagsController.remove);

export const tagsRouter = router;

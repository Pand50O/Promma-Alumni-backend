import { Router } from 'express';
import { UserRole } from '../../../generated/prisma/enums';
import { authenticate, requireRole } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { adminUsersController } from './users.controller';
import {
  adminUserIdParamSchema,
  createAdminUserSchema,
  listAdminUsersSchema,
  updateAdminUserSchema,
} from './users.schema';

const router = Router();

router.use(authenticate, requireRole(UserRole.ADMIN));

router.get('/', validate(listAdminUsersSchema), adminUsersController.list);
router.post('/', validate(createAdminUserSchema), adminUsersController.create);
router.patch('/:id', validate(updateAdminUserSchema), adminUsersController.update);
router.delete('/:id', validate(adminUserIdParamSchema), adminUsersController.remove);

export const adminUsersRouter = router;

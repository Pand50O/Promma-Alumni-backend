import { Router } from 'express';
import { UserRole } from '../../../generated/prisma/enums';
import { authenticate, requireRole } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { mediaController } from './media.controller';
import { listMediaSchema, mediaIdParamSchema, updateMediaSchema } from './media.schema';

const router = Router();

router.use(authenticate, requireRole(UserRole.ADMIN));

router.get('/', validate(listMediaSchema), mediaController.list);
router.patch('/:id', validate(updateMediaSchema), mediaController.update);
router.delete('/:id', validate(mediaIdParamSchema), mediaController.remove);

export const mediaRouter = router;

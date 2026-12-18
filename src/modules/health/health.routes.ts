import { Router } from 'express';
import { prisma } from '../../config/prisma';
import { sendSuccess } from '../../utils/response';

const router = Router();

router.get('/', async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  sendSuccess(res, {
    status: 'ok',
    database: 'connected',
    timestamp: new Date().toISOString(),
  });
});

export const healthRouter = router;

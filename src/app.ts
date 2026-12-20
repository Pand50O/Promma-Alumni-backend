import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { setupOpenApi } from './config/openapi';
import { errorHandler } from './middlewares/error.middleware';
import { uploadDirectory } from './middlewares/upload.middleware';
import { adminUsersRouter } from './modules/admin/users.routes';
import { authRouter } from './modules/auth/auth.routes';
import { bannersRouter } from './modules/banners/banners.routes';
import { committeeMembersRouter } from './modules/committee-members/committee-members.routes';
import { featuredNewsRouter } from './modules/featured-news/featured-news.routes';
import { healthRouter } from './modules/health/health.routes';
import { mediaRouter } from './modules/media/media.routes';
import { newsRouter } from './modules/news/news.routes';
import { pagesRouter } from './modules/pages/pages.routes';
import { pollsRouter } from './modules/polls/polls.routes';
import { popupsRouter } from './modules/popups/popups.routes';
import { tagsRouter } from './modules/tags/tags.routes';
import { uploadsRouter } from './modules/uploads/uploads.routes';
import { AppError } from './utils/response';

export function createApp() {
  const app = express();

  // OpenAPI spec (/openapi.json) & Scalar Interactive API Docs (/docs)
  setupOpenApi(app);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      hsts: env.COOKIE_SECURE ?? env.NODE_ENV === 'production',
    })
  );
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
    })
  );
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Serve uploaded images & PDFs (allow cross-origin embedding/viewing from frontend)
  app.use(
    '/uploads',
    (_req, res, next) => {
      res.removeHeader('X-Frame-Options');
      res.setHeader('Content-Security-Policy', `frame-ancestors 'self' ${env.CORS_ORIGIN}`);
      next();
    },
    express.static(uploadDirectory)
  );

  // API routes
  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/admin/users', adminUsersRouter);
  app.use('/api/uploads', uploadsRouter);
  app.use('/api/media', mediaRouter);
  app.use('/api/tags', tagsRouter);
  app.use('/api/banners', bannersRouter);
  app.use('/api/popups', popupsRouter);
  app.use('/api/featured-news', featuredNewsRouter);
  app.use('/api/committee-members', committeeMembersRouter);
  app.use('/api/news', newsRouter);
  app.use('/api/pages', pagesRouter);
  app.use('/api/polls', pollsRouter);

  // 404 handler
  app.use((req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`));
  });

  // Global error handler
  app.use(errorHandler);

  return app;
}

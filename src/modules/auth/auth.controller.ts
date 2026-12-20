import type { CookieOptions, Request, Response } from 'express';
import { env } from '../../config/env';
import { AUTH_COOKIE_NAME } from '../../middlewares/auth.middleware';
import { AppError, sendSuccess } from '../../utils/response';
import type { LoginInput } from './auth.schema';
import { authService } from './auth.service';

const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function isCookieSecure(): boolean {
  return env.COOKIE_SECURE ?? env.NODE_ENV === 'production';
}

function getAuthCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: isCookieSecure(),
    sameSite: 'lax',
    path: '/',
    maxAge: COOKIE_MAX_AGE_MS,
  };
}

export const authController = {
  async login(req: Request, res: Response) {
    const { user, token } = await authService.login(req.body as LoginInput);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    sendSuccess(res, { user });
  },

  async logout(_req: Request, res: Response) {
    res.clearCookie(AUTH_COOKIE_NAME, {
      httpOnly: true,
      secure: isCookieSecure(),
      sameSite: 'lax',
      path: '/',
    });
    sendSuccess(res, { loggedOut: true });
  },

  async me(req: Request, res: Response) {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const user = await authService.getMe(req.user.userId);
    sendSuccess(res, { user });
  },
};

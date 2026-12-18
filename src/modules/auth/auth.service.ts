import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import type { AuthPayload } from '../../middlewares/auth.middleware';
import { AppError } from '../../utils/response';
import type { LoginInput } from './auth.schema';

const publicUserSelect = {
  id: true,
  username: true,
  displayName: true,
  role: true,
  isActive: true,
  createdAt: true,
} as const;

function signAccessToken(payload: AuthPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

export const authService = {
  async login(input: LoginInput) {
    const userRecord = await prisma.user.findUnique({
      where: { username: input.username },
    });

    if (!userRecord || !userRecord.isActive) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid username or password');
    }

    const validPassword = await bcrypt.compare(input.password, userRecord.passwordHash);
    if (!validPassword) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid username or password');
    }

    const user = {
      id: userRecord.id,
      username: userRecord.username,
      displayName: userRecord.displayName,
      role: userRecord.role,
      isActive: userRecord.isActive,
      createdAt: userRecord.createdAt,
    };

    const token = signAccessToken({
      userId: user.id,
      username: user.username,
      role: user.role,
    });

    return { user, token };
  },

  async getMe(userId: number) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: publicUserSelect,
    });

    if (!user || !user.isActive) {
      throw new AppError(401, 'UNAUTHORIZED', 'User account is no longer active');
    }

    return user;
  },
};

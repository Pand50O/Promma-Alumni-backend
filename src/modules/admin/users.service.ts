import bcrypt from 'bcryptjs';
import type { Prisma } from '../../../generated/prisma/client';
import { prisma } from '../../config/prisma';
import { AppError, buildPaginationMeta } from '../../utils/response';
import type {
  CreateAdminUserInput,
  ListAdminUsersQuery,
  UpdateAdminUserInput,
} from './users.schema';

const SALT_ROUNDS = 10;

const adminUserSelect = {
  id: true,
  username: true,
  displayName: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const adminUsersService = {
  async list(query: ListAdminUsersQuery) {
    const where: Prisma.UserWhereInput = {
      ...(query.role ? { role: query.role } : {}),
      ...(query.q
        ? {
            OR: [
              { username: { contains: query.q, mode: 'insensitive' } },
              { displayName: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: adminUserSelect,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      prisma.user.count({ where }),
    ]);

    return {
      items,
      meta: buildPaginationMeta(query.page, query.limit, total),
    };
  },

  async create(input: CreateAdminUserInput) {
    const existing = await prisma.user.findUnique({
      where: { username: input.username },
      select: { id: true },
    });

    if (existing) {
      throw new AppError(409, 'CONFLICT', 'Username is already taken');
    }

    const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

    return prisma.user.create({
      data: {
        username: input.username,
        passwordHash,
        displayName: input.displayName ?? null,
        role: input.role,
        isActive: input.isActive,
      },
      select: adminUserSelect,
    });
  },

  async update(id: number, input: UpdateAdminUserInput) {
    const passwordHash = input.password
      ? await bcrypt.hash(input.password, SALT_ROUNDS)
      : undefined;

    return prisma.user.update({
      where: { id },
      data: {
        ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
        ...(passwordHash !== undefined ? { passwordHash } : {}),
        ...(input.role !== undefined ? { role: input.role } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      select: adminUserSelect,
    });
  },

  async remove(id: number, currentAdminId: number) {
    if (id === currentAdminId) {
      throw new AppError(400, 'BAD_REQUEST', 'You cannot delete your own admin account');
    }
    await prisma.user.delete({ where: { id } });
  },
};

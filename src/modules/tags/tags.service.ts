import { TagScope } from '../../../generated/prisma/enums';
import { prisma } from '../../config/prisma';
import { slugify } from '../../utils/slug';
import type { CreateTagInput, UpdateTagInput } from './tags.schema';

export const tagsService = {
  async list(scope?: TagScope) {
    return prisma.tag.findMany({
      where: scope ? { scope: { in: [scope, TagScope.BOTH] } } : undefined,
      orderBy: { name: 'asc' },
    });
  },

  async create(input: CreateTagInput) {
    const slug = input.slug ? slugify(input.slug) : slugify(input.name);
    return prisma.tag.create({
      data: {
        name: input.name,
        slug,
        color: input.color,
        scope: input.scope,
      },
    });
  },

  async update(id: number, input: UpdateTagInput) {
    return prisma.tag.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.slug !== undefined ? { slug: slugify(input.slug) } : {}),
        ...(input.color !== undefined ? { color: input.color } : {}),
        ...(input.scope !== undefined ? { scope: input.scope } : {}),
      },
    });
  },

  async remove(id: number) {
    await prisma.tag.delete({ where: { id } });
  },
};

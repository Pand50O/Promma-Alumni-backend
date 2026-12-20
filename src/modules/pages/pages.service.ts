import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/response';
import type { UpdatePageInput } from './pages.schema';

const DEFAULT_TITLES: Record<string, string> = {
  about: 'ความเป็นมาของสมาคม',
  contacts: 'ติดต่อเรา',
  members: 'คณะกรรมการบริหาร',
};

export const pagesService = {
  async get(slug: string) {
    const page = await prisma.sitePage.findUnique({ where: { slug } });
    if (!page) {
      throw new AppError(404, 'NOT_FOUND', 'Page has not been saved yet');
    }
    return page;
  },

  async update(slug: string, input: UpdatePageInput) {
    return prisma.sitePage.upsert({
      where: { slug },
      update: input,
      create: { ...input, slug, title: input.title ?? DEFAULT_TITLES[slug] },
    });
  },
};

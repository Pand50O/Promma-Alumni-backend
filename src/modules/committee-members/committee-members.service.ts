import { prisma } from '../../config/prisma';
import type {
  CreateCommitteeMemberInput,
  UpdateCommitteeMemberInput,
} from './committee-members.schema';

export const committeeMembersService = {
  async list(includeInactive = false) {
    return prisma.committeeMember.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: [{ displayOrder: 'asc' }, { id: 'asc' }],
    });
  },

  async create(input: CreateCommitteeMemberInput) {
    let displayOrder = input.displayOrder;
    if (displayOrder === undefined) {
      const max = await prisma.committeeMember.aggregate({ _max: { displayOrder: true } });
      displayOrder = (max._max.displayOrder ?? 0) + 1;
    }

    return prisma.committeeMember.create({ data: { ...input, displayOrder } });
  },

  async update(id: number, input: UpdateCommitteeMemberInput) {
    return prisma.committeeMember.update({ where: { id }, data: input });
  },

  async remove(id: number) {
    await prisma.committeeMember.delete({ where: { id } });
  },
};

import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { UserRole } from '../generated/prisma/enums';
import { disconnectPrisma, prisma } from '../src/config/prisma';

// รูปอยู่ใน public/ ของ frontend แอดมินเปลี่ยนเป็นรูปที่อัปโหลด (/uploads/...) ได้ภายหลัง
const COMMITTEE_SEED: [name: string, position: string, image: string, generation?: string][] = [
  ['นายสมชาย วงศ์ประเสริฐ', 'ประธานสมาคม', 'president', 'ศิษย์เก่ารุ่นที่ 18 (ปีการศึกษา 2526)'],
  ['นางพรทิพย์ ศรีสุข', 'อุปนายกสมาคม', 'member-1'],
  ['นายวีระพงษ์ แก้วมณี', 'เลขานุการ', 'member-2'],
  ['นางสาวกนกวรรณ ทองดี', 'เหรัญญิก', 'member-3'],
  ['นายธนากร ใจดี', 'กรรมการ', 'member-4'],
  ['นางวิไลวรรณ สุขสันต์', 'กรรมการ', 'member-5'],
  ['นายประเสริฐ บุญมา', 'กรรมการ', 'member-6'],
  ['นางอรุณี พึ่งบุญ', 'กรรมการ', 'member-7'],
  ['นายกิตติพัฒน์ มีสุข', 'กรรมการ', 'member-9'],
  ['นายณัฐวุฒิ เพชรรัตน์', 'กรรมการ', 'member-8'],
];

// ใส่เฉพาะตอนตารางว่าง จะได้ไม่ทับข้อมูลที่แอดมินแก้แล้ว
async function seedCommitteeMembers() {
  if ((await prisma.committeeMember.count()) > 0) return;

  await prisma.committeeMember.createMany({
    data: COMMITTEE_SEED.map(([name, position, image, generation], index) => ({
      name,
      position,
      generation: generation ?? null,
      imageUrl: `/assets/members/${image}.webp`,
      displayOrder: index + 1,
    })),
  });
  console.log(`✅ Seeded ${COMMITTEE_SEED.length} committee members`);
}

async function main() {
  const adminUsername = process.env.SEED_ADMIN_USERNAME ?? 'admin';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'admin1234';
  const sharedUsername = process.env.SEED_USER_USERNAME ?? 'alumni';
  const sharedPassword = process.env.SEED_USER_PASSWORD ?? 'promma1234';

  const adminHash = await bcrypt.hash(adminPassword, 10);
  const userHash = await bcrypt.hash(sharedPassword, 10);

  await prisma.user.upsert({
    where: { username: adminUsername },
    update: {},
    create: {
      username: adminUsername,
      passwordHash: adminHash,
      displayName: 'Promma Admin',
      role: UserRole.ADMIN,
    },
  });

  await prisma.user.upsert({
    where: { username: sharedUsername },
    update: {},
    create: {
      username: sharedUsername,
      passwordHash: userHash,
      displayName: 'Promma Alumni',
      role: UserRole.USER,
    },
  });

  await seedCommitteeMembers();

  console.log(`✅ Seeded accounts: admin="${adminUsername}", user="${sharedUsername}"`);
}

main()
  .catch((err) => {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await disconnectPrisma();
  });

import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { UserRole } from '../generated/prisma/enums';
import { disconnectPrisma, prisma } from '../src/config/prisma';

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

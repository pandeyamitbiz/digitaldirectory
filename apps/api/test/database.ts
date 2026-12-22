import { execFileSync } from 'node:child_process';
import type { TestProject } from 'vitest/node';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { syncRoles } from '../src/admin/roles.js';
import { Seeder } from '../src/cli/seed-lib.js';
import { processOutbox } from '../src/worker/outbox.js';

/** Empties the test database, applies the real migrations and loads the sample data. */
export default async function setup(project: TestProject) {
  const env = project.config.env as {
    DATABASE_URL: string;
    CHANNEL_HASH_KEY: string;
  };
  if (!new URL(env.DATABASE_URL).pathname.includes('test'))
    throw new Error('Refusing to empty a database without "test" in its name');

  const prisma = new PrismaService(env);
  await prisma.$executeRawUnsafe('DROP SCHEMA public CASCADE');
  await prisma.$executeRawUnsafe('CREATE SCHEMA public');
  execFileSync('node_modules/.bin/prisma', ['migrate', 'deploy'], {
    env: { ...process.env, ...env },
    stdio: 'pipe',
  });

  const seeder = new Seeder(prisma, env.CHANNEL_HASH_KEY);
  await syncRoles(prisma);
  await seeder.taxonomy();
  await seeder.officialLocations();
  await seeder.emergencyCandidates();
  await seeder.sample();
  while (await processOutbox(prisma));
  await prisma.$disconnect();
}

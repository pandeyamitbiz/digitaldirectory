/**
 * Loads reference data. Safe to run again.
 *   seed            admin roles, categories, places and emergency numbers waiting for review
 *   seed --sample   the same, plus invented listings, accounts and cases
 */
import { loadConfig } from '../config.js';
import { syncRoles } from '../admin/roles.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { processOutbox } from '../worker/outbox.js';
import { samplePeople } from './sample-people.js';
import { Seeder } from './seed-lib.js';

const sample = process.argv.includes('--sample');
const config = loadConfig();
if (sample && config.NODE_ENV === 'production')
  throw new Error('Sample data cannot be loaded in production');

const prisma = new PrismaService(config);
const seeder = new Seeder(prisma, config.CHANNEL_HASH_KEY);
await syncRoles(prisma);
await seeder.taxonomy();
await seeder.officialLocations();
const candidates = await seeder.emergencyCandidates();
if (sample) {
  await seeder.sample();
  await samplePeople(prisma, config.FIELD_ENCRYPTION_KEY);
}
while (await processOutbox(prisma));
console.log(
  `Loaded reference data${sample ? ' and sample data' : ''}. New emergency numbers waiting for review: ${candidates}.`,
);
await prisma.$disconnect();

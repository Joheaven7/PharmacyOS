import { prisma } from '../lib/prisma';
import { logger } from '../utils/logger';
import { bootstrapSuperAdminFromEnv } from './bootstrapSuperAdmin';

async function main() {
  const result = await bootstrapSuperAdminFromEnv();
  logger.info('[Bootstrap] Result', result as unknown as Record<string, unknown>);
}

main()
  .catch((err) => {
    logger.error('[Bootstrap] Failed', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import { prisma } from '../lib/prisma';
import { logger } from '../utils/logger';
import { seedDemoPharmacy } from './demoSeed';

async function main() {
  if (process.env.NODE_ENV === 'production') {
    logger.error('[DemoSeed] Refusing to seed demo data in production mode.');
    process.exit(1);
  }

  const summary = await seedDemoPharmacy();
  logger.info('[DemoSeed] CLI summary', summary as unknown as Record<string, unknown>);
}

main()
  .catch((err) => {
    logger.error('[DemoSeed] CLI failed', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

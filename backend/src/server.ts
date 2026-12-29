import { createApp } from './app';
import { config } from './config';
import { logger } from './utils/logger';
import { runAutoDemoSeedIfAllowed } from './seed/demoSeed';
import { runSuperAdminBootstrapIfConfigured } from './seed/bootstrapSuperAdmin';

const app = createApp();

const server = app.listen(config.port, () => {
  logger.info(`PharmacyOS API Backend server running on port ${config.port} [env: ${config.env}]`);
  // Optional env-driven initial Platform Super Admin bootstrap (no hardcoded defaults)
  void runSuperAdminBootstrapIfConfigured();
  // Development-only idempotent demo pharmacy seeding (never runs in production or test)
  void runAutoDemoSeedIfAllowed();
});

const gracefulShutdown = (signal: string) => {
  logger.info(`Received ${signal}. Shutting down HTTP server gracefully...`);
  server.close(() => {
    logger.info('HTTP server closed successfully.');
    process.exit(0);
  });
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

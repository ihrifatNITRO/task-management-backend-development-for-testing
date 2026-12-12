import { createApp } from './app';
import { config } from './config';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { startUserEventSubscriber, stopUserEventSubscriber } from './lib/event-subscriber';

const app = createApp();

const server = app.listen(config.PORT, async () => {
  logger.info({ port: config.PORT }, 'User service started');
  await startUserEventSubscriber();
});

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Shutdown signal received');
  await stopUserEventSubscriber();
  server.close(async () => {
    await prisma.$disconnect();
    logger.info('HTTP server closed');
    process.exit(0);
  });

  setTimeout(() => {
    logger.error('Forced shutdown');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export { app, server };
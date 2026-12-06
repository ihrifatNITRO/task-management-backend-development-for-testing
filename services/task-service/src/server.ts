import { createApp } from './app';
import { config } from './config';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { createWebSocketServer } from './lib/websocket';

const app = createApp();

const httpServer = app.listen(config.PORT, () => {
  logger.info({ port: config.PORT }, 'Task service started');
});

// Initialize WebSocket server
const io = createWebSocketServer(httpServer);

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Shutdown signal received');
  httpServer.close(async () => {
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

export { app, httpServer as server, io };
import { createClient, RedisClientType } from 'redis';
import { logger } from './logger';

let redisClient: RedisClientType | null = null;
let isConnecting = false;
let reconnectTimer: NodeJS.Timeout | null = null;

const RECONNECT_DELAY_BASE = 1000;
const MAX_RECONNECT_DELAY = 30000;
const RECONNECT_MAX_ATTEMPTS = 10;

export async function getRedisClient(): Promise<RedisClientType> {
  if (redisClient?.isOpen) {
    return redisClient;
  }

  if (isConnecting) {
    await new Promise<void>((resolve) => {
      const checkInterval = setInterval(() => {
        if (redisClient?.isOpen) {
          clearInterval(checkInterval);
          resolve();
        }
      }, 50);
    });
    if (!redisClient) {
      throw new Error('Redis client not initialized');
    }
    return redisClient;
  }

  isConnecting = true;
  let attempt = 0;

  while (attempt < RECONNECT_MAX_ATTEMPTS) {
    try {
      const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
      redisClient = createClient({ url: redisUrl });

      redisClient.on('error', (err) => {
        logger.error({ err }, 'Redis client error');
      });

      redisClient.on('connect', () => {
        logger.info('Redis client connected');
      });

      redisClient.on('ready', () => {
        logger.info('Redis client ready');
      });

      redisClient.on('reconnecting', () => {
        logger.warn('Redis client reconnecting');
      });

      redisClient.on('end', () => {
        logger.warn('Redis client connection closed');
      });

      await redisClient.connect();
      isConnecting = false;
      logger.info('Redis connection established');
      return redisClient;
    } catch (err) {
      attempt++;
      const delay = Math.min(RECONNECT_DELAY_BASE * Math.pow(2, attempt), MAX_RECONNECT_DELAY);
      logger.warn({ attempt, delay, err }, 'Redis connection failed, retrying');

      if (attempt >= RECONNECT_MAX_ATTEMPTS) {
        isConnecting = false;
        logger.error('Max Redis reconnection attempts reached');
        throw err;
      }

      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  isConnecting = false;
  throw new Error('Failed to connect to Redis');
}

export async function closeRedisClient(): Promise<void> {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  if (redisClient?.isOpen) {
    await redisClient.quit();
    redisClient = null;
    logger.info('Redis connection closed');
  }
}

export interface EventPublisher {
  publish(channel: string, event: unknown): Promise<void>;
}

export function createEventPublisher(): EventPublisher {
  return {
    async publish(channel: string, event: unknown): Promise<void> {
      const client = await getRedisClient();
      const message = JSON.stringify({
        ...(event as Record<string, unknown>),
        timestamp: new Date().toISOString(),
      });
      await client.publish(channel, message);
      logger.debug({ channel, eventType: (event as Record<string, unknown>).type }, 'Event published');
    },
  };
}

export interface EventHandler {
  (event: unknown): Promise<void>;
}

export async function subscribeToChannel(channel: string, handler: EventHandler): Promise<() => Promise<void>> {
  const client = await getRedisClient();
  const subscriber = client.duplicate();

  await subscriber.connect();

  await subscriber.subscribe(channel, (message) => {
    try {
      const event = JSON.parse(message);
      handler(event).catch((err) => {
        logger.error({ channel, err }, 'Event handler failed');
      });
    } catch (err) {
      logger.error({ channel, message, err }, 'Failed to parse event message');
    }
  });

  logger.info({ channel }, 'Subscribed to channel');

  return async () => {
    await subscriber.unsubscribe(channel);
    await subscriber.quit();
    logger.info({ channel }, 'Unsubscribed from channel');
  };
}

export async function healthCheckRedis(): Promise<{ healthy: boolean; latencyMs?: number }> {
  try {
    const client = await getRedisClient();
    const start = Date.now();
    await client.ping();
    const latencyMs = Date.now() - start;
    return { healthy: true, latencyMs };
  } catch (err) {
    logger.error({ err }, 'Redis health check failed');
    return { healthy: false };
  }
}

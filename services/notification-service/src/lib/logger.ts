import pino from 'pino';
import { config } from '../config';

const isDev = process.env.NODE_ENV === 'development';

const logger = pino({
  level: config.LOG_LEVEL,
  ...(isDev ? {
    transport: {
      target: 'pino-pretty',
      options: { colorize: true, translateTime: 'SYS:standard', ignore: 'pid,hostname' },
    },
  } : {}),
  base: { service: 'notification-service' },
  redact: {
    paths: ['*.password', '*.token', '*.secret', '*.key', '*.authorization'],
    censor: '[REDACTED]',
  },
});

export { logger };

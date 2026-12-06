import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform((val) => {
    const parsed = parseInt(val, 10);
    if (isNaN(parsed)) throw new Error('PORT must be a valid number');
    if (parsed < 1 || parsed > 65535) throw new Error('PORT must be between 1 and 65535');
    return parsed;
  }).default('3001'),
  DATABASE_URL: z.string().url('Invalid DATABASE_URL'),
  JWT_PRIVATE_KEY: z.string().min(1, 'JWT_PRIVATE_KEY is required'),
  JWT_PUBLIC_KEY: z.string().min(1, 'JWT_PUBLIC_KEY is required'),
  JWT_ACCESS_EXPIRY: z.string().default('15m'),
  JWT_REFRESH_EXPIRY: z.string().default('7d'),
  BCRYPT_ROUNDS: z.string().transform((val) => parseInt(val, 10)).default('12'),
  REDIS_URL: z.string().url('Invalid REDIS_URL').default('redis://localhost:6379'),
  MAILPIT_HOST: z.string().default('localhost'),
  MAILPIT_PORT: z.string().transform((val) => parseInt(val, 10)).default('1025'),
  MAIL_FROM: z.string().default('noreply@localhost'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  CORS_ORIGIN: z.string().url().optional(),
});

type Env = z.infer<typeof envSchema>;

let cachedConfig: Env | undefined;

function loadConfig(): Env {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    console.error('❌ Configuration validation failed:');
    console.error(result.error.format());
    process.exit(1);
  }
  return result.data;
}

export const config = cachedConfig ??= loadConfig();
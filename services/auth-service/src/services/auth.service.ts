import { config } from '../config';
import { prisma } from '../lib/prisma';
import * as nodemailer from 'nodemailer';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  verifyToken,
  storeRefreshToken,
  revokeRefreshToken,
  revokeAllUserRefreshTokens,
  hashPassword,
  verifyPassword,
  TokenPayload,
} from '../lib/jwt';
import { AuthenticationError, ConflictError, NotFoundError } from '../lib/errors';
import { logger } from '../lib/logger';
import { RegisterInput, LoginInput, VerifyEmailInput, ForgotPasswordInput, ResetPasswordInput } from '../validators/auth.validators';
import { createEventPublisher } from '../lib/redis-pubsub';
import { UserRegisteredEvent, EVENT_CHANNELS } from '../types/events';

interface AuthResult {
  user: { id: string; email: string; name: string | null };
  accessToken: string;
  refreshToken: string;
}

function buildTokenPayload(user: { id: string; email: string; isEmailVerified: boolean }): TokenPayload {
  return { sub: user.id, email: user.email, role: 'USER', isEmailVerified: user.isEmailVerified };
}

function parseExpiryMs(expiry: string | undefined): number {
  if (!expiry) return 7 * 24 * 60 * 60 * 1000;
  const match = expiry.match(/^(\d+)([mhd])$/);
  if (!match) return 15 * 60 * 1000;
  const valueStr = match[1];
  const unit = match[2];
  if (!valueStr) return 15 * 60 * 1000;
  const value = parseInt(valueStr, 10);
  switch (unit) {
    case 'm': return value * 60 * 1000;
    case 'h': return value * 60 * 60 * 1000;
    case 'd': return value * 24 * 60 * 60 * 1000;
    default: return 15 * 60 * 1000;
  }
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw new ConflictError('Email already registered');

  const passwordHash = await hashPassword(input.password);
    const user = await prisma.user.create({
      data: {
        email: input.email,
        passwordHash,
        name: input.name,
      },
      select: { id: true, email: true, name: true, isEmailVerified: true },
    });

    const payload = buildTokenPayload({ id: user.id, email: user.email, isEmailVerified: user.isEmailVerified });
  const accessToken = await signAccessToken(payload);
  const refreshToken = await signRefreshToken(payload);

  const refreshExpiryMs = parseExpiryMs(config.JWT_REFRESH_EXPIRY);
  await storeRefreshToken(user.id, refreshToken, new Date(Date.now() + refreshExpiryMs));

  logger.info({ userId: user.id }, 'User registered');
  return {
    user: { id: user.id, email: user.email, name: user.name },
    accessToken,
    refreshToken,
  };
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) throw new AuthenticationError('Invalid credentials');

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) throw new AuthenticationError('Invalid credentials');

  const payload = buildTokenPayload({ id: user.id, email: user.email, isEmailVerified: user.isEmailVerified });
  const accessToken = await signAccessToken(payload);
  const refreshToken = await signRefreshToken(payload);

  const refreshExpiryMs = parseExpiryMs(config.JWT_REFRESH_EXPIRY);
  await storeRefreshToken(user.id, refreshToken, new Date(Date.now() + refreshExpiryMs));

  logger.info({ userId: user.id }, 'User logged in');
  return {
    user: { id: user.id, email: user.email, name: user.name },
    accessToken,
    refreshToken,
  };
}

export async function refreshTokens(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
  const payload = await verifyRefreshToken(refreshToken);

  const revoked = await revokeRefreshToken(payload.sub, refreshToken);
  if (!revoked) throw new AuthenticationError('Invalid or expired refresh token');

  const newPayload = { sub: payload.sub, email: payload.email, role: payload.role, isEmailVerified: payload.isEmailVerified };
  const newAccessToken = await signAccessToken(newPayload);
  const newRefreshToken = await signRefreshToken(newPayload);

  const refreshExpiryMs = parseExpiryMs(config.JWT_REFRESH_EXPIRY);
  await storeRefreshToken(payload.sub, newRefreshToken, new Date(Date.now() + refreshExpiryMs));

  logger.info({ userId: payload.sub }, 'Tokens refreshed');
  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
}

export async function logoutUser(userId: string, refreshToken?: string): Promise<void> {
  if (refreshToken) {
    await revokeRefreshToken(userId, refreshToken);
  } else {
    await revokeAllUserRefreshTokens(userId);
  }
  logger.info({ userId }, 'User logged out');
}

export async function getUserProfile(userId: string): Promise<{ id: string; email: string; name: string | null; createdAt: Date }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, createdAt: true },
  });
  if (!user) throw new NotFoundError('User');
  return user;
}

function createEmailTransporter(): nodemailer.Transporter {
  return nodemailer.createTransport({
    host: config.MAILPIT_HOST,
    port: config.MAILPIT_PORT,
    secure: false,
  });
}

function generateToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function createEmailToken(userId: string, type: string, expiresInHours: number): Promise<string> {
  const token = generateToken();
  const tokenHash = await hashPassword(token);
  const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);
  
  await prisma.emailToken.create({
    data: {
      userId,
      tokenHash,
      type,
      expiresAt,
    },
  });
  
  return token;
}

async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  const transporter = createEmailTransporter();
  await transporter.sendMail({
    from: config.MAIL_FROM,
    to,
    subject,
    html,
  });
  logger.debug({ to, subject }, 'Email sent');
}

export async function sendVerificationEmail(userId: string, email: string): Promise<void> {
  const token = await createEmailToken(userId, 'verification', 24);
  const verifyUrl = `http://localhost:3000/auth/verify-email?token=${token}`;
  
  const html = `
    <h1>Verify your email address</h1>
    <p>Click the link below to verify your email:</p>
    <p><a href="${verifyUrl}">${verifyUrl}</a></p>
    <p>This link expires in 24 hours.</p>
  `;
  
  await sendEmail(email, 'Verify your email address', html);
  logger.info({ userId }, 'Verification email sent');
}

export async function verifyEmail(input: VerifyEmailInput): Promise<void> {
  const tokens = await prisma.emailToken.findMany({
    where: { type: 'verification', usedAt: null },
  });
  
  for (const stored of tokens) {
    const isMatch = await verifyPassword(input.token, stored.tokenHash);
    if (isMatch && stored.expiresAt > new Date()) {
      const user = await prisma.user.findUnique({
        where: { id: stored.userId },
        select: { id: true, email: true, name: true },
      });
      
      await prisma.$transaction([
        prisma.user.update({
          where: { id: stored.userId },
          data: { isEmailVerified: true },
        }),
        prisma.emailToken.update({
          where: { id: stored.id },
          data: { usedAt: new Date() },
        }),
      ]);
      logger.info({ userId: stored.userId }, 'Email verified');
      
      // Publish user.registered event
      if (user) {
        const publisher = createEventPublisher();
        const userRegisteredEvent: UserRegisteredEvent = {
          type: EVENT_CHANNELS.USER_REGISTERED,
          payload: {
            userId: user.id,
            email: user.email,
            name: user.name,
            registeredAt: new Date().toISOString(),
          },
        };
        await publisher.publish(EVENT_CHANNELS.USER_REGISTERED, userRegisteredEvent).catch((err) => {
          logger.error({ userId: user.id, err }, 'Failed to publish user.registered event');
        });
      }
      
      return;
    }
  }
  
  throw new AuthenticationError('Invalid or expired verification token');
}

export async function resendVerificationEmail(input: { email: string }): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  
  if (!user) {
    logger.warn({ email: input.email }, 'Resend verification requested for non-existent user');
    return;
  }
  
  if (user.isEmailVerified) {
    logger.info({ userId: user.id }, 'Resend verification skipped: email already verified');
    return;
  }
  
  // Revoke any existing unused verification tokens for this user
  await prisma.emailToken.updateMany({
    where: { userId: user.id, type: 'verification', usedAt: null },
    data: { usedAt: new Date() },
  });
  
  await sendVerificationEmail(user.id, user.email);
  logger.info({ userId: user.id }, 'Verification email resent');
}

export async function requestPasswordReset(input: ForgotPasswordInput): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  
  if (!user) {
    logger.warn({ email: input.email }, 'Password reset requested for non-existent user');
    return;
  }
  
  const token = await createEmailToken(user.id, 'password_reset', 1);
  const resetUrl = `http://localhost:3000/auth/reset-password?token=${token}`;
  
  const html = `
    <h1>Reset your password</h1>
    <p>Click the link below to reset your password:</p>
    <p><a href="${resetUrl}">${resetUrl}</a></p>
    <p>This link expires in 1 hour.</p>
    <p>If you didn't request this, please ignore this email.</p>
  `;
  
  await sendEmail(user.email, 'Reset your password', html);
  logger.info({ userId: user.id }, 'Password reset email sent');
}

export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  const tokens = await prisma.emailToken.findMany({
    where: { type: 'password_reset', usedAt: null },
  });
  
  for (const stored of tokens) {
    const isMatch = await verifyPassword(input.token, stored.tokenHash);
    if (isMatch && stored.expiresAt > new Date()) {
      const passwordHash = await hashPassword(input.password);
      
      await prisma.$transaction([
        prisma.user.update({
          where: { id: stored.userId },
          data: { passwordHash },
        }),
        prisma.emailToken.update({
          where: { id: stored.id },
          data: { usedAt: new Date() },
        }),
      ]);
      
      await revokeAllUserRefreshTokens(stored.userId);
      logger.info({ userId: stored.userId }, 'Password reset completed');
      return;
    }
  }
  
  throw new AuthenticationError('Invalid or expired reset token');
}

export async function verifyAccessToken(token: string): Promise<TokenPayload> {
  try {
    const payload = await verifyToken(token);
    
    // Check if user still exists and is active
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, isEmailVerified: true },
    });
    
    if (!user) {
      throw new AuthenticationError('User not found');
    }
    
    if (!user.isEmailVerified) {
      throw new AuthenticationError('Email not verified');
    }
    
    return payload;
  } catch (err) {
    if (err instanceof AuthenticationError) {
      throw err;
    }
    throw new AuthenticationError('Invalid or expired access token');
  }
}
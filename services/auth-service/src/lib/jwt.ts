import { SignJWT, jwtVerify, importPKCS8, importSPKI, JWTPayload, KeyLike } from 'jose';
import * as bcryptjs from 'bcryptjs';
import { config } from '../config';
import { prisma } from './prisma';
import { logger } from './logger';

const ALGORITHM = 'RS256';
const REFRESH_TOKEN_HASH_ROUNDS = 12;

let privateKey: KeyLike | null = null;
let publicKey: KeyLike | null = null;

async function getPrivateKey(): Promise<KeyLike> {
  if (privateKey) return privateKey;
  privateKey = await importPKCS8(config.JWT_PRIVATE_KEY, ALGORITHM);
  return privateKey;
}

async function getPublicKey(): Promise<KeyLike> {
  if (publicKey) return publicKey;
  publicKey = await importSPKI(config.JWT_PUBLIC_KEY, ALGORITHM);
  return publicKey;
}

export interface TokenPayload extends JWTPayload {
  sub: string;
  email: string;
  role: string;
  workspaceId?: string;
  isEmailVerified: boolean;
}

export async function signAccessToken(payload: TokenPayload): Promise<string> {
  const key = await getPrivateKey();
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: ALGORITHM })
    .setIssuedAt()
    .setExpirationTime(config.JWT_ACCESS_EXPIRY)
    .setSubject(payload.sub)
    .sign(key);
}

export async function signRefreshToken(payload: TokenPayload): Promise<string> {
  const key = await getPrivateKey();
  return new SignJWT({ ...payload, type: 'refresh' })
    .setProtectedHeader({ alg: ALGORITHM })
    .setIssuedAt()
    .setExpirationTime(config.JWT_REFRESH_EXPIRY)
    .setSubject(payload.sub)
    .sign(key);
}

export async function verifyToken(token: string): Promise<TokenPayload> {
  const key = await getPublicKey();
  const { payload } = await jwtVerify(token, key, { algorithms: [ALGORITHM] });
  return payload as TokenPayload;
}

export async function verifyRefreshToken(token: string): Promise<TokenPayload> {
  const key = await getPublicKey();
  const { payload } = await jwtVerify(token, key, { algorithms: [ALGORITHM] });
  if (payload.type !== 'refresh') {
    throw new Error('Invalid token type');
  }
  return payload as TokenPayload;
}

export async function hashRefreshToken(token: string): Promise<string> {
  return bcryptjs.hash(token, REFRESH_TOKEN_HASH_ROUNDS);
}

export async function verifyRefreshTokenHash(token: string, hash: string): Promise<boolean> {
  return bcryptjs.compare(token, hash);
}

export async function storeRefreshToken(userId: string, refreshToken: string, expiresAt: Date): Promise<void> {
  const tokenHash = await hashRefreshToken(refreshToken);
  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },
  });
  logger.debug({ userId }, 'Refresh token stored');
}

export async function revokeRefreshToken(userId: string, refreshToken: string): Promise<boolean> {
  const tokens = await prisma.refreshToken.findMany({
    where: { userId, revokedAt: null },
  });

  for (const stored of tokens) {
    const isMatch = await verifyRefreshTokenHash(refreshToken, stored.tokenHash);
    if (isMatch) {
      await prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      });
      logger.debug({ userId, tokenId: stored.id }, 'Refresh token revoked');
      return true;
    }
  }
  return false;
}

export async function revokeAllUserRefreshTokens(userId: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  logger.info({ userId }, 'All refresh tokens revoked for user');
}

export async function isRefreshTokenValid(refreshToken: string): Promise<{ valid: boolean; userId?: string }> {
  try {
    const payload = await verifyRefreshToken(refreshToken);
    const tokens = await prisma.refreshToken.findMany({
      where: { userId: payload.sub, revokedAt: null },
    });

    for (const stored of tokens) {
      const isMatch = await verifyRefreshTokenHash(refreshToken, stored.tokenHash);
      if (isMatch && stored.expiresAt > new Date()) {
        return { valid: true, userId: payload.sub };
      }
    }
    return { valid: false };
  } catch {
    return { valid: false };
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcryptjs.hash(password, config.BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcryptjs.compare(password, hash);
}
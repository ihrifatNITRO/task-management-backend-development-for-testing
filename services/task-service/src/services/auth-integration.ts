import { importSPKI, jwtVerify, JWTPayload, CryptoKey } from 'jose';
import { httpClient } from '../lib/http-client';
import { config } from '../config';
import { logger } from '../lib/logger';
import { AuthenticationError } from '../lib/errors';

export interface TokenPayload extends JWTPayload {
  sub: string;
  email: string;
  role: string;
  workspaceId?: string;
  isEmailVerified: boolean;
}

let cachedPublicKey: CryptoKey | null = null;
let publicKeyLoadedAt = 0;
const PUBLIC_KEY_TTL_MS = 60 * 60 * 1000; // 1 hour

async function getPublicKey(): Promise<CryptoKey> {
  const now = Date.now();
  
  if (cachedPublicKey && (now - publicKeyLoadedAt) < PUBLIC_KEY_TTL_MS) {
    return cachedPublicKey;
  }

  try {
    cachedPublicKey = await importSPKI(config.JWT_PUBLIC_KEY, 'RS256');
    publicKeyLoadedAt = now;
    logger.debug('Loaded JWT public key from config');
    return cachedPublicKey;
  } catch (err) {
    logger.error({ err }, 'Failed to import JWT public key from config');
    throw new AuthenticationError('Invalid JWT public key configuration');
  }
}

export async function verifyTokenLocally(token: string): Promise<TokenPayload> {
  const key = await getPublicKey();
  const { payload } = await jwtVerify(token, key, { algorithms: ['RS256'] });
  return payload as TokenPayload;
}

export async function verifyTokenRemotely(token: string, requestId?: string): Promise<TokenPayload> {
  try {
    const options = requestId ? { requestId } : undefined;
    const response = await httpClient.auth.get<{ valid: boolean; payload: TokenPayload }>(
      '/api/v1/auth/verify',
      {
        ...options,
        headers: {
          authorization: `Bearer ${token}`,
        },
      }
    );

    if (!response.valid || !response.payload) {
      throw new AuthenticationError('Invalid or expired access token');
    }

    logger.debug({ requestId }, 'Token verified via Auth Service');
    return response.payload;
  } catch (err) {
    logger.warn({ requestId, err }, 'Remote token verification failed');
    throw new AuthenticationError('Token verification failed');
  }
}

export async function verifyToken(token: string, requestId?: string): Promise<TokenPayload> {
  try {
    return await verifyTokenLocally(token);
  } catch (localErr) {
    logger.warn({ requestId, err: localErr }, 'Local token verification failed, falling back to Auth Service');
    
    try {
      return await verifyTokenRemotely(token, requestId);
    } catch (remoteErr) {
      logger.error({ requestId, err: remoteErr }, 'Both local and remote token verification failed');
      throw new AuthenticationError('Invalid or expired access token');
    }
  }
}

export function invalidatePublicKeyCache(): void {
  cachedPublicKey = null;
  publicKeyLoadedAt = 0;
  logger.debug('Invalidated JWT public key cache');
}
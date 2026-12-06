import { httpClient } from '../lib/http-client';
import { logger } from '../lib/logger';
import { NotFoundError } from '../lib/errors';

export interface ProjectResponse {
  id: string;
  name: string;
  key: string;
  description: string | null;
  workspaceId: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

const PROJECT_KEY_CACHE = new Map<string, { key: string; expiresAt: number }>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export async function getProjectKey(projectId: string, requestId?: string): Promise<string> {
  const now = Date.now();
  const cached = PROJECT_KEY_CACHE.get(projectId);

  if (cached && cached.expiresAt > now) {
    logger.debug({ projectId }, 'Returning cached project key');
    return cached.key;
  }

  try {
    const options = requestId ? { requestId } : undefined;
    const response = await httpClient.project.get<{ project: ProjectResponse }>(`/api/v1/projects/${projectId}`, options);
    const projectKey = response.project.key;

    PROJECT_KEY_CACHE.set(projectId, { key: projectKey, expiresAt: now + CACHE_TTL_MS });
    logger.debug({ projectId, key: projectKey }, 'Fetched and cached project key');
    return projectKey;
  } catch (error) {
    logger.warn({ projectId, error }, 'Failed to fetch project key from Project Service');

    if (cached) {
      logger.info({ projectId }, 'Returning stale cached project key as fallback');
      return cached.key;
    }

    throw new NotFoundError('Project');
  }
}

export function invalidateProjectKeyCache(projectId: string): void {
  PROJECT_KEY_CACHE.delete(projectId);
  logger.debug({ projectId }, 'Invalidated project key cache');
}
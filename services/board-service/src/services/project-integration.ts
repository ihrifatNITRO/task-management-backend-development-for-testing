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

export async function getProject(projectId: string, requestId?: string): Promise<ProjectResponse> {
  try {
    const options = requestId ? { requestId } : undefined;
    const response = await httpClient.project.get<{ project: ProjectResponse }>(`/api/v1/projects/${projectId}`, options);
    return response.project;
  } catch (error) {
    logger.warn({ projectId, error }, 'Failed to fetch project from Project Service');
    throw new NotFoundError('Project');
  }
}

export async function getProjectWorkspaceId(projectId: string, requestId?: string): Promise<string> {
  const project = await getProject(projectId, requestId);
  return project.workspaceId;
}
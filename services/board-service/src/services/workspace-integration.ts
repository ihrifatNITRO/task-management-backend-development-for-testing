import { httpClient } from '../lib/http-client';
import { logger } from '../lib/logger';
import { NotFoundError, AuthorizationError } from '../lib/errors';

export interface WorkspaceMemberResponse {
  id: string;
  workspaceId: string;
  userId: string;
  role: string;
  joinedAt: string;
}

export async function getWorkspaceMember(
  workspaceId: string,
  userId: string,
  requestId?: string
): Promise<WorkspaceMemberResponse> {
  try {
    const options = requestId ? { requestId } : undefined;
    const response = await httpClient.workspace.get<{ members: WorkspaceMemberResponse[] }>(
      `/api/v1/workspaces/${workspaceId}/members`,
      options
    );

    const member = response.members.find((m) => m.userId === userId);
    if (!member) {
      throw new NotFoundError('Workspace member');
    }

    return member;
  } catch (error) {
    logger.warn({ workspaceId, userId, error }, 'Failed to fetch workspace member');
    throw new NotFoundError('Workspace member');
  }
}

export async function verifyWorkspaceMembership(
  workspaceId: string,
  userId: string,
  requiredRoles: string[] = ['owner', 'admin', 'member', 'viewer'],
  requestId?: string
): Promise<WorkspaceMemberResponse> {
  const member = await getWorkspaceMember(workspaceId, userId, requestId);

  if (!requiredRoles.includes(member.role)) {
    logger.warn({ workspaceId, userId, role: member.role, requiredRoles }, 'Insufficient workspace role');
    throw new AuthorizationError('Insufficient permissions for this workspace');
  }

  return member;
}
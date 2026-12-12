import { Request, Response, NextFunction } from 'express';
import {
  createWorkspace,
  getWorkspaceById,
  listWorkspaces,
  updateWorkspace,
  deleteWorkspace,
  addMember,
  listMembers,
  updateMemberRole,
  removeMember,
} from '../services/workspace.service';
import { logger } from '../lib/logger';
import { getRequestId } from '../middleware/request-id';
import { AuthenticatedRequest } from '../middleware/auth';
import {
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
  GetWorkspaceInput,
  DeleteWorkspaceInput,
  ListWorkspacesInput,
  AddMemberInput,
  UpdateMemberInput,
} from '../validators/workspace.validators';

export async function createWorkspaceController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.body as CreateWorkspaceInput;
    const workspace = await createWorkspace(userId, input);
    logger.info({ requestId, workspaceId: workspace.id, userId }, 'Workspace created');
    res.status(201).json({ workspace });
  } catch (err) {
    next(err);
  }
}

export async function getWorkspaceController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.params as GetWorkspaceInput;
    const workspace = await getWorkspaceById(input);
    res.json({ workspace });
  } catch (err) {
    next(err);
  }
}

export async function listWorkspacesController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 10;
    const input: ListWorkspacesInput = { page, limit };
    const result = await listWorkspaces(userId, input);
    logger.info({ requestId, userId, count: result.workspaces.length }, 'Workspaces listed');
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function updateWorkspaceController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const params = req.params as GetWorkspaceInput;
    const input = req.body as UpdateWorkspaceInput;
    const workspace = await updateWorkspace(userId, { ...input, workspaceId: params.workspaceId });
    logger.info({ requestId, workspaceId: workspace.id, userId }, 'Workspace updated');
    res.json({ workspace });
  } catch (err) {
    next(err);
  }
}

export async function deleteWorkspaceController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.params as DeleteWorkspaceInput;
    await deleteWorkspace(userId, input);
    logger.info({ requestId, workspaceId: input.workspaceId, userId }, 'Workspace deleted');
    res.json({ message: 'Workspace deleted' });
  } catch (err) {
    next(err);
  }
}

export async function addMemberController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const params = req.params as GetWorkspaceInput;
    const input = req.body as AddMemberInput;
    const member = await addMember(userId, { ...input, workspaceId: params.workspaceId });
    logger.info({ requestId, workspaceId: params.workspaceId, targetUserId: input.userId, userId }, 'Member added');
    res.status(201).json({
      message: 'User added to workspace successfully',
      userId: input.userId,
      role: input.role,
    });
  } catch (err) {
    next(err);
  }
}

export async function listMembersController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.params as GetWorkspaceInput;
    const members = await listMembers(input.workspaceId);
    res.json({ members });
  } catch (err) {
    next(err);
  }
}

export async function updateMemberRoleController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const callerUserId = authReq.user?.sub;
    if (!callerUserId) throw new Error('User not authenticated');

    const params = req.params as GetWorkspaceInput & { userId: string };
    const input = req.body as UpdateMemberInput;
    const member = await updateMemberRole(callerUserId, { ...input, workspaceId: params.workspaceId, userId: params.userId });
    logger.info({ requestId, workspaceId: params.workspaceId, targetUserId: params.userId, callerUserId }, 'Member role updated');
    res.json({ member });
  } catch (err) {
    next(err);
  }
}

export async function removeMemberController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const callerUserId = authReq.user?.sub;
    if (!callerUserId) throw new Error('User not authenticated');

    const params = req.params as GetWorkspaceInput & { userId: string };
    await removeMember(callerUserId, { ...params, workspaceId: params.workspaceId });
    logger.info({ requestId, workspaceId: params.workspaceId, targetUserId: params.userId, callerUserId }, 'Member removed');
    res.json({ message: 'Member removed' });
  } catch (err) {
    next(err);
  }
}

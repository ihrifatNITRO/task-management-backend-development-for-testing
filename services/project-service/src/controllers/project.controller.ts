import { Request, Response, NextFunction } from 'express';
import {
  createProject,
  getProjectById,
  listProjects,
  updateProject,
  deleteProject,
  addMember,
  listMembers,
  updateMemberRole,
  removeMember,
} from '../services/project.service';
import { logger } from '../lib/logger';
import { getRequestId } from '../middleware/request-id';
import { AuthenticatedRequest } from '../middleware/auth';
import {
  CreateProjectInput,
  UpdateProjectInput,
  GetProjectInput,
  DeleteProjectInput,
  ListProjectsInput,
  AddMemberInput,
  UpdateMemberInput,
} from '../validators/project.validators';

export async function createProjectController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.body as CreateProjectInput;
    const project = await createProject(userId, input);
    logger.info({ requestId, projectId: project.id, userId }, 'Project created');
    res.status(201).json({ project });
  } catch (err) {
    next(err);
  }
}

export async function getProjectController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.params as GetProjectInput;
    const project = await getProjectById(input);
    res.json({ project });
  } catch (err) {
    next(err);
  }
}

export async function listProjectsController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.query as unknown as ListProjectsInput;
    const result = await listProjects(userId, input);
    logger.info({ requestId, userId, count: result.projects.length }, 'Projects listed');
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function updateProjectController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const params = req.params as GetProjectInput;
    const input = req.body as UpdateProjectInput;
    const project = await updateProject(userId, { ...input, projectId: params.projectId });
    logger.info({ requestId, projectId: project.id, userId }, 'Project updated');
    res.json({ project });
  } catch (err) {
    next(err);
  }
}

export async function deleteProjectController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.params as DeleteProjectInput;
    await deleteProject(userId, input);
    logger.info({ requestId, projectId: input.projectId, userId }, 'Project deleted');
    res.json({ message: 'Project deleted' });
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

    const params = req.params as GetProjectInput;
    const input = req.body as AddMemberInput;
    const member = await addMember(userId, { ...input, projectId: params.projectId });
    logger.info({ requestId, projectId: params.projectId, targetUserId: input.userId, userId }, 'Member added');
    res.status(201).json({ member });
  } catch (err) {
    next(err);
  }
}

export async function listMembersController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.params as GetProjectInput;
    const members = await listMembers(input.projectId);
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

    const params = req.params as GetProjectInput & { userId: string };
    const input = req.body as UpdateMemberInput;
    const member = await updateMemberRole(callerUserId, { ...input, projectId: params.projectId, userId: params.userId });
    logger.info({ requestId, projectId: params.projectId, targetUserId: params.userId, callerUserId }, 'Member role updated');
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

    const params = req.params as GetProjectInput & { userId: string };
    await removeMember(callerUserId, { ...params, projectId: params.projectId });
    logger.info({ requestId, projectId: params.projectId, targetUserId: params.userId, callerUserId }, 'Member removed');
    res.json({ message: 'Member removed' });
  } catch (err) {
    next(err);
  }
}

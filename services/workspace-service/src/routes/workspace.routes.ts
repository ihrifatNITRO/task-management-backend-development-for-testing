import { Router, Request, Response, NextFunction } from 'express';
import {
  createWorkspaceSchema,
  updateWorkspaceSchema,
  getWorkspaceSchema,
  deleteWorkspaceSchema,
  listWorkspacesSchema,
  addMemberSchema,
  updateMemberSchema,
  removeMemberSchema,
} from '../validators/workspace.validators';
import {
  createWorkspaceController,
  getWorkspaceController,
  listWorkspacesController,
  updateWorkspaceController,
  deleteWorkspaceController,
  addMemberController,
  listMembersController,
  updateMemberRoleController,
  removeMemberController,
} from '../controllers/workspace.controller';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';

export const workspaceRouter = Router();

workspaceRouter.get('/', validate(listWorkspacesSchema), authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  await listWorkspacesController(req, res, next);
});

workspaceRouter.post('/', authMiddleware, validate(createWorkspaceSchema), async (req: Request, res: Response, next: NextFunction) => {
  await createWorkspaceController(req, res, next);
});

workspaceRouter.get('/:workspaceId', validate(getWorkspaceSchema), async (req: Request, res: Response, next: NextFunction) => {
  await getWorkspaceController(req, res, next);
});

workspaceRouter.patch('/:workspaceId', authMiddleware, validate(updateWorkspaceSchema), async (req: Request, res: Response, next: NextFunction) => {
  await updateWorkspaceController(req, res, next);
});

workspaceRouter.delete('/:workspaceId', authMiddleware, validate(deleteWorkspaceSchema), async (req: Request, res: Response, next: NextFunction) => {
  await deleteWorkspaceController(req, res, next);
});

workspaceRouter.get('/:workspaceId/members', authMiddleware, validate(getWorkspaceSchema), async (req: Request, res: Response, next: NextFunction) => {
  await listMembersController(req, res, next);
});

workspaceRouter.post('/:workspaceId/members', authMiddleware, validate(addMemberSchema), async (req: Request, res: Response, next: NextFunction) => {
  await addMemberController(req, res, next);
});

workspaceRouter.patch('/:workspaceId/members/:userId', authMiddleware, validate(updateMemberSchema), async (req: Request, res: Response, next: NextFunction) => {
  await updateMemberRoleController(req, res, next);
});

workspaceRouter.delete('/:workspaceId/members/:userId', authMiddleware, validate(removeMemberSchema), async (req: Request, res: Response, next: NextFunction) => {
  await removeMemberController(req, res, next);
});

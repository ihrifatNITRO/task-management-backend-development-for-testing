import { Router, Request, Response, NextFunction } from 'express';
import {
  createProjectSchema,
  updateProjectSchema,
  getProjectSchema,
  deleteProjectSchema,
  listProjectsSchema,
  addMemberSchema,
  updateMemberSchema,
  removeMemberSchema,
} from '../validators/project.validators';
import {
  createProjectController,
  getProjectController,
  listProjectsController,
  updateProjectController,
  deleteProjectController,
  addMemberController,
  listMembersController,
  updateMemberRoleController,
  removeMemberController,
} from '../controllers/project.controller';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';

export const projectRouter = Router();

projectRouter.get('/', validate(listProjectsSchema), async (req: Request, res: Response, next: NextFunction) => {
  await listProjectsController(req, res, next);
});

projectRouter.post('/', authMiddleware, validate(createProjectSchema), async (req: Request, res: Response, next: NextFunction) => {
  await createProjectController(req, res, next);
});

projectRouter.get('/:projectId', validate(getProjectSchema), async (req: Request, res: Response, next: NextFunction) => {
  await getProjectController(req, res, next);
});

projectRouter.patch('/:projectId', authMiddleware, validate(updateProjectSchema), async (req: Request, res: Response, next: NextFunction) => {
  await updateProjectController(req, res, next);
});

projectRouter.delete('/:projectId', authMiddleware, validate(deleteProjectSchema), async (req: Request, res: Response, next: NextFunction) => {
  await deleteProjectController(req, res, next);
});

projectRouter.get('/:projectId/members', authMiddleware, validate(getProjectSchema), async (req: Request, res: Response, next: NextFunction) => {
  await listMembersController(req, res, next);
});

projectRouter.post('/:projectId/members', authMiddleware, validate(addMemberSchema), async (req: Request, res: Response, next: NextFunction) => {
  await addMemberController(req, res, next);
});

projectRouter.patch('/:projectId/members/:userId', authMiddleware, validate(updateMemberSchema), async (req: Request, res: Response, next: NextFunction) => {
  await updateMemberRoleController(req, res, next);
});

projectRouter.delete('/:projectId/members/:userId', authMiddleware, validate(removeMemberSchema), async (req: Request, res: Response, next: NextFunction) => {
  await removeMemberController(req, res, next);
});

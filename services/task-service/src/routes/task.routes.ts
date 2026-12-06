import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';
import {
  createTaskSchema,
  updateTaskSchema,
  getTaskSchema,
  deleteTaskSchema,
  listTasksSchema,
  createSubtaskSchema,
  updateSubtaskSchema,
  deleteSubtaskSchema,
  createLabelSchema,
  addTaskLabelSchema,
  removeTaskLabelSchema,
  createTaskRelationSchema,
  addTaskWatcherSchema,
  removeTaskWatcherSchema,
} from '../validators/task.validators';
import {
  createTaskController,
  getTaskController,
  listTasksController,
  updateTaskController,
  deleteTaskController,
  createSubtaskController,
  updateSubtaskController,
  deleteSubtaskController,
  createLabelController,
  addTaskLabelController,
  removeTaskLabelController,
  createTaskRelationController,
  addTaskWatcherController,
  removeTaskWatcherController,
} from '../controllers/task.controller';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';

export const taskRouter = Router();

// Task routes
taskRouter.get('/', validate(listTasksSchema), async (req: Request, res: Response, next: NextFunction) => {
  await listTasksController(req, res, next);
});

taskRouter.post('/', authMiddleware, validate(createTaskSchema), async (req: Request, res: Response, next: NextFunction) => {
  await createTaskController(req, res, next);
});

taskRouter.get('/:taskId', validate(getTaskSchema), async (req: Request, res: Response, next: NextFunction) => {
  await getTaskController(req, res, next);
});

taskRouter.patch('/:taskId', authMiddleware, validate(updateTaskSchema), async (req: Request, res: Response, next: NextFunction) => {
  await updateTaskController(req, res, next);
});

taskRouter.delete('/:taskId', authMiddleware, validate(deleteTaskSchema), async (req: Request, res: Response, next: NextFunction) => {
  await deleteTaskController(req, res, next);
});

// Subtask routes
taskRouter.get('/:taskId/subtasks', authMiddleware, validate(getTaskSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const taskId = req.params.taskId;
    if (!taskId) throw new Error('Task ID is required');
    const subtasks = await prisma.subtask.findMany({
      where: { taskId },
      orderBy: { position: 'asc' },
    });
    res.json({ subtasks });
  } catch (err) {
    next(err);
  }
});

taskRouter.post('/:taskId/subtasks', authMiddleware, validate(createSubtaskSchema), async (req: Request, res: Response, next: NextFunction) => {
  await createSubtaskController(req, res, next);
});

taskRouter.patch('/:taskId/subtasks/:subtaskId', authMiddleware, validate(updateSubtaskSchema), async (req: Request, res: Response, next: NextFunction) => {
  await updateSubtaskController(req, res, next);
});

taskRouter.delete('/:taskId/subtasks/:subtaskId', authMiddleware, validate(deleteSubtaskSchema), async (req: Request, res: Response, next: NextFunction) => {
  await deleteSubtaskController(req, res, next);
});

// Label routes
taskRouter.post('/labels', authMiddleware, validate(createLabelSchema), async (req: Request, res: Response, next: NextFunction) => {
  await createLabelController(req, res, next);
});

taskRouter.post('/:taskId/labels', authMiddleware, validate(addTaskLabelSchema), async (req: Request, res: Response, next: NextFunction) => {
  await addTaskLabelController(req, res, next);
});

taskRouter.delete('/:taskId/labels/:labelId', authMiddleware, validate(removeTaskLabelSchema), async (req: Request, res: Response, next: NextFunction) => {
  await removeTaskLabelController(req, res, next);
});

// Task relation routes
taskRouter.post('/:taskId/relations', authMiddleware, validate(createTaskRelationSchema), async (req: Request, res: Response, next: NextFunction) => {
  await createTaskRelationController(req, res, next);
});

// Task watcher routes
taskRouter.post('/:taskId/watchers', authMiddleware, validate(addTaskWatcherSchema), async (req: Request, res: Response, next: NextFunction) => {
  await addTaskWatcherController(req, res, next);
});

taskRouter.delete('/:taskId/watchers/:userId', authMiddleware, validate(removeTaskWatcherSchema), async (req: Request, res: Response, next: NextFunction) => {
  await removeTaskWatcherController(req, res, next);
});

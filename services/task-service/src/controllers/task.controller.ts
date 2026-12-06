import { Request, Response, NextFunction } from 'express';
import {
  createTask,
  getTaskById,
  listTasks,
  updateTask,
  deleteTask,
  createSubtask,
  updateSubtask,
  deleteSubtask,
  createLabel,
  addTaskLabel,
  removeTaskLabel,
  createTaskRelation,
  addTaskWatcher,
  removeTaskWatcher,
} from '../services/task.service';
import { logger } from '../lib/logger';
import { getRequestId } from '../middleware/request-id';
import { AuthenticatedRequest } from '../middleware/auth';
import {
  CreateTaskInput,
  UpdateTaskInput,
  GetTaskInput,
  DeleteTaskInput,
  ListTasksInput,
  CreateSubtaskInput,
  UpdateSubtaskInput,
  CreateLabelInput,
  AddTaskLabelInput,
  CreateTaskRelationInput,
  AddTaskWatcherInput,
} from '../validators/task.validators';

export async function createTaskController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.body as CreateTaskInput;
    const task = await createTask(userId, input, requestId);
    logger.info({ requestId, taskId: task.id, key: task.key, userId }, 'Task created');
    res.status(201).json({ task });
  } catch (err) {
    next(err);
  }
}

export async function getTaskController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.params as GetTaskInput;
    const task = await getTaskById(input);
    res.json({ task });
  } catch (err) {
    next(err);
  }
}

export async function listTasksController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.query as unknown as ListTasksInput;
    const result = await listTasks(userId, input);
    logger.info({ requestId, userId, count: result.tasks.length }, 'Tasks listed');
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function updateTaskController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const params = req.params as GetTaskInput;
    const input = req.body as UpdateTaskInput;
    const task = await updateTask(userId, { ...input, taskId: params.taskId }, requestId);
    logger.info({ requestId, taskId: task.id, userId }, 'Task updated');
    res.json({ task });
  } catch (err) {
    next(err);
  }
}

export async function deleteTaskController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.params as DeleteTaskInput;
    await deleteTask(userId, input);
    logger.info({ requestId, taskId: input.taskId, userId }, 'Task deleted');
    res.json({ message: 'Task deleted' });
  } catch (err) {
    next(err);
  }
}

export async function createSubtaskController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const params = req.params as GetTaskInput;
    const input = req.body as CreateSubtaskInput;
    const subtask = await createSubtask(params.taskId, input);
    logger.info({ requestId, taskId: params.taskId, subtaskId: subtask.id }, 'Subtask created');
    res.status(201).json({ subtask });
  } catch (err) {
    next(err);
  }
}

export async function updateSubtaskController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const params = req.params as GetTaskInput & { subtaskId: string };
    const input = req.body as UpdateSubtaskInput;
    const subtask = await updateSubtask(params.taskId, { ...input, subtaskId: params.subtaskId });
    logger.info({ requestId, taskId: params.taskId, subtaskId: subtask.id }, 'Subtask updated');
    res.json({ subtask });
  } catch (err) {
    next(err);
  }
}

export async function deleteSubtaskController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const params = req.params as GetTaskInput & { subtaskId: string };
    await deleteSubtask(params.taskId, { taskId: params.taskId, subtaskId: params.subtaskId });
    logger.info({ requestId, taskId: params.taskId, subtaskId: params.subtaskId }, 'Subtask deleted');
    res.json({ message: 'Subtask deleted' });
  } catch (err) {
    next(err);
  }
}

export async function createLabelController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.body as CreateLabelInput;
    const label = await createLabel(userId, input);
    logger.info({ requestId, labelId: label.id, userId }, 'Label created');
    res.status(201).json({ label });
  } catch (err) {
    next(err);
  }
}

export async function addTaskLabelController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const params = req.params as GetTaskInput;
    const input = req.body as AddTaskLabelInput;
    await addTaskLabel(params.taskId, input);
    logger.info({ requestId, taskId: params.taskId, labelId: input.labelId }, 'Label added to task');
    res.json({ message: 'Label added' });
  } catch (err) {
    next(err);
  }
}

export async function removeTaskLabelController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const params = req.params as GetTaskInput & { labelId: string };
    await removeTaskLabel(params.taskId, { taskId: params.taskId, labelId: params.labelId });
    logger.info({ requestId, taskId: params.taskId, labelId: params.labelId }, 'Label removed from task');
    res.json({ message: 'Label removed' });
  } catch (err) {
    next(err);
  }
}

export async function createTaskRelationController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const params = req.params as GetTaskInput;
    const input = req.body as CreateTaskRelationInput;
    const relation = await createTaskRelation(userId, { ...input, taskId: params.taskId });
    logger.info({ requestId, taskId: params.taskId, targetId: input.targetId, userId }, 'Task relation created');
    res.status(201).json({ relation });
  } catch (err) {
    next(err);
  }
}

export async function addTaskWatcherController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const params = req.params as GetTaskInput;
    const input = req.body as AddTaskWatcherInput;
    await addTaskWatcher(params.taskId, input);
    logger.info({ requestId, taskId: params.taskId, userId: input.userId }, 'Watcher added to task');
    res.json({ message: 'Watcher added' });
  } catch (err) {
    next(err);
  }
}

export async function removeTaskWatcherController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const params = req.params as GetTaskInput & { userId: string };
    await removeTaskWatcher(params.taskId, { taskId: params.taskId, userId: params.userId });
    logger.info({ requestId, taskId: params.taskId, userId: params.userId }, 'Watcher removed from task');
    res.json({ message: 'Watcher removed' });
  } catch (err) {
    next(err);
  }
}

import { httpClient } from '../lib/http-client';
import { logger } from '../lib/logger';
import { NotFoundError } from '../lib/errors';

export interface TaskResponse {
  id: string;
  key: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  position: number;
  projectId: string;
  boardId: string | null;
  columnId: string | null;
  assigneeId: string | null;
  reporterId: string;
  parentId: string | null;
  dueDate: string | null;
  startDate: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export async function getTask(taskId: string, requestId?: string): Promise<TaskResponse> {
  try {
    const options = requestId ? { requestId } : undefined;
    const response = await httpClient.task.get<{ task: TaskResponse }>(`/api/v1/tasks/${taskId}`, options);
    return response.task;
  } catch (error) {
    logger.warn({ taskId, error }, 'Failed to fetch task from Task Service');
    throw new NotFoundError('Task');
  }
}

export async function verifyTaskExists(taskId: string, requestId?: string): Promise<TaskResponse> {
  return getTask(taskId, requestId);
}
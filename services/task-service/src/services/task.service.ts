import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { NotFoundError, ConflictError } from '../lib/errors';
import { validateBoardAndColumn } from './board-integration';
import { getProjectKey } from './project-integration';
import { createEventPublisher } from '../lib/redis-pubsub';
import {
  TaskCreatedEvent,
  TaskUpdatedEvent,
  TaskMovedEvent,
  TaskDeletedEvent,
  EVENT_CHANNELS,
} from '../types/events';
import {
  CreateTaskInput,
  UpdateTaskInput,
  GetTaskInput,
  DeleteTaskInput,
  ListTasksInput,
  CreateSubtaskInput,
  UpdateSubtaskInput,
  DeleteSubtaskInput,
  CreateLabelInput,
  AddTaskLabelInput,
  RemoveTaskLabelInput,
  CreateTaskRelationInput,
  AddTaskWatcherInput,
  RemoveTaskWatcherInput,
} from '../validators/task.validators';

export interface SubtaskWithPosition {
  id: string;
  taskId: string;
  title: string;
  isDone: boolean;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface LabelWithColor {
  id: string;
  name: string;
  color: string;
  projectId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TaskRelationInfo {
  id: string;
  type: string;
  sourceId: string;
  targetId: string;
  createdAt: Date;
}

export interface TaskWatcherInfo {
  id: string;
  taskId: string;
  userId: string;
  createdAt: Date;
}

export interface TaskWithDetails {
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
  dueDate: Date | null;
  startDate: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  subtasks: SubtaskWithPosition[];
  labels: LabelWithColor[];
  relations: TaskRelationInfo[];
  relatedTo: TaskRelationInfo[];
  watchers: TaskWatcherInfo[];
}

export interface PaginatedTasks {
  tasks: TaskWithDetails[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function createTask(userId: string, input: CreateTaskInput, requestId?: string): Promise<TaskWithDetails> {
  if (input.boardId) {
    await validateBoardAndColumn(input.boardId, input.columnId ?? null, requestId);
  }

  let taskKey: string;
  if (input.key) {
    taskKey = input.key;
  } else {
    const projectKey = await getProjectKey(input.projectId, requestId);
    const maxTask = await prisma.task.findFirst({
      where: { projectId: input.projectId },
      select: { key: true },
      orderBy: { key: 'desc' },
    });
    let nextNumber = 1;
    if (maxTask?.key) {
      const match = maxTask.key.match(/^([A-Z0-9]+)-(\d+)$/);
      if (match && match[1] === projectKey && match[2]) {
        nextNumber = parseInt(match[2], 10) + 1;
      }
    }
    taskKey = `${projectKey}-${nextNumber}`;
  }

  const existingKey = await prisma.task.findUnique({ where: { key: taskKey } });
  if (existingKey) {
    throw new ConflictError('Task key already exists');
  }

  const task = await prisma.task.create({
    data: {
      key: taskKey,
      title: input.title,
      description: input.description ?? null,
      status: input.status ?? 'backlog',
      priority: input.priority ?? 'medium',
      position: input.position ?? 0,
      projectId: input.projectId,
      boardId: input.boardId ?? null,
      columnId: input.columnId ?? null,
      assigneeId: input.assigneeId ?? null,
      reporterId: input.reporterId,
      parentId: input.parentId ?? null,
      dueDate: input.dueDate ? new Date(input.dueDate) : null,
      startDate: input.startDate ? new Date(input.startDate) : null,
    },
    include: {
      childTasks: { orderBy: { position: 'asc' } },
      labels: { include: { label: true } },
      relations: true,
      relatedTo: true,
      watchers: true,
    },
  });

  logger.info({ taskId: task.id, key: task.key, projectId: task.projectId, userId }, 'Task created');

  // Publish task.created event
  const publisher = createEventPublisher();
  const taskCreatedEvent: TaskCreatedEvent = {
    type: EVENT_CHANNELS.TASK_CREATED,
    payload: {
      taskId: task.id,
      key: task.key,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      position: task.position,
      projectId: task.projectId,
      boardId: task.boardId,
      columnId: task.columnId,
      assigneeId: task.assigneeId,
      reporterId: task.reporterId,
      parentId: task.parentId,
      dueDate: task.dueDate?.toISOString() ?? null,
      startDate: task.startDate?.toISOString() ?? null,
      createdAt: task.createdAt.toISOString(),
      updatedAt: task.updatedAt.toISOString(),
    },
  };
  await publisher.publish(EVENT_CHANNELS.TASK_CREATED, taskCreatedEvent).catch((err) => {
    logger.error({ taskId: task.id, err }, 'Failed to publish task.created event');
  });

  return mapTaskWithDetails(task);
}

export async function getTaskById(input: GetTaskInput): Promise<TaskWithDetails> {
  const task = await prisma.task.findUnique({
    where: { id: input.taskId },
    include: {
      childTasks: { orderBy: { position: 'asc' } },
      labels: { include: { label: true } },
      relations: true,
      relatedTo: true,
      watchers: true,
    },
  });
  if (!task) {
    throw new NotFoundError('Task');
  }
  return mapTaskWithDetails(task);
}

export async function listTasks(_userId: string, input: ListTasksInput): Promise<PaginatedTasks> {
  const page = input.page ?? 1;
  const limit = input.limit ?? 10;
  const skip = (page - 1) * limit;

  const whereClause: Record<string, unknown> = {};
  if (input.projectId !== undefined) whereClause.projectId = input.projectId;
  if (input.boardId !== undefined) whereClause.boardId = input.boardId;
  if (input.columnId !== undefined) whereClause.columnId = input.columnId;
  if (input.assigneeId !== undefined) whereClause.assigneeId = input.assigneeId;
  if (input.status !== undefined) whereClause.status = input.status;

  const [tasks, total] = await prisma.$transaction([
    prisma.task.findMany({
      where: whereClause,
      include: {
        childTasks: { orderBy: { position: 'asc' } },
        labels: { include: { label: true } },
        relations: true,
        relatedTo: true,
        watchers: true,
      },
      skip,
      take: limit,
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.task.count({ where: whereClause }),
  ]);

  return {
    tasks: tasks.map((t) => mapTaskWithDetails(t)),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function updateTask(userId: string, input: UpdateTaskInput & { taskId: string }, requestId?: string): Promise<TaskWithDetails> {
  const task = await prisma.task.findUnique({
    where: { id: input.taskId },
  });
  if (!task) {
    throw new NotFoundError('Task');
  }

  if (input.key !== undefined && input.key !== task.key) {
    const existing = await prisma.task.findUnique({ where: { key: input.key } });
    if (existing) {
      throw new ConflictError('Task key already exists');
    }
  }

  const newBoardId = input.boardId ?? task.boardId;
  const newColumnId = input.columnId ?? task.columnId;

  if ((input.boardId !== undefined && input.boardId !== task.boardId) ||
      (input.columnId !== undefined && input.columnId !== task.columnId)) {
    if (newBoardId) {
      await validateBoardAndColumn(newBoardId, newColumnId ?? null, requestId);
    }
  }

  const updateData: Record<string, unknown> = {};
  if (input.key !== undefined) updateData.key = input.key;
  if (input.title !== undefined) updateData.title = input.title;
  if (input.description !== undefined) updateData.description = input.description;
  if (input.status !== undefined) updateData.status = input.status;
  if (input.priority !== undefined) updateData.priority = input.priority;
  if (input.position !== undefined) updateData.position = input.position;
  if (input.boardId !== undefined) updateData.boardId = input.boardId;
  if (input.columnId !== undefined) updateData.columnId = input.columnId;
  if (input.assigneeId !== undefined) updateData.assigneeId = input.assigneeId;
  if (input.dueDate !== undefined) updateData.dueDate = input.dueDate ? new Date(input.dueDate) : null;
  if (input.startDate !== undefined) updateData.startDate = input.startDate ? new Date(input.startDate) : null;
  if (input.completedAt !== undefined) updateData.completedAt = input.completedAt ? new Date(input.completedAt) : null;

  const updated = await prisma.task.update({
    where: { id: input.taskId },
    data: updateData,
    include: {
      childTasks: { orderBy: { position: 'asc' } },
      labels: { include: { label: true } },
      relations: true,
      relatedTo: true,
      watchers: true,
    },
  });

  logger.info({ taskId: updated.id, userId }, 'Task updated');

  // Determine if task was moved (column or board changed)
  const wasMoved = input.columnId !== undefined && input.columnId !== task.columnId;
  const wasBoardChanged = input.boardId !== undefined && input.boardId !== task.boardId;

  if (wasMoved || wasBoardChanged) {
    const publisher = createEventPublisher();
    const taskMovedEvent: TaskMovedEvent = {
      type: EVENT_CHANNELS.TASK_MOVED,
      payload: {
        taskId: updated.id,
        key: updated.key,
        fromColumnId: task.columnId,
        toColumnId: updated.columnId ?? '',
        fromPosition: task.position,
        toPosition: updated.position,
        boardId: updated.boardId ?? '',
        projectId: updated.projectId,
        movedAt: new Date().toISOString(),
      },
    };
    await publisher.publish(EVENT_CHANNELS.TASK_MOVED, taskMovedEvent).catch((err) => {
      logger.error({ taskId: updated.id, err }, 'Failed to publish task.moved event');
    });
  } else {
    // Regular update event
    const publisher = createEventPublisher();
    const changedFields = Object.keys(updateData);
    const taskUpdatedEvent: TaskUpdatedEvent = {
      type: EVENT_CHANNELS.TASK_UPDATED,
      payload: {
        taskId: updated.id,
        key: updated.key,
        title: updated.title,
        description: updated.description,
        status: updated.status,
        priority: updated.priority,
        position: updated.position,
        projectId: updated.projectId,
        boardId: updated.boardId,
        columnId: updated.columnId,
        assigneeId: updated.assigneeId,
        reporterId: updated.reporterId,
        parentId: updated.parentId,
        dueDate: updated.dueDate?.toISOString() ?? null,
        startDate: updated.startDate?.toISOString() ?? null,
        completedAt: updated.completedAt?.toISOString() ?? null,
        changedFields,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    };
    await publisher.publish(EVENT_CHANNELS.TASK_UPDATED, taskUpdatedEvent).catch((err) => {
      logger.error({ taskId: updated.id, err }, 'Failed to publish task.updated event');
    });
  }

  return mapTaskWithDetails(updated);
}

export async function deleteTask(userId: string, input: DeleteTaskInput): Promise<void> {
  const task = await prisma.task.findUnique({
    where: { id: input.taskId },
  });
  if (!task) {
    throw new NotFoundError('Task');
  }

  await prisma.task.delete({ where: { id: input.taskId } });
  logger.info({ taskId: input.taskId, userId }, 'Task deleted');

  // Publish task.deleted event
  const publisher = createEventPublisher();
  const taskDeletedEvent: TaskDeletedEvent = {
    type: EVENT_CHANNELS.TASK_DELETED,
    payload: {
      taskId: task.id,
      projectId: task.projectId,
      deletedAt: new Date().toISOString(),
    },
  };
  await publisher.publish(EVENT_CHANNELS.TASK_DELETED, taskDeletedEvent).catch((err) => {
    logger.error({ taskId: task.id, err }, 'Failed to publish task.deleted event');
  });
}

export async function createSubtask(taskId: string, input: CreateSubtaskInput): Promise<SubtaskWithPosition> {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
  });
  if (!task) {
    throw new NotFoundError('Task');
  }

  const maxPosition = await prisma.subtask.findFirst({
    where: { taskId },
    orderBy: { position: 'desc' },
    select: { position: true },
  });
  const nextPosition = input.position !== undefined ? input.position : (maxPosition?.position ?? 0) + 1;

  const subtask = await prisma.subtask.create({
    data: {
      title: input.title,
      position: nextPosition,
      taskId,
    },
  });

  logger.info({ taskId, subtaskId: subtask.id, title: subtask.title, position: subtask.position }, 'Subtask created');
  return {
    id: subtask.id,
    taskId: subtask.taskId,
    title: subtask.title,
    isDone: subtask.isDone,
    position: subtask.position,
    createdAt: subtask.createdAt,
    updatedAt: subtask.updatedAt,
  };
}

export async function updateSubtask(taskId: string, input: UpdateSubtaskInput & { subtaskId: string }): Promise<SubtaskWithPosition> {
  const subtask = await prisma.subtask.findUnique({
    where: { id: input.subtaskId },
  });
  if (!subtask) {
    throw new NotFoundError('Subtask');
  }
  if (subtask.taskId !== taskId) {
    throw new NotFoundError('Subtask');
  }

  const updateData: Record<string, unknown> = {};
  if (input.title !== undefined) updateData.title = input.title;
  if (input.isDone !== undefined) updateData.isDone = input.isDone;
  if (input.position !== undefined) updateData.position = input.position;

  const updated = await prisma.subtask.update({
    where: { id: input.subtaskId },
    data: updateData,
  });

  logger.info({ taskId, subtaskId: updated.id, title: updated.title, isDone: updated.isDone }, 'Subtask updated');
  return {
    id: updated.id,
    taskId: updated.taskId,
    title: updated.title,
    isDone: updated.isDone,
    position: updated.position,
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
  };
}

export async function deleteSubtask(taskId: string, input: DeleteSubtaskInput): Promise<void> {
  const subtask = await prisma.subtask.findUnique({
    where: { id: input.subtaskId },
  });
  if (!subtask) {
    throw new NotFoundError('Subtask');
  }
  if (subtask.taskId !== taskId) {
    throw new NotFoundError('Subtask');
  }

  await prisma.subtask.delete({ where: { id: input.subtaskId } });
  logger.info({ taskId, subtaskId: input.subtaskId }, 'Subtask deleted');
}

export async function createLabel(userId: string, input: CreateLabelInput): Promise<LabelWithColor> {
  const existing = await prisma.label.findFirst({
    where: { projectId: input.projectId, name: input.name },
  });
  if (existing) {
    throw new ConflictError('Label already exists in this project');
  }

  const label = await prisma.label.create({
    data: {
      name: input.name,
      color: input.color ?? '#6366f1',
      projectId: input.projectId,
    },
  });

  logger.info({ labelId: label.id, projectId: label.projectId, userId }, 'Label created');
  return {
    id: label.id,
    name: label.name,
    color: label.color,
    projectId: label.projectId,
    createdAt: label.createdAt,
    updatedAt: label.updatedAt,
  };
}

export async function addTaskLabel(taskId: string, input: AddTaskLabelInput): Promise<void> {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
  });
  if (!task) {
    throw new NotFoundError('Task');
  }

  const label = await prisma.label.findUnique({
    where: { id: input.labelId },
  });
  if (!label) {
    throw new NotFoundError('Label');
  }

  const existing = await prisma.taskLabel.findUnique({
    where: {
      taskId_labelId: { taskId, labelId: input.labelId },
    },
  });
  if (existing) {
    throw new ConflictError('Label already assigned to this task');
  }

  await prisma.taskLabel.create({
    data: {
      taskId,
      labelId: input.labelId,
    },
  });

  logger.info({ taskId, labelId: input.labelId }, 'Label added to task');
}

export async function removeTaskLabel(taskId: string, input: RemoveTaskLabelInput): Promise<void> {
  const existing = await prisma.taskLabel.findUnique({
    where: {
      taskId_labelId: { taskId, labelId: input.labelId },
    },
  });
  if (!existing) {
    throw new NotFoundError('Task label');
  }

  await prisma.taskLabel.delete({
    where: {
      taskId_labelId: { taskId, labelId: input.labelId },
    },
  });

  logger.info({ taskId, labelId: input.labelId }, 'Label removed from task');
}

export async function createTaskRelation(userId: string, input: CreateTaskRelationInput & { taskId: string }): Promise<TaskRelationInfo> {
  const sourceTask = await prisma.task.findUnique({
    where: { id: input.taskId },
  });
  if (!sourceTask) {
    throw new NotFoundError('Task');
  }

  const targetTask = await prisma.task.findUnique({
    where: { id: input.targetId },
  });
  if (!targetTask) {
    throw new NotFoundError('Target task');
  }

  if (input.taskId === input.targetId) {
    throw new ConflictError('Cannot relate a task to itself');
  }

  const relation = await prisma.taskRelation.create({
    data: {
      type: input.type,
      sourceId: input.taskId,
      targetId: input.targetId,
    },
  });

  logger.info({ taskId: input.taskId, targetId: input.targetId, type: input.type, userId }, 'Task relation created');
  return {
    id: relation.id,
    type: relation.type,
    sourceId: relation.sourceId,
    targetId: relation.targetId,
    createdAt: relation.createdAt,
  };
}

export async function addTaskWatcher(taskId: string, input: AddTaskWatcherInput): Promise<void> {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
  });
  if (!task) {
    throw new NotFoundError('Task');
  }

  const existing = await prisma.taskWatcher.findUnique({
    where: {
      taskId_userId: { taskId, userId: input.userId },
    },
  });
  if (existing) {
    throw new ConflictError('User is already watching this task');
  }

  await prisma.taskWatcher.create({
    data: {
      taskId,
      userId: input.userId,
    },
  });

  logger.info({ taskId, userId: input.userId }, 'Watcher added to task');
}

export async function removeTaskWatcher(taskId: string, input: RemoveTaskWatcherInput): Promise<void> {
  const existing = await prisma.taskWatcher.findUnique({
    where: {
      taskId_userId: { taskId, userId: input.userId },
    },
  });
  if (!existing) {
    throw new NotFoundError('Task watcher');
  }

  await prisma.taskWatcher.delete({
    where: {
      taskId_userId: { taskId, userId: input.userId },
    },
  });

  logger.info({ taskId, userId: input.userId }, 'Watcher removed from task');
}

interface PrismaSubtask {
  id: string;
  taskId: string;
  title: string;
  isDone: boolean;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

interface PrismaTaskLabel {
  id: string;
  name: string;
  color: string;
  projectId: string;
  createdAt: Date;
  updatedAt: Date;
}

interface PrismaTaskRelation {
  id: string;
  type: string;
  sourceId: string;
  targetId: string;
  createdAt: Date;
}

interface PrismaTaskWatcher {
  id: string;
  taskId: string;
  userId: string;
  createdAt: Date;
}

interface PrismaTaskWithRelations {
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
  dueDate: Date | null;
  startDate: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  childTasks: PrismaSubtask[];
  labels: { label: PrismaTaskLabel }[];
  relations: PrismaTaskRelation[];
  relatedTo: PrismaTaskRelation[];
  watchers: PrismaTaskWatcher[];
}

function mapTaskWithDetails(task: PrismaTaskWithRelations): TaskWithDetails {
  return {
    id: task.id,
    key: task.key,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    position: task.position,
    projectId: task.projectId,
    boardId: task.boardId,
    columnId: task.columnId,
    assigneeId: task.assigneeId,
    reporterId: task.reporterId,
    parentId: task.parentId,
    dueDate: task.dueDate,
    startDate: task.startDate,
    completedAt: task.completedAt,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    subtasks: task.childTasks.map((s: PrismaSubtask) => ({
      id: s.id,
      taskId: s.taskId,
      title: s.title,
      isDone: s.isDone,
      position: s.position,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    })),
    labels: task.labels.map((tl: { label: PrismaTaskLabel }) => ({
      id: tl.label.id,
      name: tl.label.name,
      color: tl.label.color,
      projectId: tl.label.projectId,
      createdAt: tl.label.createdAt,
      updatedAt: tl.label.updatedAt,
    })),
    relations: task.relations.map((r: PrismaTaskRelation) => ({
      id: r.id,
      type: r.type,
      sourceId: r.sourceId,
      targetId: r.targetId,
      createdAt: r.createdAt,
    })),
    relatedTo: task.relatedTo.map((r: PrismaTaskRelation) => ({
      id: r.id,
      type: r.type,
      sourceId: r.sourceId,
      targetId: r.targetId,
      createdAt: r.createdAt,
    })),
    watchers: task.watchers.map((w: PrismaTaskWatcher) => ({
      id: w.id,
      taskId: w.taskId,
      userId: w.userId,
      createdAt: w.createdAt,
    })),
  };
}

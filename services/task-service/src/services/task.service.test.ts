import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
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
import { NotFoundError, ConflictError } from '../lib/errors';

const mockPrisma = vi.hoisted(() => ({
  task: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    count: vi.fn(),
  },
  subtask: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    findFirst: vi.fn(),
  },
  label: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  taskLabel: {
    findUnique: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
  },
  taskRelation: {
    create: vi.fn(),
  },
  taskWatcher: {
    findUnique: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock('../lib/prisma', () => ({
  prisma: mockPrisma,
}));

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.resetAllMocks();
});

const mockTaskResult = {
  id: 'task-1',
  key: 'PROJ-1',
  title: 'Test Task',
  description: null,
  status: 'backlog',
  priority: 'medium',
  position: 0,
  projectId: 'proj-1',
  boardId: 'board-1',
  columnId: null,
  assigneeId: null,
  reporterId: 'user-1',
  parentId: null,
  dueDate: null,
  startDate: null,
  completedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  childTasks: [],
  labels: [],
  relations: [],
  relatedTo: [],
  watchers: [],
};

describe('createTask', () => {
  it('should create a task', async () => {
    mockPrisma.task.findUnique.mockResolvedValue(null);
    mockPrisma.task.create.mockResolvedValue(mockTaskResult);

    const result = await createTask('user-1', {
      key: 'PROJ-1',
      title: 'Test Task',
      projectId: 'proj-1',
      reporterId: 'user-1',
    });

    expect(result.id).toBe('task-1');
    expect(result.key).toBe('PROJ-1');
    expect(result.title).toBe('Test Task');
  });

  it('should throw ConflictError if key already exists', async () => {
    mockPrisma.task.findUnique.mockResolvedValue(mockTaskResult);

    await expect(createTask('user-1', {
      key: 'PROJ-1',
      title: 'Test Task',
      projectId: 'proj-1',
      reporterId: 'user-1',
    })).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('getTaskById', () => {
  it('should return task with details', async () => {
    mockPrisma.task.findUnique.mockResolvedValue(mockTaskResult);

    const result = await getTaskById({ taskId: 'task-1' });

    expect(result.id).toBe('task-1');
    expect(result.key).toBe('PROJ-1');
  });

  it('should throw NotFoundError if task does not exist', async () => {
    mockPrisma.task.findUnique.mockResolvedValue(null);

    await expect(getTaskById({ taskId: 'task-missing' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('listTasks', () => {
  it('should return paginated tasks', async () => {
    mockPrisma.$transaction.mockResolvedValue([
      [mockTaskResult],
      1,
    ]);

    const result = await listTasks('user-1', { page: 1, limit: 10 });

    expect(result.tasks).toHaveLength(1);
    expect(result.total).toBe(1);
    expect(result.totalPages).toBe(1);
  });

  it('should filter by projectId', async () => {
    mockPrisma.$transaction.mockResolvedValue([[], 0]);

    await listTasks('user-1', { projectId: 'proj-1', page: 1, limit: 10 });

    expect(mockPrisma.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ projectId: 'proj-1' }),
      })
    );
  });
});

describe('updateTask', () => {
  it('should update task', async () => {
    mockPrisma.task.findUnique.mockResolvedValue(mockTaskResult);
    mockPrisma.task.update.mockResolvedValue(mockTaskResult);

    const result = await updateTask('user-1', { taskId: 'task-1', title: 'Updated' });

    expect(result.title).toBe('Test Task');
  });

  it('should throw NotFoundError if task does not exist', async () => {
    mockPrisma.task.findUnique.mockResolvedValue(null);

    await expect(updateTask('user-1', { taskId: 'task-missing', title: 'Updated' })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('should throw ConflictError if key already exists', async () => {
    mockPrisma.task.findUnique
      .mockResolvedValueOnce(mockTaskResult)
      .mockResolvedValueOnce({ id: 'task-2', key: 'PROJ-2' });

    await expect(updateTask('user-1', { taskId: 'task-1', key: 'PROJ-2' })).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('deleteTask', () => {
  it('should delete task', async () => {
    mockPrisma.task.findUnique.mockResolvedValue(mockTaskResult);
    mockPrisma.task.delete.mockResolvedValue(mockTaskResult);

    await deleteTask('user-1', { taskId: 'task-1' });

    expect(mockPrisma.task.delete).toHaveBeenCalledWith({ where: { id: 'task-1' } });
  });

  it('should throw NotFoundError if task does not exist', async () => {
    mockPrisma.task.findUnique.mockResolvedValue(null);

    await expect(deleteTask('user-1', { taskId: 'task-missing' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('createSubtask', () => {
  it('should create a subtask', async () => {
    mockPrisma.task.findUnique.mockResolvedValue({ id: 'task-1' });
    mockPrisma.subtask.findFirst.mockResolvedValue(null);
    mockPrisma.subtask.create.mockResolvedValue({
      id: 'subtask-1',
      taskId: 'task-1',
      title: 'Subtask 1',
      isDone: false,
      position: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await createSubtask('task-1', { title: 'Subtask 1' });

    expect(result.id).toBe('subtask-1');
    expect(result.title).toBe('Subtask 1');
    expect(result.isDone).toBe(false);
  });

  it('should throw NotFoundError if task does not exist', async () => {
    mockPrisma.task.findUnique.mockResolvedValue(null);

    await expect(createSubtask('task-missing', { title: 'Subtask' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('updateSubtask', () => {
  it('should update subtask', async () => {
    mockPrisma.subtask.findUnique.mockResolvedValue({
      id: 'subtask-1',
      taskId: 'task-1',
      title: 'Subtask',
      isDone: false,
      position: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockPrisma.subtask.update.mockResolvedValue({
      id: 'subtask-1',
      taskId: 'task-1',
      title: 'Updated',
      isDone: false,
      position: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await updateSubtask('task-1', { subtaskId: 'subtask-1', title: 'Updated' });

    expect(result.title).toBe('Updated');
  });

  it('should throw NotFoundError if subtask does not exist', async () => {
    mockPrisma.subtask.findUnique.mockResolvedValue(null);

    await expect(updateSubtask('task-1', { subtaskId: 'subtask-missing', title: 'Updated' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('deleteSubtask', () => {
  it('should delete subtask', async () => {
    mockPrisma.subtask.findUnique.mockResolvedValue({
      id: 'subtask-1',
      taskId: 'task-1',
      title: 'Subtask',
      isDone: false,
      position: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockPrisma.subtask.delete.mockResolvedValue({ id: 'subtask-1' });

    await deleteSubtask('task-1', { taskId: 'task-1', subtaskId: 'subtask-1' });

    expect(mockPrisma.subtask.delete).toHaveBeenCalledWith({ where: { id: 'subtask-1' } });
  });
});

describe('createLabel', () => {
  it('should create a label', async () => {
    mockPrisma.label.findFirst.mockResolvedValue(null);
    mockPrisma.label.create.mockResolvedValue({
      id: 'label-1',
      name: 'Bug',
      color: '#ff0000',
      projectId: 'proj-1',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await createLabel('user-1', { name: 'Bug', projectId: 'proj-1' });

    expect(result.id).toBe('label-1');
    expect(result.name).toBe('Bug');
  });

  it('should throw ConflictError if label already exists', async () => {
    mockPrisma.label.findFirst.mockResolvedValue({ id: 'label-1', name: 'Bug', projectId: 'proj-1' });

    await expect(createLabel('user-1', { name: 'Bug', projectId: 'proj-1' })).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('addTaskLabel', () => {
  it('should add label to task', async () => {
    mockPrisma.task.findUnique.mockResolvedValue({ id: 'task-1' });
    mockPrisma.label.findUnique.mockResolvedValue({ id: 'label-1', name: 'Bug', color: '#ff0000', projectId: 'proj-1' });
    mockPrisma.taskLabel.findUnique.mockResolvedValue(null);
    mockPrisma.taskLabel.create.mockResolvedValue({ id: 'tl-1', taskId: 'task-1', labelId: 'label-1' });

    await addTaskLabel('task-1', { labelId: 'label-1' });

    expect(mockPrisma.taskLabel.create).toHaveBeenCalledWith({
      data: { taskId: 'task-1', labelId: 'label-1' },
    });
  });

  it('should throw ConflictError if label already assigned', async () => {
    mockPrisma.task.findUnique.mockResolvedValue({ id: 'task-1' });
    mockPrisma.label.findUnique.mockResolvedValue({ id: 'label-1', name: 'Bug', color: '#ff0000', projectId: 'proj-1' });
    mockPrisma.taskLabel.findUnique.mockResolvedValue({ id: 'tl-1', taskId: 'task-1', labelId: 'label-1' });

    await expect(addTaskLabel('task-1', { labelId: 'label-1' })).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('removeTaskLabel', () => {
  it('should remove label from task', async () => {
    mockPrisma.taskLabel.findUnique.mockResolvedValue({ id: 'tl-1', taskId: 'task-1', labelId: 'label-1' });
    mockPrisma.taskLabel.delete.mockResolvedValue({ id: 'tl-1' });

    await removeTaskLabel('task-1', { taskId: 'task-1', labelId: 'label-1' });

    expect(mockPrisma.taskLabel.delete).toHaveBeenCalledWith({
      where: { taskId_labelId: { taskId: 'task-1', labelId: 'label-1' } },
    });
  });

  it('should throw NotFoundError if task label does not exist', async () => {
    mockPrisma.taskLabel.findUnique.mockResolvedValue(null);

    await expect(removeTaskLabel('task-1', { taskId: 'task-1', labelId: 'label-missing' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('createTaskRelation', () => {
  it('should create task relation', async () => {
    mockPrisma.task.findUnique
      .mockResolvedValueOnce({ id: 'task-1' })
      .mockResolvedValueOnce({ id: 'task-2' });
    mockPrisma.taskRelation.create.mockResolvedValue({
      id: 'rel-1',
      type: 'blocks',
      sourceId: 'task-1',
      targetId: 'task-2',
      createdAt: new Date(),
    });

    const result = await createTaskRelation('user-1', { taskId: 'task-1', type: 'blocks', targetId: 'task-2' });

    expect(result.id).toBe('rel-1');
    expect(result.type).toBe('blocks');
  });

  it('should throw ConflictError if relating task to itself', async () => {
    mockPrisma.task.findUnique.mockResolvedValue({ id: 'task-1' });

    await expect(createTaskRelation('user-1', { taskId: 'task-1', type: 'blocks', targetId: 'task-1' })).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('addTaskWatcher', () => {
  it('should add watcher to task', async () => {
    mockPrisma.task.findUnique.mockResolvedValue({ id: 'task-1' });
    mockPrisma.taskWatcher.findUnique.mockResolvedValue(null);
    mockPrisma.taskWatcher.create.mockResolvedValue({ id: 'tw-1', taskId: 'task-1', userId: 'user-2' });

    await addTaskWatcher('task-1', { userId: 'user-2' });

    expect(mockPrisma.taskWatcher.create).toHaveBeenCalledWith({
      data: { taskId: 'task-1', userId: 'user-2' },
    });
  });

  it('should throw ConflictError if user already watching', async () => {
    mockPrisma.task.findUnique.mockResolvedValue({ id: 'task-1' });
    mockPrisma.taskWatcher.findUnique.mockResolvedValue({ id: 'tw-1', taskId: 'task-1', userId: 'user-2' });

    await expect(addTaskWatcher('task-1', { userId: 'user-2' })).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('removeTaskWatcher', () => {
  it('should remove watcher from task', async () => {
    mockPrisma.taskWatcher.findUnique.mockResolvedValue({ id: 'tw-1', taskId: 'task-1', userId: 'user-2' });
    mockPrisma.taskWatcher.delete.mockResolvedValue({ id: 'tw-1' });

    await removeTaskWatcher('task-1', { taskId: 'task-1', userId: 'user-2' });

    expect(mockPrisma.taskWatcher.delete).toHaveBeenCalledWith({
      where: { taskId_userId: { taskId: 'task-1', userId: 'user-2' } },
    });
  });

  it('should throw NotFoundError if watcher does not exist', async () => {
    mockPrisma.taskWatcher.findUnique.mockResolvedValue(null);

    await expect(removeTaskWatcher('task-1', { taskId: 'task-1', userId: 'user-2' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

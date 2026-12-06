import { z } from 'zod';

export const createTaskSchema = z.object({
  body: z.object({
    key: z.string().min(1, 'Task key is required').max(20, 'Task key too long').regex(/^[A-Z0-9]+$/, 'Task key must contain only uppercase letters and numbers').optional(),
    title: z.string().min(1, 'Task title is required').max(200, 'Task title too long'),
    description: z.string().max(1000, 'Description too long').optional().nullable(),
    status: z.string().min(1, 'Status is required').max(50, 'Status too long').optional(),
    priority: z.string().min(1, 'Priority is required').max(20, 'Priority too long').optional(),
    position: z.string().regex(/^\d+$/, 'Position must be a number').optional().transform((val) => (val ? parseInt(val, 10) : undefined)),
    projectId: z.string().cuid('Invalid project ID'),
    boardId: z.string().cuid('Invalid board ID').optional(),
    columnId: z.string().cuid('Invalid column ID').optional(),
    assigneeId: z.string().cuid('Invalid user ID').optional(),
    reporterId: z.string().cuid('Invalid user ID'),
    parentId: z.string().cuid('Invalid task ID').optional(),
    dueDate: z.string().datetime('Invalid due date').optional(),
    startDate: z.string().datetime('Invalid start date').optional(),
  }).strict(),
});

export const updateTaskSchema = z.object({
  params: z.object({
    taskId: z.string().cuid('Invalid task ID'),
  }).strict(),
  body: z.object({
    key: z.string().min(1).max(20).regex(/^[A-Z0-9]+$/).optional(),
    title: z.string().min(1).max(200).optional(),
    description: z.string().max(1000).optional().nullable(),
    status: z.string().min(1).max(50).optional(),
    priority: z.string().min(1).max(20).optional(),
    position: z.string().regex(/^\d+$/).optional().transform((val) => (val ? parseInt(val, 10) : undefined)),
    boardId: z.string().cuid('Invalid board ID').optional().nullable(),
    columnId: z.string().cuid('Invalid column ID').optional().nullable(),
    assigneeId: z.string().cuid('Invalid user ID').optional().nullable(),
    dueDate: z.string().datetime('Invalid due date').optional().nullable(),
    startDate: z.string().datetime('Invalid start date').optional().nullable(),
    completedAt: z.string().datetime('Invalid completed date').optional().nullable(),
  }).strict(),
});

export const getTaskSchema = z.object({
  params: z.object({
    taskId: z.string().cuid('Invalid task ID'),
  }).strict(),
});

export const deleteTaskSchema = z.object({
  params: z.object({
    taskId: z.string().cuid('Invalid task ID'),
  }).strict(),
});

export const listTasksSchema = z.object({
  query: z.object({
    projectId: z.string().cuid('Invalid project ID').optional(),
    boardId: z.string().cuid('Invalid board ID').optional(),
    columnId: z.string().cuid('Invalid column ID').optional(),
    assigneeId: z.string().cuid('Invalid user ID').optional(),
    status: z.string().optional(),
    page: z.string().regex(/^\d+$/, 'Page must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().regex(/^\d+$/, 'Limit must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 10)),
  }).strict(),
});

export const createSubtaskSchema = z.object({
  params: z.object({
    taskId: z.string().cuid('Invalid task ID'),
  }).strict(),
  body: z.object({
    title: z.string().min(1, 'Subtask title is required').max(200, 'Subtask title too long'),
    position: z.string().regex(/^\d+$/, 'Position must be a number').optional().transform((val) => (val ? parseInt(val, 10) : undefined)),
  }).strict(),
});

export const updateSubtaskSchema = z.object({
  params: z.object({
    taskId: z.string().cuid('Invalid task ID'),
    subtaskId: z.string().cuid('Invalid subtask ID'),
  }).strict(),
  body: z.object({
    title: z.string().min(1).max(200).optional(),
    isDone: z.boolean().optional(),
    position: z.string().regex(/^\d+$/).optional().transform((val) => (val ? parseInt(val, 10) : undefined)),
  }).strict(),
});

export const deleteSubtaskSchema = z.object({
  params: z.object({
    taskId: z.string().cuid('Invalid task ID'),
    subtaskId: z.string().cuid('Invalid subtask ID'),
  }).strict(),
});

export const createLabelSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Label name is required').max(50, 'Label name too long'),
    color: z.string().min(1).max(20, 'Color too long').optional(),
    projectId: z.string().cuid('Invalid project ID'),
  }).strict(),
});

export const addTaskLabelSchema = z.object({
  params: z.object({
    taskId: z.string().cuid('Invalid task ID'),
  }).strict(),
  body: z.object({
    labelId: z.string().cuid('Invalid label ID'),
  }).strict(),
});

export const removeTaskLabelSchema = z.object({
  params: z.object({
    taskId: z.string().cuid('Invalid task ID'),
    labelId: z.string().cuid('Invalid label ID'),
  }).strict(),
});

export const createTaskRelationSchema = z.object({
  body: z.object({
    type: z.string().min(1, 'Relation type is required').max(50, 'Relation type too long'),
    targetId: z.string().cuid('Invalid target task ID'),
  }).strict(),
});

export const addTaskWatcherSchema = z.object({
  params: z.object({
    taskId: z.string().cuid('Invalid task ID'),
  }).strict(),
  body: z.object({
    userId: z.string().cuid('Invalid user ID'),
  }).strict(),
});

export const removeTaskWatcherSchema = z.object({
  params: z.object({
    taskId: z.string().cuid('Invalid task ID'),
    userId: z.string().cuid('Invalid user ID'),
  }).strict(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>['body'];
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>['body'];
export type GetTaskInput = z.infer<typeof getTaskSchema>['params'];
export type DeleteTaskInput = z.infer<typeof deleteTaskSchema>['params'];
export type ListTasksInput = z.infer<typeof listTasksSchema>['query'];
export type CreateSubtaskInput = z.infer<typeof createSubtaskSchema>['body'];
export type UpdateSubtaskInput = z.infer<typeof updateSubtaskSchema>['body'];
export type DeleteSubtaskInput = z.infer<typeof deleteSubtaskSchema>['params'];
export type CreateLabelInput = z.infer<typeof createLabelSchema>['body'];
export type AddTaskLabelInput = z.infer<typeof addTaskLabelSchema>['body'];
export type RemoveTaskLabelInput = z.infer<typeof removeTaskLabelSchema>['params'];
export type CreateTaskRelationInput = z.infer<typeof createTaskRelationSchema>['body'];
export type AddTaskWatcherInput = z.infer<typeof addTaskWatcherSchema>['body'];
export type RemoveTaskWatcherInput = z.infer<typeof removeTaskWatcherSchema>['params'];

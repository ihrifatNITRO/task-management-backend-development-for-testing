import { OpenAPIRegistry, OpenApiGeneratorV3, extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import swaggerUi from 'swagger-ui-express';
import { Express } from 'express';

extendZodWithOpenApi(z);

export const registry = new OpenAPIRegistry();

registry.registerComponent('securitySchemes', 'bearerAuth', {
  type: 'http',
  scheme: 'bearer',
  bearerFormat: 'JWT',
});

registry.registerComponent('schemas', 'Error', {
  type: 'object',
  properties: {
    error: {
      type: 'object',
      properties: {
        code: { type: 'string' },
        message: { type: 'string' },
        statusCode: { type: 'number' },
        details: { type: 'object' },
      },
    },
  },
});

registry.registerComponent('schemas', 'Pagination', {
  type: 'object',
  properties: {
    page: { type: 'integer', minimum: 1, default: 1 },
    limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
  },
});

export function setupSwagger(app: Express): void {
  // Create generator AFTER all registry registrations (which happen at module load)
  const generator = new OpenApiGeneratorV3(registry.definitions);

  // Register OpenAPI JSON endpoint FIRST (before swaggerUi.serve catches all /docs/* routes)
  app.get('/docs/openapi.json', (_req, res) => {
    const doc = generator.generateDocument({
      openapi: '3.0.3',
      info: {
        title: 'Task Service API',
        version: '1.0.0',
        description: 'Task management service for the Task Management Backend. Handles tasks, subtasks, labels, relations, and watchers.',
        contact: {
          name: 'API Support',
          email: 'support@example.com',
        },
        license: {
          name: 'MIT',
          url: 'https://opensource.org/licenses/MIT',
        },
      },
      servers: [
        {
          url: 'http://localhost:3006',
          description: 'Local development server',
        },
      ],
      security: [{ bearerAuth: [] }],
      tags: [
        { name: 'Tasks', description: 'Task CRUD and operations' },
        { name: 'Subtasks', description: 'Subtask management under tasks' },
        { name: 'Labels', description: 'Label management' },
        { name: 'Relations', description: 'Task relations (blocks, relates, duplicates)' },
        { name: 'Watchers', description: 'Task watcher subscriptions' },
      ],
    });
    res.json(doc);
  });

  // Swagger UI - serves the interactive HTML page
  app.use(
    '/docs',
    swaggerUi.serve,
    swaggerUi.setup(undefined, {
      swaggerOptions: {
        url: '/docs/openapi.json',
        persistAuthorization: true,
        displayRequestDuration: true,
        filter: true,
        showExtensions: true,
        showCommonExtensions: true,
      },
      customCss: '.swagger-ui .topbar { display: none }',
      customSiteTitle: 'Task Service API Documentation',
    })
  );
}

const taskParams = z.object({
  taskId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Task ID (cuid)' }),
});

const subtaskParams = z.object({
  taskId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Parent task ID' }),
  subtaskId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123ghi', description: 'Subtask ID' }),
});

const labelParams = z.object({
  taskId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Task ID' }),
  labelId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123jkl', description: 'Label ID' }),
});

const relationParams = z.object({
  taskId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Source task ID' }),
});

const watcherParams = z.object({
  taskId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Task ID' }),
  userId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123mno', description: 'User ID to watch' }),
});

const listTasksQuery = z.object({
  projectId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123proj', description: 'Filter by project' }),
  boardId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123board', description: 'Filter by board' }),
  columnId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123col', description: 'Filter by column' }),
  assigneeId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123user', description: 'Filter by assignee' }),
  status: z.string().optional().openapi({ example: 'In Progress', description: 'Filter by status' }),
  page: z.coerce.number().int().positive().default(1).openapi({ example: 1, description: 'Page number' }),
  limit: z.coerce.number().int().positive().max(100).default(20).openapi({ example: 20, description: 'Items per page' }),
});

const createTaskBody = z.object({
  key: z.string().regex(/^[A-Z0-9]+$/).max(20).optional().openapi({ example: 'PROJ-1', description: 'Auto-generated if omitted' }),
  title: z.string().min(1).max(200).openapi({ example: 'Fix login bug', description: 'Task title' }),
  description: z.string().max(1000).optional().nullable().openapi({ example: 'Users cannot login with OAuth', description: 'Detailed description' }),
  status: z.string().max(50).optional().openapi({ example: 'Backlog', description: 'Initial status' }),
  priority: z.string().max(20).optional().openapi({ example: 'High', description: 'Priority level' }),
  position: z.coerce.number().int().nonnegative().optional().openapi({ example: 0, description: 'Position in column' }),
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123proj', description: 'Project ID' }),
  boardId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123board', description: 'Board ID' }),
  columnId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123col', description: 'Column ID' }),
  assigneeId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123user', description: 'Assignee user ID' }),
  reporterId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user', description: 'Reporter user ID' }),
  parentId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123parent', description: 'Parent task ID for subtasks' }),
  dueDate: z.string().datetime().optional().openapi({ example: '2026-12-31T23:59:59Z', description: 'Due date' }),
  startDate: z.string().datetime().optional().openapi({ example: '2026-12-01T00:00:00Z', description: 'Start date' }),
});

const updateTaskBody = z.object({
  key: z.string().regex(/^[A-Z0-9]+$/).max(20).optional().openapi({ example: 'PROJ-2', description: 'Task key' }),
  title: z.string().min(1).max(200).optional().openapi({ example: 'Updated title' }),
  description: z.string().max(1000).optional().nullable().openapi({ example: 'Updated description' }),
  status: z.string().max(50).optional().openapi({ example: 'In Progress' }),
  priority: z.string().max(20).optional().openapi({ example: 'Medium' }),
  position: z.coerce.number().int().nonnegative().optional().openapi({ example: 1 }),
  boardId: z.string().cuid().optional().nullable().openapi({ example: 'clx7k9v2m0000abc123board' }),
  columnId: z.string().cuid().optional().nullable().openapi({ example: 'clx7k9v2m0000abc123col' }),
  assigneeId: z.string().cuid().optional().nullable().openapi({ example: 'clx7k9v2m0000abc123user' }),
  dueDate: z.string().datetime().optional().nullable().openapi({ example: '2026-12-31T23:59:59Z' }),
  startDate: z.string().datetime().optional().nullable().openapi({ example: '2026-12-01T00:00:00Z' }),
  completedAt: z.string().datetime().optional().nullable().openapi({ example: '2026-12-15T10:30:00Z' }),
});

const subtaskBody = z.object({
  title: z.string().min(1).max(200).openapi({ example: 'Write unit tests', description: 'Subtask title' }),
  position: z.coerce.number().int().nonnegative().optional().openapi({ example: 0 }),
});

const updateSubtaskBody = z.object({
  title: z.string().min(1).max(200).optional().openapi({ example: 'Updated subtask' }),
  isDone: z.boolean().optional().openapi({ example: true, description: 'Completion status' }),
  position: z.coerce.number().int().nonnegative().optional().openapi({ example: 1 }),
});

const labelBody = z.object({
  name: z.string().min(1).max(50).openapi({ example: 'Bug', description: 'Label name' }),
  color: z.string().max(20).optional().openapi({ example: '#FF0000', description: 'Hex color code' }),
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123proj', description: 'Project ID' }),
});

const addLabelBody = z.object({
  labelId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123label', description: 'Label ID to add' }),
});

const relationBody = z.object({
  type: z.string().min(1).max(50).openapi({ example: 'blocks', description: 'Relation type: blocks, relates, duplicates' }),
  targetId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123target', description: 'Target task ID' }),
});

const taskResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  key: z.string().openapi({ example: 'PROJ-1' }),
  title: z.string().openapi({ example: 'Fix login bug' }),
  description: z.string().nullable().openapi({ example: 'Users cannot login with OAuth' }),
  status: z.string().openapi({ example: 'Backlog' }),
  priority: z.string().openapi({ example: 'High' }),
  position: z.number().int().openapi({ example: 0 }),
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123proj' }),
  boardId: z.string().cuid().nullable().openapi({ example: 'clx7k9v2m0000abc123board' }),
  columnId: z.string().cuid().nullable().openapi({ example: 'clx7k9v2m0000abc123col' }),
  assigneeId: z.string().cuid().nullable().openapi({ example: 'clx7k9v2m0000abc123user' }),
  reporterId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user' }),
  parentId: z.string().cuid().nullable().openapi({ example: 'clx7k9v2m0000abc123parent' }),
  dueDate: z.string().datetime().nullable().openapi({ example: '2026-12-31T23:59:59Z' }),
  startDate: z.string().datetime().nullable().openapi({ example: '2026-12-01T00:00:00Z' }),
  completedAt: z.string().datetime().nullable().openapi({ example: '2026-12-15T10:30:00Z' }),
  version: z.number().int().openapi({ example: 1, description: 'Optimistic lock version' }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  updatedAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const subtaskResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123sub' }),
  title: z.string().openapi({ example: 'Write unit tests' }),
  isDone: z.boolean().openapi({ example: false }),
  position: z.number().int().openapi({ example: 0 }),
  taskId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  updatedAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const labelResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123label' }),
  name: z.string().openapi({ example: 'Bug' }),
  color: z.string().nullable().openapi({ example: '#FF0000' }),
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123proj' }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  updatedAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const relationResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123rel' }),
  type: z.string().openapi({ example: 'blocks' }),
  sourceId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  targetId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123target' }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const watcherResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123watch' }),
  taskId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  userId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user' }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const paginatedTasksResponse = z.object({
  tasks: z.array(taskResponse),
  total: z.number().int().openapi({ example: 42 }),
  page: z.number().int().openapi({ example: 1 }),
  limit: z.number().int().openapi({ example: 20 }),
  totalPages: z.number().int().openapi({ example: 3 }),
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/tasks',
  summary: 'List tasks with filters',
  description: 'Returns paginated list of tasks. Supports filtering by project, board, column, assignee, and status.',
  tags: ['Tasks'],
  security: [{ bearerAuth: [] }],
  request: {
    query: listTasksQuery,
  },
  responses: {
    200: {
      description: 'Paginated list of tasks',
      content: {
        'application/json': {
          schema: paginatedTasksResponse,
        },
      },
    },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/tasks',
  summary: 'Create a new task',
  description: 'Creates a task with auto-generated key (e.g., PROJ-1). Requires projectId and reporterId.',
  tags: ['Tasks'],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: createTaskBody,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Task created',
      content: {
        'application/json': {
          schema: z.object({ data: taskResponse }),
        },
      },
    },
    400: { description: 'Bad request (e.g., WIP limit exceeded)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Project/Board/Column not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    409: { description: 'Conflict (duplicate key)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/tasks/{taskId}',
  summary: 'Get task by ID',
  description: 'Returns full task details including subtasks, labels, relations, and watchers.',
  tags: ['Tasks'],
  security: [{ bearerAuth: [] }],
  request: {
    params: taskParams,
  },
  responses: {
    200: {
      description: 'Task details',
      content: {
        'application/json': {
          schema: z.object({ data: taskResponse }),
        },
      },
    },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Task not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/v1/tasks/{taskId}',
  summary: 'Update a task',
  description: 'Updates task fields. Uses optimistic locking via version field. Returns 409 if version conflict.',
  tags: ['Tasks'],
  security: [{ bearerAuth: [] }],
  request: {
    params: taskParams,
    body: {
      content: {
        'application/json': {
          schema: updateTaskBody,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Task updated',
      content: {
        'application/json': {
          schema: z.object({ data: taskResponse }),
        },
      },
    },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Task not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    409: { description: 'Version conflict (optimistic lock)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/tasks/{taskId}',
  summary: 'Delete a task',
  description: 'Soft deletes a task. Associated subtasks, labels, relations, and watchers are also removed.',
  tags: ['Tasks'],
  security: [{ bearerAuth: [] }],
  request: {
    params: taskParams,
  },
  responses: {
    204: { description: 'Task deleted' },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Task not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/tasks/{taskId}/subtasks',
  summary: 'List subtasks for a task',
  description: 'Returns all subtasks for a given task, ordered by position.',
  tags: ['Subtasks'],
  security: [{ bearerAuth: [] }],
  request: {
    params: taskParams,
  },
  responses: {
    200: {
      description: 'List of subtasks',
      content: {
        'application/json': {
          schema: z.object({ subtasks: z.array(subtaskResponse) }),
        },
      },
    },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Task not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/tasks/{taskId}/subtasks',
  summary: 'Create a subtask',
  description: 'Creates a new subtask under the specified task.',
  tags: ['Subtasks'],
  security: [{ bearerAuth: [] }],
  request: {
    params: taskParams,
    body: {
      content: {
        'application/json': {
          schema: subtaskBody,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Subtask created',
      content: {
        'application/json': {
          schema: z.object({ data: subtaskResponse }),
        },
      },
    },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Task not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/v1/tasks/{taskId}/subtasks/{subtaskId}',
  summary: 'Update a subtask',
  description: 'Updates subtask title, completion status, or position.',
  tags: ['Subtasks'],
  security: [{ bearerAuth: [] }],
  request: {
    params: subtaskParams,
    body: {
      content: {
        'application/json': {
          schema: updateSubtaskBody,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Subtask updated',
      content: {
        'application/json': {
          schema: z.object({ data: subtaskResponse }),
        },
      },
    },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Subtask not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/tasks/{taskId}/subtasks/{subtaskId}',
  summary: 'Delete a subtask',
  description: 'Deletes a subtask from the task.',
  tags: ['Subtasks'],
  security: [{ bearerAuth: [] }],
  request: {
    params: subtaskParams,
  },
  responses: {
    204: { description: 'Subtask deleted' },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Subtask not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/labels',
  summary: 'Create a label',
  description: 'Creates a workspace/project-level label with color.',
  tags: ['Labels'],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: labelBody,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Label created',
      content: {
        'application/json': {
          schema: z.object({ data: labelResponse }),
        },
      },
    },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/tasks/{taskId}/labels',
  summary: 'Add label to task',
  description: 'Associates an existing label with a task.',
  tags: ['Labels'],
  security: [{ bearerAuth: [] }],
  request: {
    params: taskParams,
    body: {
      content: {
        'application/json': {
          schema: addLabelBody,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Label added to task',
      content: {
        'application/json': {
          schema: z.object({ data: z.object({ taskId: z.string().cuid(), labelId: z.string().cuid() }) }),
        },
      },
    },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Task or label not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/tasks/{taskId}/labels/{labelId}',
  summary: 'Remove label from task',
  description: 'Removes a label association from a task.',
  tags: ['Labels'],
  security: [{ bearerAuth: [] }],
  request: {
    params: labelParams,
  },
  responses: {
    204: { description: 'Label removed from task' },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Task or label not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/tasks/{taskId}/relations',
  summary: 'Create task relation',
  description: 'Creates a relation between two tasks (blocks, relates, duplicates).',
  tags: ['Relations'],
  security: [{ bearerAuth: [] }],
  request: {
    params: relationParams,
    body: {
      content: {
        'application/json': {
          schema: relationBody,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Relation created',
      content: {
        'application/json': {
          schema: z.object({ data: relationResponse }),
        },
      },
    },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Source or target task not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/tasks/{taskId}/watchers',
  summary: 'Add watcher to task',
  description: 'Subscribes a user to task updates (notifications).',
  tags: ['Watchers'],
  security: [{ bearerAuth: [] }],
  request: {
    params: watcherParams,
  },
  responses: {
    201: {
      description: 'Watcher added',
      content: {
        'application/json': {
          schema: z.object({ data: watcherResponse }),
        },
      },
    },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Task or user not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/tasks/{taskId}/watchers/{userId}',
  summary: 'Remove watcher from task',
  description: 'Unsubscribes a user from task updates.',
  tags: ['Watchers'],
  security: [{ bearerAuth: [] }],
  request: {
    params: watcherParams,
  },
  responses: {
    204: { description: 'Watcher removed' },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Task or user not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});
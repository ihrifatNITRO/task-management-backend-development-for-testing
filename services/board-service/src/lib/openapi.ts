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

const createBoardBody = z.object({
  name: z.string().min(1).max(100).openapi({ example: 'Kanban Board', description: 'Board name' }),
  description: z.string().max(500).optional().nullable().openapi({ example: 'Project tracking board', description: 'Board description' }),
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Project ID' }),
});

const updateBoardBody = z.object({
  name: z.string().min(1).max(100).optional().openapi({ example: 'Updated Board' }),
  description: z.string().max(500).optional().nullable().openapi({ example: 'Updated description' }),
  projectId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123def' }),
});

const boardParams = z.object({
  boardId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Board ID (cuid)' }),
});

const columnParams = z.object({
  boardId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  columnId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123col', description: 'Column ID' }),
});

const createColumnBody = z.object({
  name: z.string().min(1).max(100).openapi({ example: 'To Do', description: 'Column name' }),
  position: z.coerce.number().int().nonnegative().optional().openapi({ example: 0, description: 'Column position' }),
  wipLimit: z.coerce.number().int().positive().optional().openapi({ example: 5, description: 'Work in progress limit' }),
});

const updateColumnBody = z.object({
  name: z.string().min(1).max(100).optional().openapi({ example: 'In Progress' }),
  position: z.coerce.number().int().nonnegative().optional().openapi({ example: 1 }),
  wipLimit: z.coerce.number().int().positive().optional().nullable().openapi({ example: 10 }),
});

const reorderColumnsBody = z.object({
  columnIds: z.array(z.string().cuid()).min(1).openapi({ example: ['col1', 'col2', 'col3'], description: 'Ordered array of column IDs' }),
});

const listBoardsQuery = z.object({
  projectId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Filter by project' }),
  page: z.coerce.number().int().positive().default(1).openapi({ example: 1, description: 'Page number' }),
  limit: z.coerce.number().int().positive().max(100).default(10).openapi({ example: 10, description: 'Items per page' }),
});

const boardResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  name: z.string().openapi({ example: 'Kanban Board' }),
  description: z.string().nullable().openapi({ example: 'Project tracking board' }),
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  updatedAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const columnResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123col' }),
  name: z.string().openapi({ example: 'To Do' }),
  position: z.number().int().openapi({ example: 0 }),
  wipLimit: z.number().int().nullable().openapi({ example: 5 }),
  boardId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  updatedAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const boardWithColumnsResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  name: z.string().openapi({ example: 'Kanban Board' }),
  description: z.string().nullable().openapi({ example: 'Project tracking board' }),
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  columns: z.array(columnResponse),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  updatedAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const paginatedBoardsResponse = z.object({
  boards: z.array(boardResponse),
  total: z.number().int().openapi({ example: 5 }),
  page: z.number().int().openapi({ example: 1 }),
  limit: z.number().int().openapi({ example: 10 }),
  totalPages: z.number().int().openapi({ example: 1 }),
});

export function setupSwagger(app: Express): void {
  const generator = new OpenApiGeneratorV3(registry.definitions);

  app.get('/docs/openapi.json', (_req, res) => {
    const doc = generator.generateDocument({
      openapi: '3.0.3',
      info: {
        title: 'Board Service API',
        version: '1.0.0',
        description: 'Board management service for the Task Management Backend. Handles board CRUD, columns, and WIP limits.',
        contact: { name: 'API Support', email: 'support@example.com' },
        license: { name: 'MIT', url: 'https://opensource.org/licenses/MIT' },
      },
      servers: [{ url: 'http://localhost:3005', description: 'Local development server' }],
      security: [{ bearerAuth: [] }],
      tags: [
        { name: 'Boards', description: 'Board CRUD operations' },
        { name: 'Columns', description: 'Column management within boards' },
      ],
    });
    res.json(doc);
  });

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
      customSiteTitle: 'Board Service API Documentation',
    })
  );
}

registry.registerPath({
  method: 'get',
  path: '/api/v1/boards',
  summary: 'List boards',
  description: 'Returns paginated list of boards. Filter by projectId.',
  tags: ['Boards'],
  security: [{ bearerAuth: [] }],
  request: { query: listBoardsQuery },
  responses: {
    200: { description: 'Paginated boards', content: { 'application/json': { schema: paginatedBoardsResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/boards',
  summary: 'Create board',
  description: 'Creates a new board with default columns (To Do, In Progress, Done).',
  tags: ['Boards'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: createBoardBody } } } },
  responses: {
    201: { description: 'Board created', content: { 'application/json': { schema: z.object({ data: boardWithColumnsResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Project not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/boards/{boardId}',
  summary: 'Get board by ID',
  description: 'Returns board details with columns.',
  tags: ['Boards'],
  security: [{ bearerAuth: [] }],
  request: { params: boardParams },
  responses: {
    200: { description: 'Board details with columns', content: { 'application/json': { schema: z.object({ data: boardWithColumnsResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Board not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/v1/boards/{boardId}',
  summary: 'Update board',
  description: 'Updates board name, description, or project. Only owner/admin can update.',
  tags: ['Boards'],
  security: [{ bearerAuth: [] }],
  request: { params: boardParams, body: { content: { 'application/json': { schema: updateBoardBody } } } },
  responses: {
    200: { description: 'Board updated', content: { 'application/json': { schema: z.object({ data: boardResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    403: { description: 'Forbidden (not owner/admin)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Board not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/boards/{boardId}',
  summary: 'Delete board',
  description: 'Deletes board and all columns. Only owner/admin can delete.',
  tags: ['Boards'],
  security: [{ bearerAuth: [] }],
  request: { params: boardParams },
  responses: {
    204: { description: 'Board deleted' },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    403: { description: 'Forbidden (not owner/admin)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Board not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/boards/{boardId}/columns',
  summary: 'List board columns',
  description: 'Returns all columns for a board ordered by position.',
  tags: ['Columns'],
  security: [{ bearerAuth: [] }],
  request: { params: boardParams },
  responses: {
    200: { description: 'List of columns', content: { 'application/json': { schema: z.object({ columns: z.array(columnResponse) }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Board not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/boards/{boardId}/columns',
  summary: 'Create column',
  description: 'Creates a new column in the board.',
  tags: ['Columns'],
  security: [{ bearerAuth: [] }],
  request: { params: boardParams, body: { content: { 'application/json': { schema: createColumnBody } } } },
  responses: {
    201: { description: 'Column created', content: { 'application/json': { schema: z.object({ data: columnResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Board not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/boards/{boardId}/columns/{columnId}',
  summary: 'Get column by ID',
  description: 'Returns column details.',
  tags: ['Columns'],
  security: [{ bearerAuth: [] }],
  request: { params: columnParams },
  responses: {
    200: { description: 'Column details', content: { 'application/json': { schema: z.object({ data: columnResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Column not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/v1/boards/{boardId}/columns/{columnId}',
  summary: 'Update column',
  description: 'Updates column name, position, or WIP limit.',
  tags: ['Columns'],
  security: [{ bearerAuth: [] }],
  request: { params: columnParams, body: { content: { 'application/json': { schema: updateColumnBody } } } },
  responses: {
    200: { description: 'Column updated', content: { 'application/json': { schema: z.object({ data: columnResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Column not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/boards/{boardId}/columns/{columnId}',
  summary: 'Delete column',
  description: 'Deletes a column and moves its tasks to another column.',
  tags: ['Columns'],
  security: [{ bearerAuth: [] }],
  request: { params: columnParams },
  responses: {
    204: { description: 'Column deleted' },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Column not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/v1/boards/{boardId}/columns/reorder',
  summary: 'Reorder columns',
  description: 'Reorders columns by providing ordered array of column IDs.',
  tags: ['Columns'],
  security: [{ bearerAuth: [] }],
  request: { params: boardParams, body: { content: { 'application/json': { schema: reorderColumnsBody } } } },
  responses: {
    200: { description: 'Columns reordered', content: { 'application/json': { schema: z.object({ columns: z.array(columnResponse) }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Board not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});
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

const createActivityBody = z.object({
  action: z.string().min(1).max(100).openapi({ example: 'task.created', description: 'Action performed' }),
  entityType: z.string().min(1).max(50).openapi({ example: 'task', description: 'Entity type (task, comment, etc.)' }),
  entityId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Entity ID' }),
  userId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user', description: 'User who performed action' }),
  metadata: z.record(z.unknown()).optional().openapi({ example: { field: 'status', oldValue: 'backlog', newValue: 'in_progress' }, description: 'Additional metadata' }),
});

const activityParams = z.object({
  activityId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Activity ID (cuid)' }),
});

const listActivitiesQuery = z.object({
  entityType: z.string().max(50).optional().openapi({ example: 'task', description: 'Filter by entity type' }),
  entityId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Filter by entity ID' }),
  userId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123user', description: 'Filter by user' }),
  action: z.string().max(100).optional().openapi({ example: 'task.created', description: 'Filter by action' }),
  page: z.coerce.number().int().positive().default(1).openapi({ example: 1, description: 'Page number' }),
  limit: z.coerce.number().int().positive().max(100).default(20).openapi({ example: 20, description: 'Items per page' }),
});

const activityResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  action: z.string().openapi({ example: 'task.created' }),
  entityType: z.string().openapi({ example: 'task' }),
  entityId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  userId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user' }),
  metadata: z.record(z.unknown()).nullable().openapi({ example: { field: 'status', oldValue: 'backlog', newValue: 'in_progress' } }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const paginatedActivitiesResponse = z.object({
  activities: z.array(activityResponse),
  total: z.number().int().openapi({ example: 100 }),
  page: z.number().int().openapi({ example: 1 }),
  limit: z.number().int().openapi({ example: 20 }),
  totalPages: z.number().int().openapi({ example: 5 }),
});

export function setupSwagger(app: Express): void {
  const generator = new OpenApiGeneratorV3(registry.definitions);

  app.get('/docs/openapi.json', (_req, res) => {
    const doc = generator.generateDocument({
      openapi: '3.0.3',
      info: {
        title: 'Activity Service API',
        version: '1.0.0',
        description: 'Activity logging service for the Task Management Backend. Immutable audit trail of all system events.',
        contact: { name: 'API Support', email: 'support@example.com' },
        license: { name: 'MIT', url: 'https://opensource.org/licenses/MIT' },
      },
      servers: [{ url: 'http://localhost:3009', description: 'Local development server' }],
      security: [{ bearerAuth: [] }],
      tags: [{ name: 'Activities', description: 'Activity log management' }],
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
      customSiteTitle: 'Activity Service API Documentation',
    })
  );
}

registry.registerPath({
  method: 'get',
  path: '/api/v1/activities',
  summary: 'List activities',
  description: 'Returns paginated list of activity logs. Filter by entityType, entityId, userId, or action.',
  tags: ['Activities'],
  security: [{ bearerAuth: [] }],
  request: { query: listActivitiesQuery },
  responses: {
    200: { description: 'Paginated activities', content: { 'application/json': { schema: paginatedActivitiesResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/activities',
  summary: 'Create activity log',
  description: 'Creates a new activity log entry. Immutable - no update/delete endpoints.',
  tags: ['Activities'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: createActivityBody } } } },
  responses: {
    201: { description: 'Activity created', content: { 'application/json': { schema: z.object({ data: activityResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/activities/{activityId}',
  summary: 'Get activity by ID',
  description: 'Returns activity log details.',
  tags: ['Activities'],
  security: [{ bearerAuth: [] }],
  request: { params: activityParams },
  responses: {
    200: { description: 'Activity details', content: { 'application/json': { schema: z.object({ data: activityResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Activity not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});
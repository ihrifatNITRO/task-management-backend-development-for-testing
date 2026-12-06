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

const createNotificationBody = z.object({
  type: z.string().min(1).max(50).openapi({ example: 'task.assigned', description: 'Notification type' }),
  title: z.string().min(1).max(200).openapi({ example: 'New Task Assigned', description: 'Notification title' }),
  message: z.string().min(1).max(1000).openapi({ example: 'You have been assigned to task PROJ-1', description: 'Notification message' }),
  userId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user', description: 'Recipient user ID' }),
  data: z.record(z.unknown()).optional().openapi({ example: { taskId: 'clx7k9v2m0000abc123def', projectId: 'clx7k9v2m0000abc123proj' }, description: 'Additional data' }),
});

const notificationParams = z.object({
  notificationId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Notification ID (cuid)' }),
});

const updateNotificationBody = z.object({
  isRead: z.boolean().optional().openapi({ example: true, description: 'Mark as read/unread' }),
});

const listNotificationsQuery = z.object({
  userId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123user', description: 'Filter by user' }),
  isRead: z.coerce.boolean().optional().openapi({ example: false, description: 'Filter by read status' }),
  type: z.string().max(50).optional().openapi({ example: 'task.assigned', description: 'Filter by type' }),
  page: z.coerce.number().int().positive().default(1).openapi({ example: 1, description: 'Page number' }),
  limit: z.coerce.number().int().positive().max(100).default(20).openapi({ example: 20, description: 'Items per page' }),
});

const markAllReadBody = z.object({
  userId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user', description: 'User ID to mark all notifications as read' }),
});

const notificationResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  type: z.string().openapi({ example: 'task.assigned' }),
  title: z.string().openapi({ example: 'New Task Assigned' }),
  message: z.string().openapi({ example: 'You have been assigned to task PROJ-1' }),
  userId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user' }),
  data: z.record(z.unknown()).nullable().openapi({ example: { taskId: 'clx7k9v2m0000abc123def', projectId: 'clx7k9v2m0000abc123proj' } }),
  isRead: z.boolean().openapi({ example: false }),
  readAt: z.string().datetime().nullable().openapi({ example: '2026-12-01T10:30:00Z' }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const paginatedNotificationsResponse = z.object({
  notifications: z.array(notificationResponse),
  total: z.number().int().openapi({ example: 50 }),
  page: z.number().int().openapi({ example: 1 }),
  limit: z.number().int().openapi({ example: 20 }),
  totalPages: z.number().int().openapi({ example: 3 }),
});

const messageResponse = z.object({
  message: z.string().openapi({ example: 'Operation successful' }),
});

export function setupSwagger(app: Express): void {
  const generator = new OpenApiGeneratorV3(registry.definitions);

  app.get('/docs/openapi.json', (_req, res) => {
    const doc = generator.generateDocument({
      openapi: '3.0.3',
      info: {
        title: 'Notification Service API',
        version: '1.0.0',
        description: 'Notification service for the Task Management Backend. In-app notifications with email delivery via Mailpit.',
        contact: { name: 'API Support', email: 'support@example.com' },
        license: { name: 'MIT', url: 'https://opensource.org/licenses/MIT' },
      },
      servers: [{ url: 'http://localhost:3010', description: 'Local development server' }],
      security: [{ bearerAuth: [] }],
      tags: [{ name: 'Notifications', description: 'Notification management' }],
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
      customSiteTitle: 'Notification Service API Documentation',
    })
  );
}

registry.registerPath({
  method: 'get',
  path: '/api/v1/notifications',
  summary: 'List notifications',
  description: 'Returns paginated list of notifications for the authenticated user. Filter by read status, type.',
  tags: ['Notifications'],
  security: [{ bearerAuth: [] }],
  request: { query: listNotificationsQuery },
  responses: {
    200: { description: 'Paginated notifications', content: { 'application/json': { schema: paginatedNotificationsResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/notifications',
  summary: 'Create notification',
  description: 'Creates a new notification. Also sends email via Mailpit if user has email notifications enabled.',
  tags: ['Notifications'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: createNotificationBody } } } },
  responses: {
    201: { description: 'Notification created', content: { 'application/json': { schema: z.object({ data: notificationResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'User not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/notifications/{notificationId}',
  summary: 'Get notification by ID',
  description: 'Returns notification details.',
  tags: ['Notifications'],
  security: [{ bearerAuth: [] }],
  request: { params: notificationParams },
  responses: {
    200: { description: 'Notification details', content: { 'application/json': { schema: z.object({ data: notificationResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Notification not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/v1/notifications/{notificationId}',
  summary: 'Update notification',
  description: 'Updates notification read status.',
  tags: ['Notifications'],
  security: [{ bearerAuth: [] }],
  request: { params: notificationParams, body: { content: { 'application/json': { schema: updateNotificationBody } } } },
  responses: {
    200: { description: 'Notification updated', content: { 'application/json': { schema: z.object({ data: notificationResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Notification not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/notifications/mark-all-read',
  summary: 'Mark all notifications as read',
  description: 'Marks all unread notifications for a user as read.',
  tags: ['Notifications'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: markAllReadBody } } } },
  responses: {
    200: { description: 'All notifications marked as read', content: { 'application/json': { schema: messageResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});
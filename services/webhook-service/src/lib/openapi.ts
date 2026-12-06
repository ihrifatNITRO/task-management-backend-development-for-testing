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

const createWebhookBody = z.object({
  name: z.string().min(1).max(100).openapi({ example: 'Task Created Webhook', description: 'Webhook name' }),
  url: z.string().url().openapi({ example: 'https://example.com/webhook', description: 'Target URL' }),
  secret: z.string().min(1).max(255).openapi({ example: 'secret123', description: 'HMAC secret for signature verification' }),
  events: z.array(z.string().min(1).max(50)).min(1).openapi({ example: ['task.created', 'task.updated'], description: 'Events to subscribe to' }),
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Project ID' }),
});

const updateWebhookBody = z.object({
  name: z.string().min(1).max(100).optional().openapi({ example: 'Updated Webhook' }),
  url: z.string().url().optional().openapi({ example: 'https://example.com/webhook' }),
  secret: z.string().min(1).max(255).optional().openapi({ example: 'newsecret' }),
  events: z.array(z.string().min(1).max(50)).optional().openapi({ example: ['task.created', 'task.deleted'] }),
  isActive: z.boolean().optional().openapi({ example: true }),
});

const webhookParams = z.object({
  webhookId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Webhook ID (cuid)' }),
});

const deliveryParams = z.object({
  webhookId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  deliveryId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123del', description: 'Delivery ID' }),
});

const listWebhooksQuery = z.object({
  projectId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Filter by project' }),
  isActive: z.coerce.boolean().optional().openapi({ example: true, description: 'Filter by active status' }),
  page: z.coerce.number().int().positive().default(1).openapi({ example: 1, description: 'Page number' }),
  limit: z.coerce.number().int().positive().max(100).default(20).openapi({ example: 20, description: 'Items per page' }),
});

const listDeliveriesQuery = z.object({
  status: z.string().max(20).optional().openapi({ example: 'pending', description: 'Filter by delivery status' }),
  page: z.coerce.number().int().positive().default(1).openapi({ example: 1, description: 'Page number' }),
  limit: z.coerce.number().int().positive().max(100).default(20).openapi({ example: 20, description: 'Items per page' }),
});

const webhookResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  name: z.string().openapi({ example: 'Task Created Webhook' }),
  url: z.string().url().openapi({ example: 'https://example.com/webhook' }),
  events: z.array(z.string()).openapi({ example: ['task.created', 'task.updated'] }),
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  isActive: z.boolean().openapi({ example: true }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  updatedAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const deliveryResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123del' }),
  webhookId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  event: z.string().openapi({ example: 'task.created' }),
  payload: z.record(z.unknown()).openapi({ example: { taskId: 'clx7k9v2m0000abc123def', title: 'Test Task' } }),
  status: z.string().openapi({ example: 'delivered' }),
  statusCode: z.number().int().nullable().openapi({ example: 200 }),
  responseBody: z.string().nullable().openapi({ example: 'OK' }),
  error: z.string().nullable().openapi({ example: 'Connection timeout' }),
  attempt: z.number().int().openapi({ example: 1 }),
  nextRetryAt: z.string().datetime().nullable().openapi({ example: '2026-12-01T10:05:00Z' }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  completedAt: z.string().datetime().nullable().openapi({ example: '2026-12-01T10:00:05Z' }),
});

const webhookWithDeliveriesResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  name: z.string().openapi({ example: 'Task Created Webhook' }),
  url: z.string().url().openapi({ example: 'https://example.com/webhook' }),
  events: z.array(z.string()).openapi({ example: ['task.created', 'task.updated'] }),
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  isActive: z.boolean().openapi({ example: true }),
  deliveries: z.array(deliveryResponse),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  updatedAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const paginatedWebhooksResponse = z.object({
  webhooks: z.array(webhookResponse),
  total: z.number().int().openapi({ example: 10 }),
  page: z.number().int().openapi({ example: 1 }),
  limit: z.number().int().openapi({ example: 20 }),
  totalPages: z.number().int().openapi({ example: 1 }),
});

const paginatedDeliveriesResponse = z.object({
  deliveries: z.array(deliveryResponse),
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
        title: 'Webhook Service API',
        version: '1.0.0',
        description: 'Webhook service for the Task Management Backend. Handles webhook registration, HMAC-SHA256 signing, delivery retry with exponential backoff, and delivery tracking.',
        contact: { name: 'API Support', email: 'support@example.com' },
        license: { name: 'MIT', url: 'https://opensource.org/licenses/MIT' },
      },
      servers: [{ url: 'http://localhost:3011', description: 'Local development server' }],
      security: [{ bearerAuth: [] }],
      tags: [
        { name: 'Webhooks', description: 'Webhook registration and management' },
        { name: 'Deliveries', description: 'Webhook delivery tracking and retry' },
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
      customSiteTitle: 'Webhook Service API Documentation',
    })
  );
}

registry.registerPath({
  method: 'get',
  path: '/api/v1/webhooks',
  summary: 'List webhooks',
  description: 'Returns paginated list of webhooks. Filter by projectId and active status.',
  tags: ['Webhooks'],
  security: [{ bearerAuth: [] }],
  request: { query: listWebhooksQuery },
  responses: {
    200: { description: 'Paginated webhooks', content: { 'application/json': { schema: paginatedWebhooksResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/webhooks',
  summary: 'Create webhook',
  description: 'Registers a new webhook with HMAC secret for signature verification.',
  tags: ['Webhooks'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: createWebhookBody } } } },
  responses: {
    201: { description: 'Webhook created', content: { 'application/json': { schema: z.object({ data: webhookResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Project not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/webhooks/{webhookId}',
  summary: 'Get webhook by ID',
  description: 'Returns webhook details with recent deliveries.',
  tags: ['Webhooks'],
  security: [{ bearerAuth: [] }],
  request: { params: webhookParams },
  responses: {
    200: { description: 'Webhook details with deliveries', content: { 'application/json': { schema: z.object({ data: webhookWithDeliveriesResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Webhook not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/v1/webhooks/{webhookId}',
  summary: 'Update webhook',
  description: 'Updates webhook configuration (name, URL, secret, events, active status).',
  tags: ['Webhooks'],
  security: [{ bearerAuth: [] }],
  request: { params: webhookParams, body: { content: { 'application/json': { schema: updateWebhookBody } } } },
  responses: {
    200: { description: 'Webhook updated', content: { 'application/json': { schema: z.object({ data: webhookResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Webhook not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/webhooks/{webhookId}',
  summary: 'Delete webhook',
  description: 'Deletes a webhook and all its delivery history.',
  tags: ['Webhooks'],
  security: [{ bearerAuth: [] }],
  request: { params: webhookParams },
  responses: {
    204: { description: 'Webhook deleted' },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Webhook not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/webhooks/{webhookId}/deliveries',
  summary: 'List webhook deliveries',
  description: 'Returns paginated list of delivery attempts for a webhook. Filter by status.',
  tags: ['Deliveries'],
  security: [{ bearerAuth: [] }],
  request: { params: webhookParams, query: listDeliveriesQuery },
  responses: {
    200: { description: 'Paginated deliveries', content: { 'application/json': { schema: paginatedDeliveriesResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Webhook not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/webhooks/{webhookId}/deliveries/{deliveryId}/retry',
  summary: 'Retry failed delivery',
  description: 'Manually retries a failed webhook delivery.',
  tags: ['Deliveries'],
  security: [{ bearerAuth: [] }],
  request: { params: deliveryParams },
  responses: {
    200: { description: 'Delivery retry initiated', content: { 'application/json': { schema: messageResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Webhook or delivery not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});
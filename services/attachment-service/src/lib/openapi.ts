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

const createAttachmentBody = z.object({
  filename: z.string().min(1).max(255).openapi({ example: 'abc123.pdf', description: 'Stored filename' }),
  originalName: z.string().min(1).max(255).openapi({ example: 'report.pdf', description: 'Original filename' }),
  mimeType: z.string().min(1).max(100).openapi({ example: 'application/pdf', description: 'MIME type' }),
  size: z.number().int().positive().openapi({ example: 1024000, description: 'File size in bytes' }),
  path: z.string().min(1).max(500).openapi({ example: '/uploads/attachments/abc123.pdf', description: 'File storage path' }),
  taskId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Task ID' }),
  uploadedBy: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user', description: 'Uploader user ID' }),
});

const attachmentParams = z.object({
  attachmentId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Attachment ID (cuid)' }),
});

const listAttachmentsQuery = z.object({
  taskId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Filter by task' }),
  uploadedBy: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123user', description: 'Filter by uploader' }),
  page: z.coerce.number().int().positive().default(1).openapi({ example: 1, description: 'Page number' }),
  limit: z.coerce.number().int().positive().max(100).default(20).openapi({ example: 20, description: 'Items per page' }),
});

const attachmentResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  filename: z.string().openapi({ example: 'abc123.pdf' }),
  originalName: z.string().openapi({ example: 'report.pdf' }),
  mimeType: z.string().openapi({ example: 'application/pdf' }),
  size: z.number().int().openapi({ example: 1024000 }),
  path: z.string().openapi({ example: '/uploads/attachments/abc123.pdf' }),
  taskId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  uploadedBy: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user' }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  updatedAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const paginatedAttachmentsResponse = z.object({
  attachments: z.array(attachmentResponse),
  total: z.number().int().openapi({ example: 10 }),
  page: z.number().int().openapi({ example: 1 }),
  limit: z.number().int().openapi({ example: 20 }),
  totalPages: z.number().int().openapi({ example: 1 }),
});

export function setupSwagger(app: Express): void {
  const generator = new OpenApiGeneratorV3(registry.definitions);

  app.get('/docs/openapi.json', (_req, res) => {
    const doc = generator.generateDocument({
      openapi: '3.0.3',
      info: {
        title: 'Attachment Service API',
        version: '1.0.0',
        description: 'Attachment service for the Task Management Backend. Handles file upload, metadata, and local storage.',
        contact: { name: 'API Support', email: 'support@example.com' },
        license: { name: 'MIT', url: 'https://opensource.org/licenses/MIT' },
      },
      servers: [{ url: 'http://localhost:3008', description: 'Local development server' }],
      security: [{ bearerAuth: [] }],
      tags: [{ name: 'Attachments', description: 'Attachment management' }],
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
      customSiteTitle: 'Attachment Service API Documentation',
    })
  );
}

registry.registerPath({
  method: 'get',
  path: '/api/v1/attachments',
  summary: 'List attachments',
  description: 'Returns paginated list of attachments. Filter by taskId or uploadedBy.',
  tags: ['Attachments'],
  security: [{ bearerAuth: [] }],
  request: { query: listAttachmentsQuery },
  responses: {
    200: { description: 'Paginated attachments', content: { 'application/json': { schema: paginatedAttachmentsResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/attachments',
  summary: 'Create attachment record',
  description: 'Creates attachment metadata record after file upload.',
  tags: ['Attachments'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: createAttachmentBody } } } },
  responses: {
    201: { description: 'Attachment created', content: { 'application/json': { schema: z.object({ data: attachmentResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Task not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/attachments/{attachmentId}',
  summary: 'Get attachment by ID',
  description: 'Returns attachment metadata.',
  tags: ['Attachments'],
  security: [{ bearerAuth: [] }],
  request: { params: attachmentParams },
  responses: {
    200: { description: 'Attachment details', content: { 'application/json': { schema: z.object({ data: attachmentResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Attachment not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/attachments/{attachmentId}',
  summary: 'Delete attachment',
  description: 'Deletes attachment metadata and file. Only uploader can delete.',
  tags: ['Attachments'],
  security: [{ bearerAuth: [] }],
  request: { params: attachmentParams },
  responses: {
    204: { description: 'Attachment deleted' },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    403: { description: 'Forbidden (not uploader)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Attachment not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});
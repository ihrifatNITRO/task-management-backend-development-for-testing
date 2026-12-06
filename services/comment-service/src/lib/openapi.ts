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

const createCommentBody = z.object({
  content: z.string().min(1).max(10000).openapi({ example: 'This is a comment', description: 'Comment content' }),
  taskId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Task ID' }),
  parentId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123parent', description: 'Parent comment ID for replies' }),
});

const updateCommentBody = z.object({
  content: z.string().min(1).max(10000).optional().openapi({ example: 'Updated comment content' }),
});

const commentParams = z.object({
  commentId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Comment ID (cuid)' }),
});

const listCommentsQuery = z.object({
  taskId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Filter by task' }),
  page: z.coerce.number().int().positive().default(1).openapi({ example: 1, description: 'Page number' }),
  limit: z.coerce.number().int().positive().max(100).default(20).openapi({ example: 20, description: 'Items per page' }),
  includeReplies: z.coerce.boolean().optional().openapi({ example: false, description: 'Include nested replies' }),
});

const createReplyBody = z.object({
  content: z.string().min(1).max(10000).openapi({ example: 'This is a reply', description: 'Reply content' }),
  taskId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Task ID' }),
});

const listRepliesQuery = z.object({
  page: z.coerce.number().int().positive().default(1).openapi({ example: 1, description: 'Page number' }),
  limit: z.coerce.number().int().positive().max(100).default(20).openapi({ example: 20, description: 'Items per page' }),
});

const commentResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  content: z.string().openapi({ example: 'This is a comment' }),
  taskId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  authorId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user' }),
  parentId: z.string().cuid().nullable().openapi({ example: 'clx7k9v2m0000abc123parent' }),
  isEdited: z.boolean().openapi({ example: false }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  updatedAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  author: z.object({
    id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user' }),
    email: z.string().email().openapi({ example: 'user@example.com' }),
    name: z.string().openapi({ example: 'John Doe' }),
    displayName: z.string().nullable().openapi({ example: 'John' }),
    avatarUrl: z.string().nullable().openapi({ example: '/uploads/avatars/abc123.jpg' }),
  }).optional(),
  replies: z.array(z.any()).optional(),
});

const paginatedCommentsResponse = z.object({
  comments: z.array(commentResponse),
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
        title: 'Comment Service API',
        version: '1.0.0',
        description: 'Comment service for the Task Management Backend. Handles comments, replies, @mentions, and edit history.',
        contact: { name: 'API Support', email: 'support@example.com' },
        license: { name: 'MIT', url: 'https://opensource.org/licenses/MIT' },
      },
      servers: [{ url: 'http://localhost:3007', description: 'Local development server' }],
      security: [{ bearerAuth: [] }],
      tags: [
        { name: 'Comments', description: 'Comment CRUD operations' },
        { name: 'Replies', description: 'Reply management for comments' },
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
      customSiteTitle: 'Comment Service API Documentation',
    })
  );
}

registry.registerPath({
  method: 'get',
  path: '/api/v1/comments',
  summary: 'List comments',
  description: 'Returns paginated list of comments. Filter by taskId. Optionally include replies.',
  tags: ['Comments'],
  security: [{ bearerAuth: [] }],
  request: { query: listCommentsQuery },
  responses: {
    200: { description: 'Paginated comments', content: { 'application/json': { schema: paginatedCommentsResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/comments',
  summary: 'Create comment',
  description: 'Creates a new comment or reply (if parentId provided).',
  tags: ['Comments'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: createCommentBody } } } },
  responses: {
    201: { description: 'Comment created', content: { 'application/json': { schema: z.object({ data: commentResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Task or parent comment not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/comments/{commentId}',
  summary: 'Get comment by ID',
  description: 'Returns comment details with optional replies.',
  tags: ['Comments'],
  security: [{ bearerAuth: [] }],
  request: { params: commentParams },
  responses: {
    200: { description: 'Comment details', content: { 'application/json': { schema: z.object({ data: commentResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Comment not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/v1/comments/{commentId}',
  summary: 'Update comment',
  description: 'Updates comment content. Marks isEdited = true.',
  tags: ['Comments'],
  security: [{ bearerAuth: [] }],
  request: { params: commentParams, body: { content: { 'application/json': { schema: updateCommentBody } } } },
  responses: {
    200: { description: 'Comment updated', content: { 'application/json': { schema: z.object({ data: commentResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Comment not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/comments/{commentId}',
  summary: 'Delete comment',
  description: 'Deletes a comment and all its replies.',
  tags: ['Comments'],
  security: [{ bearerAuth: [] }],
  request: { params: commentParams },
  responses: {
    204: { description: 'Comment deleted' },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Comment not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/comments/{commentId}/replies',
  summary: 'Create reply',
  description: 'Creates a reply to a comment.',
  tags: ['Replies'],
  security: [{ bearerAuth: [] }],
  request: { params: commentParams, body: { content: { 'application/json': { schema: createReplyBody } } } },
  responses: {
    201: { description: 'Reply created', content: { 'application/json': { schema: z.object({ data: commentResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Comment or task not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/comments/{commentId}/replies',
  summary: 'List replies',
  description: 'Returns paginated list of replies for a comment.',
  tags: ['Replies'],
  security: [{ bearerAuth: [] }],
  request: { params: commentParams, query: listRepliesQuery },
  responses: {
    200: { description: 'Paginated replies', content: { 'application/json': { schema: paginatedCommentsResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Comment not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});
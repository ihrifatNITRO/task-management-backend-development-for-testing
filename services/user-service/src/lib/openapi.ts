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

const updateProfileBody = z.object({
  displayName: z.string().min(1).max(100).optional().openapi({ example: 'John Doe', description: 'Display name' }),
  bio: z.string().max(500).optional().openapi({ example: 'Software developer', description: 'User bio' }),
  timezone: z.string().max(50).optional().openapi({ example: 'America/New_York', description: 'User timezone' }),
  locale: z.string().max(10).optional().openapi({ example: 'en-US', description: 'User locale' }),
});

const updatePreferencesBody = z.object({
  emailNotifications: z.boolean().optional().openapi({ example: true, description: 'Enable email notifications' }),
  pushNotifications: z.boolean().optional().openapi({ example: false, description: 'Enable push notifications' }),
  theme: z.enum(['light', 'dark', 'system']).optional().openapi({ example: 'system', description: 'UI theme' }),
});

const userProfileResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  email: z.string().email().openapi({ example: 'user@example.com' }),
  name: z.string().openapi({ example: 'John Doe' }),
  displayName: z.string().nullable().openapi({ example: 'John Doe' }),
  bio: z.string().nullable().openapi({ example: 'Software developer' }),
  avatarUrl: z.string().nullable().openapi({ example: '/uploads/avatars/abc123.jpg' }),
  timezone: z.string().nullable().openapi({ example: 'America/New_York' }),
  locale: z.string().nullable().openapi({ example: 'en-US' }),
  emailVerified: z.boolean().openapi({ example: true }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  updatedAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const userListItemResponse = z.object({
  userId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  displayName: z.string().nullable().openapi({ example: 'John Doe' }),
  bio: z.string().nullable().openapi({ example: 'Software developer' }),
  avatarUrl: z.string().nullable().openapi({ example: '/uploads/avatars/abc123.jpg' }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  updatedAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const userListResponse = z.object({
  users: z.array(userListItemResponse),
  total: z.number().openapi({ example: 5 }),
  page: z.number().openapi({ example: 1 }),
  limit: z.number().openapi({ example: 10 }),
  totalPages: z.number().openapi({ example: 1 }),
});

const userPreferencesResponse = z.object({
  emailNotifications: z.boolean().openapi({ example: true }),
  pushNotifications: z.boolean().openapi({ example: false }),
  theme: z.enum(['light', 'dark', 'system']).openapi({ example: 'system' }),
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
        title: 'User Service API',
        version: '1.0.0',
        description: 'User profile and preferences service for the Task Management Backend.',
        contact: { name: 'API Support', email: 'support@example.com' },
        license: { name: 'MIT', url: 'https://opensource.org/licenses/MIT' },
      },
      servers: [{ url: 'http://localhost:3002', description: 'Local development server' }],
      security: [{ bearerAuth: [] }],
      tags: [{ name: 'Profile', description: 'User profile management' }, { name: 'Preferences', description: 'User preferences' }, { name: 'Avatar', description: 'Avatar upload and management' }, { name: 'Users', description: 'User discovery and listing' }],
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
      customSiteTitle: 'User Service API Documentation',
    })
  );
}

registry.registerPath({
  method: 'get',
  path: '/api/v1/users/me',
  summary: 'Get current user profile',
  description: 'Returns the authenticated user profile including preferences and avatar.',
  tags: ['Profile'],
  security: [{ bearerAuth: [] }],
  responses: {
    200: { description: 'User profile', content: { 'application/json': { schema: z.object({ data: userProfileResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/v1/users/me',
  summary: 'Update user profile',
  description: 'Updates user profile fields (displayName, bio, timezone, locale).',
  tags: ['Profile'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: updateProfileBody } } } },
  responses: {
    200: { description: 'Profile updated', content: { 'application/json': { schema: z.object({ data: userProfileResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/v1/users/me/preferences',
  summary: 'Update user preferences',
  description: 'Updates user preferences (emailNotifications, pushNotifications, theme).',
  tags: ['Preferences'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: updatePreferencesBody } } } },
  responses: {
    200: { description: 'Preferences updated', content: { 'application/json': { schema: z.object({ data: userPreferencesResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/users/me/avatar',
  summary: 'Upload avatar',
  description: 'Uploads user avatar image (jpeg, png, gif, webp, max 5MB). Returns avatar URL.',
  tags: ['Avatar'],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: {
        'multipart/form-data': {
          schema: z.object({
            avatar: z.instanceof(File).openapi({ description: 'Avatar image file', format: 'binary' }),
          }),
        },
      },
    },
  },
  responses: {
    200: { description: 'Avatar uploaded', content: { 'application/json': { schema: z.object({ data: z.object({ avatarUrl: z.string().openapi({ example: '/uploads/avatars/abc123.jpg' }) }) }) } } },
    400: { description: 'Invalid file type or size', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/users/me/avatar',
  summary: 'Delete avatar',
  description: 'Removes user avatar and resets to default.',
  tags: ['Avatar'],
  security: [{ bearerAuth: [] }],
  responses: {
    200: { description: 'Avatar deleted', content: { 'application/json': { schema: messageResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/users',
  summary: 'List users',
  description: 'Returns a paginated list of users with their profile info (userId, displayName, bio, avatarUrl). Useful for discovering users to add as workspace members. Supports optional search by display name or bio.',
  tags: ['Users'],
  security: [{ bearerAuth: [] }],
  responses: {
    200: { description: 'Users listed', content: { 'application/json': { schema: z.object({ data: userListResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});
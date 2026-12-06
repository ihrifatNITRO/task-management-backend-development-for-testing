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

const createWorkspaceBody = z.object({
  name: z.string().min(1).max(100).openapi({ example: 'My Workspace', description: 'Workspace name' }),
  slug: z.string().min(1).max(50).regex(/^[a-z0-9-]+$/).openapi({ example: 'my-workspace', description: 'URL-friendly slug' }),
  description: z.string().max(500).optional().nullable().openapi({ example: 'Team workspace for projects', description: 'Workspace description' }),
});

const updateWorkspaceBody = z.object({
  name: z.string().min(1).max(100).optional().openapi({ example: 'Updated Workspace' }),
  slug: z.string().min(1).max(50).regex(/^[a-z0-9-]+$/).optional().openapi({ example: 'updated-workspace' }),
  description: z.string().max(500).optional().nullable().openapi({ example: 'Updated description' }),
});

const workspaceParams = z.object({
  workspaceId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Workspace ID (cuid)' }),
});

const memberParams = z.object({
  workspaceId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  userId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user', description: 'User ID' }),
});

const addMemberBody = z.object({
  userId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user', description: 'User ID to add' }),
  role: z.enum(['owner', 'admin', 'member', 'viewer']).default('member').openapi({ example: 'member', description: 'Member role' }),
});

const updateMemberBody = z.object({
  role: z.enum(['owner', 'admin', 'member', 'viewer']).openapi({ example: 'admin', description: 'New role' }),
});

const listWorkspacesQuery = z.object({
  page: z.coerce.number().int().positive().default(1).openapi({ example: 1, description: 'Page number' }),
  limit: z.coerce.number().int().positive().max(100).default(10).openapi({ example: 10, description: 'Items per page' }),
});

const workspaceResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  name: z.string().openapi({ example: 'My Workspace' }),
  slug: z.string().openapi({ example: 'my-workspace' }),
  description: z.string().nullable().openapi({ example: 'Team workspace for projects' }),
  ownerId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user' }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  updatedAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const memberResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123mem' }),
  workspaceId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  userId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user' }),
  role: z.enum(['owner', 'admin', 'member', 'viewer']).openapi({ example: 'member' }),
  user: z.object({
    id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user' }),
    email: z.string().email().openapi({ example: 'user@example.com' }),
    name: z.string().openapi({ example: 'John Doe' }),
    displayName: z.string().nullable().openapi({ example: 'John' }),
    avatarUrl: z.string().nullable().openapi({ example: '/uploads/avatars/abc123.jpg' }),
  }).optional(),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const paginatedWorkspacesResponse = z.object({
  workspaces: z.array(workspaceResponse),
  total: z.number().int().openapi({ example: 5 }),
  page: z.number().int().openapi({ example: 1 }),
  limit: z.number().int().openapi({ example: 10 }),
  totalPages: z.number().int().openapi({ example: 1 }),
});

const paginatedMembersResponse = z.object({
  members: z.array(memberResponse),
  total: z.number().int().openapi({ example: 3 }),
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
        title: 'Workspace Service API',
        version: '1.0.0',
        description: 'Workspace management service for the Task Management Backend. Handles workspace CRUD, members, and roles.',
        contact: { name: 'API Support', email: 'support@example.com' },
        license: { name: 'MIT', url: 'https://opensource.org/licenses/MIT' },
      },
      servers: [{ url: 'http://localhost:3003', description: 'Local development server' }],
      security: [{ bearerAuth: [] }],
      tags: [
        { name: 'Workspaces', description: 'Workspace CRUD operations' },
        { name: 'Members', description: 'Workspace member management' },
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
      customSiteTitle: 'Workspace Service API Documentation',
    })
  );
}

registry.registerPath({
  method: 'get',
  path: '/api/v1/workspaces',
  summary: 'List user workspaces',
  description: 'Returns paginated list of workspaces the user belongs to.',
  tags: ['Workspaces'],
  security: [{ bearerAuth: [] }],
  request: { query: listWorkspacesQuery },
  responses: {
    200: { description: 'Paginated workspaces', content: { 'application/json': { schema: paginatedWorkspacesResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/workspaces',
  summary: 'Create workspace',
  description: 'Creates a new workspace. Current user becomes owner.',
  tags: ['Workspaces'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: createWorkspaceBody } } } },
  responses: {
    201: { description: 'Workspace created', content: { 'application/json': { schema: z.object({ data: workspaceResponse }) } } },
    400: { description: 'Slug already exists', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/workspaces/{workspaceId}',
  summary: 'Get workspace by ID',
  description: 'Returns workspace details including member count.',
  tags: ['Workspaces'],
  security: [{ bearerAuth: [] }],
  request: { params: workspaceParams },
  responses: {
    200: { description: 'Workspace details', content: { 'application/json': { schema: z.object({ data: workspaceResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Workspace not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/v1/workspaces/{workspaceId}',
  summary: 'Update workspace',
  description: 'Updates workspace name, slug, or description. Only owner/admin can update.',
  tags: ['Workspaces'],
  security: [{ bearerAuth: [] }],
  request: { params: workspaceParams, body: { content: { 'application/json': { schema: updateWorkspaceBody } } } },
  responses: {
    200: { description: 'Workspace updated', content: { 'application/json': { schema: z.object({ data: workspaceResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    403: { description: 'Forbidden (not owner/admin)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Workspace not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/workspaces/{workspaceId}',
  summary: 'Delete workspace',
  description: 'Deletes workspace and all associated data. Only owner can delete.',
  tags: ['Workspaces'],
  security: [{ bearerAuth: [] }],
  request: { params: workspaceParams },
  responses: {
    204: { description: 'Workspace deleted' },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    403: { description: 'Forbidden (not owner)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Workspace not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/workspaces/{workspaceId}/members',
  summary: 'List workspace members',
  description: 'Returns paginated list of workspace members with roles.',
  tags: ['Members'],
  security: [{ bearerAuth: [] }],
  request: { params: workspaceParams, query: listWorkspacesQuery },
  responses: {
    200: { description: 'Paginated members', content: { 'application/json': { schema: paginatedMembersResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Workspace not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/workspaces/{workspaceId}/members',
  summary: 'Add member to workspace',
  description: 'Invites a user to the workspace with specified role.',
  tags: ['Members'],
  security: [{ bearerAuth: [] }],
  request: { params: workspaceParams, body: { content: { 'application/json': { schema: addMemberBody } } } },
  responses: {
    201: { description: 'Member added', content: { 'application/json': { schema: z.object({ data: memberResponse }) } } },
    400: { description: 'User already a member', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    403: { description: 'Forbidden (not owner/admin)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Workspace or user not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/v1/workspaces/{workspaceId}/members/{userId}',
  summary: 'Update member role',
  description: 'Updates a member role in the workspace. Only owner can change roles.',
  tags: ['Members'],
  security: [{ bearerAuth: [] }],
  request: { params: memberParams, body: { content: { 'application/json': { schema: updateMemberBody } } } },
  responses: {
    200: { description: 'Role updated', content: { 'application/json': { schema: z.object({ data: memberResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    403: { description: 'Forbidden (not owner)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Workspace or member not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/workspaces/{workspaceId}/members/{userId}',
  summary: 'Remove member from workspace',
  description: 'Removes a member from the workspace. Owner cannot be removed.',
  tags: ['Members'],
  security: [{ bearerAuth: [] }],
  request: { params: memberParams },
  responses: {
    204: { description: 'Member removed' },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    403: { description: 'Forbidden (not owner/admin, or trying to remove owner)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Workspace or member not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});
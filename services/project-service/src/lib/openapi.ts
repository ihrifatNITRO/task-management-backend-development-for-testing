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

const createProjectBody = z.object({
  name: z.string().min(1).max(100).openapi({ example: 'Website Redesign', description: 'Project name' }),
  key: z.string().min(1).max(20).regex(/^[A-Z0-9]+$/).openapi({ example: 'WEB', description: 'Project key (uppercase, for task IDs)' }),
  description: z.string().max(500).optional().nullable().openapi({ example: 'Redesign company website', description: 'Project description' }),
  workspaceId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Workspace ID' }),
});

const updateProjectBody = z.object({
  name: z.string().min(1).max(100).optional().openapi({ example: 'Updated Project' }),
  key: z.string().min(1).max(20).regex(/^[A-Z0-9]+$/).optional().openapi({ example: 'WEB' }),
  description: z.string().max(500).optional().nullable().openapi({ example: 'Updated description' }),
  workspaceId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123def' }),
});

const projectParams = z.object({
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Project ID (cuid)' }),
});

const memberParams = z.object({
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  userId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user', description: 'User ID' }),
});

const addMemberBody = z.object({
  userId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user', description: 'User ID to add' }),
  role: z.enum(['owner', 'admin', 'member', 'viewer']).default('member').openapi({ example: 'member', description: 'Member role' }),
});

const updateMemberBody = z.object({
  role: z.enum(['owner', 'admin', 'member', 'viewer']).openapi({ example: 'admin', description: 'New role' }),
});

const listProjectsQuery = z.object({
  workspaceId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Filter by workspace' }),
  page: z.coerce.number().int().positive().default(1).openapi({ example: 1, description: 'Page number' }),
  limit: z.coerce.number().int().positive().max(100).default(10).openapi({ example: 10, description: 'Items per page' }),
});

const projectResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  name: z.string().openapi({ example: 'Website Redesign' }),
  key: z.string().openapi({ example: 'WEB' }),
  description: z.string().nullable().openapi({ example: 'Redesign company website' }),
  workspaceId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  updatedAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const memberResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123mem' }),
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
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

const paginatedProjectsResponse = z.object({
  projects: z.array(projectResponse),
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
        title: 'Project Service API',
        version: '1.0.0',
        description: 'Project management service for the Task Management Backend. Handles project CRUD, project keys, and members.',
        contact: { name: 'API Support', email: 'support@example.com' },
        license: { name: 'MIT', url: 'https://opensource.org/licenses/MIT' },
      },
      servers: [{ url: 'http://localhost:3004', description: 'Local development server' }],
      security: [{ bearerAuth: [] }],
      tags: [
        { name: 'Projects', description: 'Project CRUD operations' },
        { name: 'Members', description: 'Project member management' },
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
      customSiteTitle: 'Project Service API Documentation',
    })
  );
}

registry.registerPath({
  method: 'get',
  path: '/api/v1/projects',
  summary: 'List projects',
  description: 'Returns paginated list of projects. Filter by workspaceId.',
  tags: ['Projects'],
  security: [{ bearerAuth: [] }],
  request: { query: listProjectsQuery },
  responses: {
    200: { description: 'Paginated projects', content: { 'application/json': { schema: paginatedProjectsResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/projects',
  summary: 'Create project',
  description: 'Creates a new project with unique key. Current user becomes owner.',
  tags: ['Projects'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: createProjectBody } } } },
  responses: {
    201: { description: 'Project created', content: { 'application/json': { schema: z.object({ data: projectResponse }) } } },
    400: { description: 'Key already exists in workspace', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/projects/{projectId}',
  summary: 'Get project by ID',
  description: 'Returns project details.',
  tags: ['Projects'],
  security: [{ bearerAuth: [] }],
  request: { params: projectParams },
  responses: {
    200: { description: 'Project details', content: { 'application/json': { schema: z.object({ data: projectResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Project not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/v1/projects/{projectId}',
  summary: 'Update project',
  description: 'Updates project name, key, description, or workspace. Only owner/admin can update.',
  tags: ['Projects'],
  security: [{ bearerAuth: [] }],
  request: { params: projectParams, body: { content: { 'application/json': { schema: updateProjectBody } } } },
  responses: {
    200: { description: 'Project updated', content: { 'application/json': { schema: z.object({ data: projectResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    403: { description: 'Forbidden (not owner/admin)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Project not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/projects/{projectId}',
  summary: 'Delete project',
  description: 'Deletes project and all associated data. Only owner can delete.',
  tags: ['Projects'],
  security: [{ bearerAuth: [] }],
  request: { params: projectParams },
  responses: {
    204: { description: 'Project deleted' },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    403: { description: 'Forbidden (not owner)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Project not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/projects/{projectId}/members',
  summary: 'List project members',
  description: 'Returns paginated list of project members with roles.',
  tags: ['Members'],
  security: [{ bearerAuth: [] }],
  request: { params: projectParams, query: listProjectsQuery },
  responses: {
    200: { description: 'Paginated members', content: { 'application/json': { schema: paginatedMembersResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Project not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/projects/{projectId}/members',
  summary: 'Add member to project',
  description: 'Adds a user to the project with specified role.',
  tags: ['Members'],
  security: [{ bearerAuth: [] }],
  request: { params: projectParams, body: { content: { 'application/json': { schema: addMemberBody } } } },
  responses: {
    201: { description: 'Member added', content: { 'application/json': { schema: z.object({ data: memberResponse }) } } },
    400: { description: 'User already a member', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    403: { description: 'Forbidden (not owner/admin)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Project or user not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/v1/projects/{projectId}/members/{userId}',
  summary: 'Update member role',
  description: 'Updates a member role in the project. Only owner can change roles.',
  tags: ['Members'],
  security: [{ bearerAuth: [] }],
  request: { params: memberParams, body: { content: { 'application/json': { schema: updateMemberBody } } } },
  responses: {
    200: { description: 'Role updated', content: { 'application/json': { schema: z.object({ data: memberResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    403: { description: 'Forbidden (not owner)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Project or member not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/projects/{projectId}/members/{userId}',
  summary: 'Remove member from project',
  description: 'Removes a member from the project. Owner cannot be removed.',
  tags: ['Members'],
  security: [{ bearerAuth: [] }],
  request: { params: memberParams },
  responses: {
    204: { description: 'Member removed' },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    403: { description: 'Forbidden (not owner/admin, or trying to remove owner)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Project or member not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});
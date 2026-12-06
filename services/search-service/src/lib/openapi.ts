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

const searchQuery = z.object({
  q: z.string().min(1).max(500).openapi({ example: 'login bug', description: 'Search query' }),
  entityType: z.string().max(50).optional().openapi({ example: 'task', description: 'Filter by entity type' }),
  projectId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Filter by project' }),
  page: z.coerce.number().int().positive().default(1).openapi({ example: 1, description: 'Page number' }),
  limit: z.coerce.number().int().positive().max(100).default(10).openapi({ example: 10, description: 'Items per page' }),
});

const indexEntityBody = z.object({
  entityType: z.string().min(1).max(50).openapi({ example: 'task', description: 'Entity type' }),
  entityId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Entity ID' }),
  title: z.string().min(1).max(500).openapi({ example: 'Fix login bug', description: 'Entity title' }),
  content: z.string().min(1).max(10000).openapi({ example: 'Users cannot login with OAuth...', description: 'Entity content for search' }),
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123proj', description: 'Project ID' }),
  metadata: z.record(z.unknown()).optional().openapi({ example: { status: 'in_progress', priority: 'high' }, description: 'Additional metadata' }),
});

const indexParams = z.object({
  indexId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123idx', description: 'Search index ID' }),
});

const updateIndexBody = z.object({
  title: z.string().min(1).max(500).optional().openapi({ example: 'Updated title' }),
  content: z.string().min(1).max(10000).optional().openapi({ example: 'Updated content' }),
  metadata: z.record(z.unknown()).optional().openapi({ example: { status: 'done' } }),
});

const createSavedSearchBody = z.object({
  name: z.string().min(1).max(100).openapi({ example: 'My Bugs', description: 'Saved search name' }),
  query: z.string().min(1).max(500).openapi({ example: 'bug priority:high', description: 'Search query' }),
  filters: z.record(z.unknown()).optional().openapi({ example: { entityType: 'task', status: 'open' }, description: 'Additional filters' }),
  projectId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Project ID' }),
  isShared: z.boolean().optional().openapi({ example: false, description: 'Share with team' }),
});

const savedSearchParams = z.object({
  savedSearchId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123ss', description: 'Saved search ID' }),
});

const updateSavedSearchBody = z.object({
  name: z.string().min(1).max(100).optional().openapi({ example: 'Updated Saved Search' }),
  query: z.string().min(1).max(500).optional().openapi({ example: 'bug priority:high' }),
  filters: z.record(z.unknown()).optional().openapi({ example: { entityType: 'task' } }),
  isShared: z.boolean().optional().openapi({ example: true }),
});

const listSavedSearchesQuery = z.object({
  userId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123user', description: 'Filter by user' }),
  projectId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Filter by project' }),
  page: z.coerce.number().int().positive().default(1).openapi({ example: 1, description: 'Page number' }),
  limit: z.coerce.number().int().positive().max(100).default(10).openapi({ example: 10, description: 'Items per page' }),
});

const searchResultResponse = z.object({
  entityType: z.string().openapi({ example: 'task' }),
  entityId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  title: z.string().openapi({ example: 'Fix login bug' }),
  content: z.string().openapi({ example: 'Users cannot login with OAuth...' }),
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123proj' }),
  metadata: z.record(z.unknown()).nullable().openapi({ example: { status: 'in_progress', priority: 'high' } }),
  rank: z.number().openapi({ example: 0.95, description: 'Search relevance rank' }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const paginatedSearchResponse = z.object({
  results: z.array(searchResultResponse),
  total: z.number().int().openapi({ example: 42 }),
  page: z.number().int().openapi({ example: 1 }),
  limit: z.number().int().openapi({ example: 10 }),
  totalPages: z.number().int().openapi({ example: 5 }),
  query: z.string().openapi({ example: 'login bug' }),
  took: z.number().int().openapi({ example: 15, description: 'Search time in milliseconds' }),
});

const searchIndexResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123idx' }),
  entityType: z.string().openapi({ example: 'task' }),
  entityId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  title: z.string().openapi({ example: 'Fix login bug' }),
  content: z.string().openapi({ example: 'Users cannot login with OAuth...' }),
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123proj' }),
  metadata: z.record(z.unknown()).nullable().openapi({ example: { status: 'in_progress', priority: 'high' } }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  updatedAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const savedSearchResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123ss' }),
  name: z.string().openapi({ example: 'My Bugs' }),
  query: z.string().openapi({ example: 'bug priority:high' }),
  filters: z.record(z.unknown()).nullable().openapi({ example: { entityType: 'task', status: 'open' } }),
  projectId: z.string().cuid().nullable().openapi({ example: 'clx7k9v2m0000abc123def' }),
  userId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user' }),
  isShared: z.boolean().openapi({ example: false }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  updatedAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const paginatedSavedSearchesResponse = z.object({
  savedSearches: z.array(savedSearchResponse),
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
        title: 'Search Service API',
        version: '1.0.0',
        description: 'Full-text search service for the Task Management Backend. Uses PostgreSQL tsvector for fast search across tasks, comments, and other entities. Supports saved searches.',
        contact: { name: 'API Support', email: 'support@example.com' },
        license: { name: 'MIT', url: 'https://opensource.org/licenses/MIT' },
      },
      servers: [{ url: 'http://localhost:3012', description: 'Local development server' }],
      security: [{ bearerAuth: [] }],
      tags: [
        { name: 'Search', description: 'Full-text search operations' },
        { name: 'Index', description: 'Search index management' },
        { name: 'Saved Searches', description: 'Saved search queries' },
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
      customSiteTitle: 'Search Service API Documentation',
    })
  );
}

registry.registerPath({
  method: 'get',
  path: '/api/v1/search',
  summary: 'Full-text search',
  description: 'Searches indexed entities using PostgreSQL tsvector. Returns ranked results with pagination.',
  tags: ['Search'],
  security: [{ bearerAuth: [] }],
  request: { query: searchQuery },
  responses: {
    200: { description: 'Search results', content: { 'application/json': { schema: paginatedSearchResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/search/index',
  summary: 'Index entity',
  description: 'Creates or updates a search index entry for an entity.',
  tags: ['Index'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: indexEntityBody } } } },
  responses: {
    201: { description: 'Entity indexed', content: { 'application/json': { schema: z.object({ data: searchIndexResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Project not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/v1/search/index/{indexId}',
  summary: 'Update index entry',
  description: 'Updates an existing search index entry.',
  tags: ['Index'],
  security: [{ bearerAuth: [] }],
  request: { params: indexParams, body: { content: { 'application/json': { schema: updateIndexBody } } } },
  responses: {
    200: { description: 'Index updated', content: { 'application/json': { schema: z.object({ data: searchIndexResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Index entry not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/search/index/{indexId}',
  summary: 'Delete index entry',
  description: 'Removes an entity from the search index.',
  tags: ['Index'],
  security: [{ bearerAuth: [] }],
  request: { params: indexParams },
  responses: {
    204: { description: 'Index entry deleted' },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Index entry not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/search/saved',
  summary: 'Create saved search',
  description: 'Saves a search query with filters for reuse.',
  tags: ['Saved Searches'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: createSavedSearchBody } } } },
  responses: {
    201: { description: 'Saved search created', content: { 'application/json': { schema: z.object({ data: savedSearchResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/search/saved/{savedSearchId}',
  summary: 'Get saved search by ID',
  description: 'Returns saved search details.',
  tags: ['Saved Searches'],
  security: [{ bearerAuth: [] }],
  request: { params: savedSearchParams },
  responses: {
    200: { description: 'Saved search details', content: { 'application/json': { schema: z.object({ data: savedSearchResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Saved search not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/v1/search/saved/{savedSearchId}',
  summary: 'Update saved search',
  description: 'Updates saved search name, query, filters, or sharing settings.',
  tags: ['Saved Searches'],
  security: [{ bearerAuth: [] }],
  request: { params: savedSearchParams, body: { content: { 'application/json': { schema: updateSavedSearchBody } } } },
  responses: {
    200: { description: 'Saved search updated', content: { 'application/json': { schema: z.object({ data: savedSearchResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Saved search not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/search/saved/{savedSearchId}',
  summary: 'Delete saved search',
  description: 'Deletes a saved search.',
  tags: ['Saved Searches'],
  security: [{ bearerAuth: [] }],
  request: { params: savedSearchParams },
  responses: {
    204: { description: 'Saved search deleted' },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Saved search not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/search/saved',
  summary: 'List saved searches',
  description: 'Returns paginated list of saved searches for the user.',
  tags: ['Saved Searches'],
  security: [{ bearerAuth: [] }],
  request: { query: listSavedSearchesQuery },
  responses: {
    200: { description: 'Paginated saved searches', content: { 'application/json': { schema: paginatedSavedSearchesResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});
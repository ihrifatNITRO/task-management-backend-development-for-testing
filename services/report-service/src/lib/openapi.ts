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

const createReportBody = z.object({
  name: z.string().min(1).max(200).openapi({ example: 'Sprint 1 Burndown', description: 'Report name' }),
  type: z.string().min(1).max(50).openapi({ example: 'burndown', description: 'Report type: burndown, velocity, cumulative_flow, time_in_status' }),
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Project ID' }),
  filters: z.record(z.unknown()).optional().openapi({ example: { sprintId: 'clx7k9v2m0000abc123sprint', dateFrom: '2026-12-01', dateTo: '2026-12-14' }, description: 'Report filters' }),
  data: z.record(z.unknown()).openapi({ example: { dates: ['2026-12-01', '2026-12-02'], remaining: [21, 18], completed: [0, 3] }, description: 'Report data' }),
  generatedBy: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user', description: 'User who generated report' }),
});

const reportParams = z.object({
  reportId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Report ID (cuid)' }),
});

const listReportsQuery = z.object({
  projectId: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123def', description: 'Filter by project' }),
  generatedBy: z.string().cuid().optional().openapi({ example: 'clx7k9v2m0000abc123user', description: 'Filter by generator' }),
  type: z.string().max(50).optional().openapi({ example: 'burndown', description: 'Filter by report type' }),
  page: z.coerce.number().int().positive().default(1).openapi({ example: 1, description: 'Page number' }),
  limit: z.coerce.number().int().positive().max(100).default(20).openapi({ example: 20, description: 'Items per page' }),
});

const reportResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  name: z.string().openapi({ example: 'Sprint 1 Burndown' }),
  type: z.string().openapi({ example: 'burndown' }),
  projectId: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  filters: z.record(z.unknown()).nullable().openapi({ example: { sprintId: 'clx7k9v2m0000abc123sprint', dateFrom: '2026-12-01', dateTo: '2026-12-14' } }),
  data: z.record(z.unknown()).openapi({ example: { dates: ['2026-12-01', '2026-12-02'], remaining: [21, 18], completed: [0, 3] } }),
  generatedBy: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123user' }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
});

const paginatedReportsResponse = z.object({
  reports: z.array(reportResponse),
  total: z.number().int().openapi({ example: 25 }),
  page: z.number().int().openapi({ example: 1 }),
  limit: z.number().int().openapi({ example: 20 }),
  totalPages: z.number().int().openapi({ example: 2 }),
});

export function setupSwagger(app: Express): void {
  const generator = new OpenApiGeneratorV3(registry.definitions);

  app.get('/docs/openapi.json', (_req, res) => {
    const doc = generator.generateDocument({
      openapi: '3.0.3',
      info: {
        title: 'Report Service API',
        version: '1.0.0',
        description: 'Reporting service for the Task Management Backend. Generates burndown charts, velocity charts, cumulative flow diagrams, and time-in-status reports with CSV/JSON export.',
        contact: { name: 'API Support', email: 'support@example.com' },
        license: { name: 'MIT', url: 'https://opensource.org/licenses/MIT' },
      },
      servers: [{ url: 'http://localhost:3013', description: 'Local development server' }],
      security: [{ bearerAuth: [] }],
      tags: [{ name: 'Reports', description: 'Report generation and management' }],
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
      customSiteTitle: 'Report Service API Documentation',
    })
  );
}

registry.registerPath({
  method: 'get',
  path: '/api/v1/reports',
  summary: 'List reports',
  description: 'Returns paginated list of generated reports. Filter by project, generator, or type.',
  tags: ['Reports'],
  security: [{ bearerAuth: [] }],
  request: { query: listReportsQuery },
  responses: {
    200: { description: 'Paginated reports', content: { 'application/json': { schema: paginatedReportsResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/reports',
  summary: 'Create report',
  description: 'Generates a new report (burndown, velocity, cumulative_flow, time_in_status).',
  tags: ['Reports'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: createReportBody } } } },
  responses: {
    201: { description: 'Report created', content: { 'application/json': { schema: z.object({ data: reportResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Project or user not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/reports/{reportId}',
  summary: 'Get report by ID',
  description: 'Returns report details with full data.',
  tags: ['Reports'],
  security: [{ bearerAuth: [] }],
  request: { params: reportParams },
  responses: {
    200: { description: 'Report details', content: { 'application/json': { schema: z.object({ data: reportResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Report not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/reports/{reportId}',
  summary: 'Delete report',
  description: 'Deletes a generated report.',
  tags: ['Reports'],
  security: [{ bearerAuth: [] }],
  request: { params: reportParams },
  responses: {
    204: { description: 'Report deleted' },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    404: { description: 'Report not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});
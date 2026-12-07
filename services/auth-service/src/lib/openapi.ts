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

const registerBody = z.object({
  email: z.string().email().openapi({ example: 'user@example.com', description: 'User email' }),
  password: z.string().min(8).max(128).openapi({ example: 'password123', description: 'Password (min 8 chars)' }),
  name: z.string().min(1).max(100).openapi({ example: 'John Doe', description: 'User full name' }),
});

const loginBody = z.object({
  email: z.string().email().openapi({ example: 'user@example.com', description: 'User email' }),
  password: z.string().min(1).openapi({ example: 'password123', description: 'Password' }),
});

const refreshCookies = z.object({
  refreshToken: z.string().min(1).openapi({ example: 'refresh_token_here', description: 'Refresh token from cookie' }),
});

const verifyEmailQuery = z.object({
  token: z.string().min(1).openapi({ example: 'verification_token', description: 'Email verification token' }),
});

const forgotPasswordBody = z.object({
  email: z.string().email().openapi({ example: 'user@example.com', description: 'User email' }),
});

const resetPasswordBody = z.object({
  token: z.string().min(1).openapi({ example: 'reset_token', description: 'Password reset token' }),
  password: z.string().min(8).max(128).openapi({ example: 'newpassword123', description: 'New password' }),
});

const resendVerificationBody = z.object({
  email: z.string().email().openapi({ example: 'user@example.com', description: 'User email' }),
});

const authResponse = z.object({
  accessToken: z.string().openapi({ example: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...', description: 'JWT access token (15 min)' }),
  user: z.object({
    id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
    email: z.string().email().openapi({ example: 'user@example.com' }),
    name: z.string().openapi({ example: 'John Doe' }),
    emailVerified: z.boolean().openapi({ example: false }),
    createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  }),
});

const userResponse = z.object({
  id: z.string().cuid().openapi({ example: 'clx7k9v2m0000abc123def' }),
  email: z.string().email().openapi({ example: 'user@example.com' }),
  name: z.string().openapi({ example: 'John Doe' }),
  emailVerified: z.boolean().openapi({ example: true }),
  createdAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
  updatedAt: z.string().datetime().openapi({ example: '2026-12-01T10:00:00Z' }),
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
        title: 'Auth Service API',
        version: '1.0.0',
        description: 'Authentication service for the Task Management Backend. Handles registration, login, JWT tokens, password reset, and email verification.',
        contact: { name: 'API Support', email: 'support@example.com' },
        license: { name: 'MIT', url: 'https://opensource.org/licenses/MIT' },
      },
      servers: [{ url: 'http://localhost:3001', description: 'Local development server' }],
      security: [{ bearerAuth: [] }],
      tags: [{ name: 'Auth', description: 'Authentication endpoints' }],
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
      customSiteTitle: 'Auth Service API Documentation',
    })
  );
}

registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/register',
  summary: 'Register a new user',
  description: 'Creates a new user account. Returns access token in body, sets refresh token in httpOnly cookie. Sends verification email via Mailpit.\n\n**Testing flow:**\n1. Call this endpoint with email, password, name\n2. Check Mailpit UI at `http://localhost:8025` for the verification email\n3. Extract the `token` from the verification link\n4. Call `GET /api/v1/auth/verify-email?token=<token>` to verify email\n5. After verification, `user.isEmailVerified` becomes `true`',
  tags: ['Auth'],
  request: { body: { content: { 'application/json': { schema: registerBody } } } },
  responses: {
    201: { description: 'User registered', content: { 'application/json': { schema: z.object({ data: authResponse }) } } },
    400: { description: 'Email already registered', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/login',
  summary: 'Login user',
  description: 'Authenticates user credentials. Returns access token in body, sets refresh token in httpOnly cookie.',
  tags: ['Auth'],
  request: { body: { content: { 'application/json': { schema: loginBody } } } },
  responses: {
    200: { description: 'Login successful', content: { 'application/json': { schema: z.object({ data: authResponse }) } } },
    401: { description: 'Invalid credentials', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/refresh',
  summary: 'Refresh access token',
  description: 'Generates new access token using refresh token from httpOnly cookie. Rotates refresh token (new one set in cookie). Returns access token in body.',
  tags: ['Auth'],
  request: { cookies: refreshCookies },
  responses: {
    200: { description: 'Token refreshed', content: { 'application/json': { schema: z.object({ data: authResponse }) } } },
    401: { description: 'Invalid or expired refresh token', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/logout',
  summary: 'Logout user',
  description: 'Revokes refresh token and clears cookie.',
  tags: ['Auth'],
  security: [{ bearerAuth: [] }],
  responses: {
    200: { description: 'Logged out', content: { 'application/json': { schema: messageResponse } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/auth/me',
  summary: 'Get current user',
  description: 'Returns current user profile from access token.',
  tags: ['Auth'],
  security: [{ bearerAuth: [] }],
  responses: {
    200: { description: 'User profile', content: { 'application/json': { schema: z.object({ data: userResponse }) } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/auth/verify-email',
  summary: 'Verify email address',
  description: 'Verifies user email using token from verification email link.\n\n**Testing flow:**\n1. Register a user via `POST /api/v1/auth/register`\n2. Check Mailpit UI at `http://localhost:8025` for the verification email\n3. Extract the `token` query parameter from the verification link (e.g., `http://localhost:3000/auth/verify-email?token=abc123` → token is `abc123`)\n4. Call this endpoint with `?token=<extracted_token>`\n5. Returns 200 with `{ "message": "Email verified successfully" }`\n\nNote: The email link uses port 3000 (frontend), but the API endpoint is on port 3001.',
  tags: ['Auth'],
  request: { query: verifyEmailQuery },
  responses: {
    200: { description: 'Email verified', content: { 'application/json': { schema: messageResponse } } },
    400: { description: 'Invalid or expired token', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/resend-verification',
  summary: 'Resend verification email',
  description: 'Resends email verification link to user. Use if original email was lost or expired.\n\n**Testing flow:**\n1. Register a user via `POST /api/v1/auth/register` (or use existing unverified user)\n2. Call this endpoint with the user email\n3. Check Mailpit UI at `http://localhost:8025` for the new verification email\n4. Extract the `token` from the verification link\n5. Call `GET /api/v1/auth/verify-email?token=<extracted_token>` to verify\n\nRate limited: 1 request per minute, 3 per hour per email.',
  tags: ['Auth'],
  request: { body: { content: { 'application/json': { schema: resendVerificationBody } } } },
  responses: {
    200: { description: 'Verification email resent', content: { 'application/json': { schema: messageResponse } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/forgot-password',
  summary: 'Request password reset',
  description: 'Sends password reset email with token link to user email.\n\n**Testing flow:**\n1. Call this endpoint with user email\n2. Check Mailpit UI at `http://localhost:8025` for the reset email\n3. Extract the `token` from the reset link\n4. Call `POST /api/v1/auth/reset-password` with `token` and new `password`',
  tags: ['Auth'],
  request: { body: { content: { 'application/json': { schema: forgotPasswordBody } } } },
  responses: {
    200: { description: 'Reset email sent', content: { 'application/json': { schema: messageResponse } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/reset-password',
  summary: 'Reset password',
  description: 'Sets new password using token from reset email.\n\n**Testing flow:**\n1. Call `POST /api/v1/auth/forgot-password` with email\n2. Check Mailpit UI at `http://localhost:8025` for the reset email\n3. Extract the `token` from the reset link\n4. Call this endpoint with `token` and new `password`\n5. Returns 200 with `{ "message": "Password has been reset" }`',
  tags: ['Auth'],
  request: { body: { content: { 'application/json': { schema: resetPasswordBody } } } },
  responses: {
    200: { description: 'Password reset', content: { 'application/json': { schema: messageResponse } } },
    400: { description: 'Invalid or expired token', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
    422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/auth/verify',
  summary: 'Verify JWT token',
  description: 'Validates access token and returns user info. Used by other services for token verification.',
  tags: ['Auth'],
  security: [{ bearerAuth: [] }],
  responses: {
    200: { description: 'Token valid', content: { 'application/json': { schema: z.object({ data: userResponse }) } } },
    401: { description: 'Invalid or expired token', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
  },
});
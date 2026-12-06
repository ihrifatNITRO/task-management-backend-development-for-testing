# Skill: Validation

**Purpose:** Ensure all incoming data (body, params, query, headers) is validated before it reaches business logic. Prevent malformed data from corrupting the database or causing runtime errors.

**Applies to:** All Express route handlers across all microservices.

## Rules

1. **Use Zod for all validation** — Define a Zod schema for every route's body, params, and query.
2. **Reject unknown properties** — Use `.strict()` or `.strip()` on Zod objects to prevent extra fields.
3. **Validate at the route boundary** — Run validation in middleware before the controller runs.
4. **Return 422 on validation failure** — With a structured error body listing each invalid field.
5. **Never trust `req.body`, `req.params`, `req.query`** without validation.

## Schema Pattern

```typescript
// src/validators/user.validators.ts
import { z } from 'zod';

export const createUserSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email format'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    name: z.string().min(1, 'Name is required').max(100, 'Name too long'),
  }).strict(),
  params: z.object({}).strict(),
  query: z.object({}).strict(),
});

export const getUserSchema = z.object({
  body: z.object({}).strict(),
  params: z.object({
    id: z.string().cuid('Invalid user ID format'),
  }).strict(),
  query: z.object({}).strict(),
});
```

## Validation Middleware Pattern

```typescript
// src/middleware/validate.ts
import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';
import { ValidationError } from '../lib/errors';

export function validate(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse({
      body: req.body,
      params: req.params,
      query: req.query,
    });

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      throw new ValidationError('Validation failed', details);
    }

    // Attach validated data to request
    req.body = result.data.body;
    req.params = result.data.params;
    req.query = result.data.query;

    next();
  };
}
```

## Usage in Route

```typescript
// src/routes/user.routes.ts
import { Router } from 'express';
import { validate } from '../middleware/validate';
import { createUserSchema } from '../validators/user.validators';
import { createUserController } from '../controllers/user.controller';

const router = Router();

router.post('/users', validate(createUserSchema), createUserController);

export default router;
```

## Anti-Patterns (Do Not)

- ❌ Using `req.body` directly without validation
- ❌ Using `any` type for request body
- ❌ Skipping validation for "simple" endpoints
- ❌ Allowing extra fields with `.passthrough()`
- ❌ Returning raw Zod error objects to the client

## Error Response Format (422)

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "statusCode": 422,
    "details": [
      { "path": "email", "message": "Invalid email format" },
      { "path": "password", "message": "Password must be at least 8 characters" }
    ]
  }
}
```

**Status:** Core Skill — Required for all services
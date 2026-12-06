# Skill: TypeScript Strict

**Purpose:** Catch bugs at compile time, not runtime. Enforce type safety across all microservices so AI agents and humans write predictable, maintainable code.

**Applies to:** All TypeScript files across all microservices.

## Rules

1. **`tsconfig.json` must have `strict: true`** — Enables all strict type-checking options.
2. **`noUncheckedIndexedAccess: true`** — Array access and object indexing can return `undefined`, forcing explicit handling.
3. **No `any` type** — Use `unknown` for untyped data, then narrow with type guards.
4. **No non-null assertions (`!`)** on external data — Always check for null/undefined before use.
5. **Explicit return types** — All exported functions must have declared return types.
6. **No implicit `any`** — Function parameters, destructured values, and object properties must be typed.
7. **Use `readonly` for arrays/objects that shouldn't change** — Prevents accidental mutation.

## tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noPropertyAccessFromIndexSignature": false,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "skipLibCheck": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

## Type Patterns

```typescript
// ✅ GOOD: Use unknown for untyped data, then narrow
async function parseBody(raw: unknown) {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Invalid body');
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.email !== 'string') {
    throw new Error('Missing email');
  }
  return obj;
}

// ✅ GOOD: Explicit return types
export async function getUserById(id: string): Promise<User | null> {
  return prisma.user.findUnique({ where: { id } });
}

// ✅ GOOD: No non-null assertions on external data
function getDisplayName(user: User | null): string {
  if (!user) return 'Unknown';
  return user.name ?? 'Unknown'; // ?? handles null/empty
}

// ❌ BAD: any type
export async function getUser(id: any): Promise<any> {
  return prisma.user.findUnique({ where: { id } });
}

// ❌ BAD: Non-null assertion on external data
export async function getUser(id: string): Promise<User> {
  return prisma.user.findUniqueOrThrow({ where: { id } }); // Could throw at runtime
}

// ❌ BAD: Implicit any
function formatUser(user) { // No type annotation
  return user.name;
}
```

## Type Guards

```typescript
// src/lib/type-guards.ts
export function isString(value: unknown): value is string {
  return typeof value === 'string';
}

export function isNumber(value: unknown): value is number {
  return typeof value === 'number' && !isNaN(value);
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
```

## Anti-Patterns (Do Not)

- ❌ `const data: any = req.body` — defeats type safety
- ❌ `user!.name` — non-null assertion on potentially null data
- ❌ `items[0].name` without checking if items[0] exists — use `noUncheckedIndexedAccess`
- ❌ Missing return types on exported functions
- ❌ `as User` casts without validation

## Verification Command

```bash
npm run typecheck  # tsc --noEmit
```

**Status:** Core Skill — Required for all services
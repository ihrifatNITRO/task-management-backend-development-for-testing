import { z } from 'zod';

export const updateProfileSchema = z.object({
  body: z.object({
    displayName: z.string().min(1, 'Display name is required').max(100, 'Display name too long').optional(),
    bio: z.string().max(500, 'Bio too long').optional(),
    timezone: z.string().max(50, 'Timezone too long').optional(),
    locale: z.string().max(10, 'Locale too long').optional(),
  }).strict(),
});

export const updatePreferencesSchema = z.object({
  body: z.object({
    emailNotifications: z.boolean().optional(),
    pushNotifications: z.boolean().optional(),
    theme: z.enum(['light', 'dark', 'system']).optional(),
  }).strict(),
});

export const listUsersSchema = z.object({
  query: z.object({
    page: z.string().regex(/^\d+$/, 'Page must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().regex(/^\d+$/, 'Limit must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 10)),
    search: z.string().max(100, 'Search term too long').optional(),
  }).strict(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>['body'];
export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>['body'];
export type ListUsersInput = z.infer<typeof listUsersSchema>['query'];

export interface UserWithProfile {
  userId: string;
  displayName: string | null;
  bio: string | null;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}
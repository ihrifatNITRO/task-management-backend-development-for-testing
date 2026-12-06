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

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>['body'];
export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>['body'];
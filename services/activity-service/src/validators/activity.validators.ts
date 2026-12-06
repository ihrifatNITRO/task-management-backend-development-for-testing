import { z } from 'zod';

export const createActivitySchema = z.object({
  body: z.object({
    action: z.string().min(1, 'Action is required').max(100, 'Action too long'),
    entityType: z.string().min(1, 'Entity type is required').max(50, 'Entity type too long'),
    entityId: z.string().cuid('Invalid entity ID'),
    userId: z.string().cuid('Invalid user ID'),
    metadata: z.record(z.unknown()).optional(),
  }).strict(),
});

export const getActivitySchema = z.object({
  params: z.object({
    activityId: z.string().cuid('Invalid activity ID'),
  }).strict(),
});

export const listActivitiesSchema = z.object({
  query: z.object({
    entityType: z.string().max(50).optional(),
    entityId: z.string().cuid('Invalid entity ID').optional(),
    userId: z.string().cuid('Invalid user ID').optional(),
    action: z.string().max(100).optional(),
    page: z.string().regex(/^\d+$/, 'Page must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().regex(/^\d+$/, 'Limit must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 20)),
  }).strict(),
});

export type CreateActivityInput = z.infer<typeof createActivitySchema>['body'];
export type GetActivityInput = z.infer<typeof getActivitySchema>['params'];
export type ListActivitiesInput = z.infer<typeof listActivitiesSchema>['query'];
import { z } from 'zod';

export const createNotificationSchema = z.object({
  body: z.object({
    type: z.string().min(1, 'Type is required').max(50, 'Type too long'),
    title: z.string().min(1, 'Title is required').max(200, 'Title too long'),
    message: z.string().min(1, 'Message is required').max(1000, 'Message too long'),
    userId: z.string().cuid('Invalid user ID'),
    data: z.record(z.unknown()).optional(),
  }).strict(),
});

export const getNotificationSchema = z.object({
  params: z.object({
    notificationId: z.string().cuid('Invalid notification ID'),
  }).strict(),
});

export const updateNotificationSchema = z.object({
  params: z.object({
    notificationId: z.string().cuid('Invalid notification ID'),
  }).strict(),
  body: z.object({
    isRead: z.boolean().optional(),
  }).strict(),
});

export const listNotificationsSchema = z.object({
  query: z.object({
    userId: z.string().cuid('Invalid user ID').optional(),
    isRead: z.string().optional().transform((val) => val === 'true' ? true : val === 'false' ? false : undefined),
    type: z.string().max(50).optional(),
    page: z.string().regex(/^\d+$/, 'Page must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().regex(/^\d+$/, 'Limit must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 20)),
  }).strict(),
});

export const markAllReadSchema = z.object({
  body: z.object({
    userId: z.string().cuid('Invalid user ID'),
  }).strict(),
});

export type CreateNotificationInput = z.infer<typeof createNotificationSchema>['body'];
export type GetNotificationInput = z.infer<typeof getNotificationSchema>['params'];
export type UpdateNotificationInput = z.infer<typeof updateNotificationSchema>['body'];
export type ListNotificationsInput = z.infer<typeof listNotificationsSchema>['query'];
export type MarkAllReadInput = z.infer<typeof markAllReadSchema>['body'];
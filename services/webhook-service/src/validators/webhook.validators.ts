import { z } from 'zod';

export const createWebhookSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required').max(100, 'Name too long'),
    url: z.string().url('Invalid URL'),
    secret: z.string().min(1, 'Secret is required').max(255, 'Secret too long'),
    events: z.array(z.string().min(1).max(50)).min(1, 'At least one event is required'),
    projectId: z.string().cuid('Invalid project ID'),
  }).strict(),
});

export const updateWebhookSchema = z.object({
  params: z.object({
    webhookId: z.string().cuid('Invalid webhook ID'),
  }).strict(),
  body: z.object({
    name: z.string().min(1).max(100).optional(),
    url: z.string().url().optional(),
    secret: z.string().min(1).max(255).optional(),
    events: z.array(z.string().min(1).max(50)).optional(),
    isActive: z.boolean().optional(),
  }).strict(),
});

export const getWebhookSchema = z.object({
  params: z.object({
    webhookId: z.string().cuid('Invalid webhook ID'),
  }).strict(),
});

export const deleteWebhookSchema = z.object({
  params: z.object({
    webhookId: z.string().cuid('Invalid webhook ID'),
  }).strict(),
});

export const listWebhooksSchema = z.object({
  query: z.object({
    projectId: z.string().cuid('Invalid project ID').optional(),
    isActive: z.string().optional().transform((val) => val === 'true' ? true : val === 'false' ? false : undefined),
    page: z.string().regex(/^\d+$/, 'Page must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().regex(/^\d+$/, 'Limit must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 20)),
  }).strict(),
});

export const listDeliveriesSchema = z.object({
  params: z.object({
    webhookId: z.string().cuid('Invalid webhook ID'),
  }).strict(),
  query: z.object({
    status: z.string().max(20).optional(),
    page: z.string().regex(/^\d+$/, 'Page must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().regex(/^\d+$/, 'Limit must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 20)),
  }).strict(),
});

export const retryDeliverySchema = z.object({
  params: z.object({
    webhookId: z.string().cuid('Invalid webhook ID'),
    deliveryId: z.string().cuid('Invalid delivery ID'),
  }).strict(),
});

export type CreateWebhookInput = z.infer<typeof createWebhookSchema>['body'];
export type UpdateWebhookInput = z.infer<typeof updateWebhookSchema>['body'];
export type GetWebhookInput = z.infer<typeof getWebhookSchema>['params'];
export type DeleteWebhookInput = z.infer<typeof deleteWebhookSchema>['params'];
export type ListWebhooksInput = z.infer<typeof listWebhooksSchema>['query'];
export type ListDeliveriesInput = z.infer<typeof listDeliveriesSchema>['query'];
export type RetryDeliveryInput = z.infer<typeof retryDeliverySchema>['params'];
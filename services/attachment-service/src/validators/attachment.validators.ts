import { z } from 'zod';

export const createAttachmentSchema = z.object({
  body: z.object({
    filename: z.string().min(1, 'Filename is required').max(255, 'Filename too long'),
    originalName: z.string().min(1, 'Original name is required').max(255, 'Original name too long'),
    mimeType: z.string().min(1, 'MIME type is required').max(100, 'MIME type too long'),
    size: z.number().int().positive('Size must be positive'),
    path: z.string().min(1, 'Path is required').max(500, 'Path too long'),
    taskId: z.string().cuid('Invalid task ID'),
    uploadedBy: z.string().cuid('Invalid user ID'),
  }).strict(),
});

export const getAttachmentSchema = z.object({
  params: z.object({
    attachmentId: z.string().cuid('Invalid attachment ID'),
  }).strict(),
});

export const deleteAttachmentSchema = z.object({
  params: z.object({
    attachmentId: z.string().cuid('Invalid attachment ID'),
  }).strict(),
});

export const listAttachmentsSchema = z.object({
  query: z.object({
    taskId: z.string().cuid('Invalid task ID').optional(),
    uploadedBy: z.string().cuid('Invalid user ID').optional(),
    page: z.string().regex(/^\d+$/, 'Page must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().regex(/^\d+$/, 'Limit must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 20)),
  }).strict(),
});

export type CreateAttachmentInput = z.infer<typeof createAttachmentSchema>['body'];
export type GetAttachmentInput = z.infer<typeof getAttachmentSchema>['params'];
export type DeleteAttachmentInput = z.infer<typeof deleteAttachmentSchema>['params'];
export type ListAttachmentsInput = z.infer<typeof listAttachmentsSchema>['query'];
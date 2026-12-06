import { z } from 'zod';

export const createReportSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required').max(200, 'Name too long'),
    type: z.string().min(1, 'Type is required').max(50, 'Type too long'),
    projectId: z.string().cuid('Invalid project ID'),
    filters: z.record(z.unknown()).optional(),
    data: z.record(z.unknown()),
    generatedBy: z.string().cuid('Invalid user ID'),
  }).strict(),
});

export const getReportSchema = z.object({
  params: z.object({
    reportId: z.string().cuid('Invalid report ID'),
  }).strict(),
});

export const listReportsSchema = z.object({
  query: z.object({
    projectId: z.string().cuid('Invalid project ID').optional(),
    generatedBy: z.string().cuid('Invalid user ID').optional(),
    type: z.string().max(50).optional(),
    page: z.string().regex(/^\d+$/, 'Page must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().regex(/^\d+$/, 'Limit must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 20)),
  }).strict(),
});

export const deleteReportSchema = z.object({
  params: z.object({
    reportId: z.string().cuid('Invalid report ID'),
  }).strict(),
});

export type CreateReportInput = z.infer<typeof createReportSchema>['body'];
export type GetReportInput = z.infer<typeof getReportSchema>['params'];
export type ListReportsInput = z.infer<typeof listReportsSchema>['query'];
export type DeleteReportInput = z.infer<typeof deleteReportSchema>['params'];
import { z } from 'zod';

export const createCommentSchema = z.object({
  body: z.object({
    content: z.string().min(1, 'Comment content is required').max(10000, 'Comment content too long'),
    taskId: z.string().cuid('Invalid task ID'),
    parentId: z.string().cuid('Invalid parent comment ID').optional(),
  }).strict(),
});

export const updateCommentSchema = z.object({
  params: z.object({
    commentId: z.string().cuid('Invalid comment ID'),
  }).strict(),
  body: z.object({
    content: z.string().min(1, 'Comment content is required').max(10000, 'Comment content too long').optional(),
  }).strict(),
});

export const getCommentSchema = z.object({
  params: z.object({
    commentId: z.string().cuid('Invalid comment ID'),
  }).strict(),
});

export const deleteCommentSchema = z.object({
  params: z.object({
    commentId: z.string().cuid('Invalid comment ID'),
  }).strict(),
});

export const listCommentsSchema = z.object({
  query: z.object({
    taskId: z.string().cuid('Invalid task ID').optional(),
    page: z.string().regex(/^\d+$/, 'Page must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().regex(/^\d+$/, 'Limit must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 20)),
    includeReplies: z.string().optional().transform((val) => val === 'true'),
  }).strict(),
});

export const createReplySchema = z.object({
  params: z.object({
    commentId: z.string().cuid('Invalid comment ID'),
  }).strict(),
  body: z.object({
    content: z.string().min(1, 'Reply content is required').max(10000, 'Reply content too long'),
    taskId: z.string().cuid('Invalid task ID'),
  }).strict(),
});

export const listRepliesSchema = z.object({
  params: z.object({
    commentId: z.string().cuid('Invalid comment ID'),
  }).strict(),
  query: z.object({
    page: z.string().regex(/^\d+$/, 'Page must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().regex(/^\d+$/, 'Limit must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 20)),
  }).strict(),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>['body'];
export type UpdateCommentInput = z.infer<typeof updateCommentSchema>['body'];
export type GetCommentInput = z.infer<typeof getCommentSchema>['params'];
export type DeleteCommentInput = z.infer<typeof deleteCommentSchema>['params'];
export type ListCommentsInput = z.infer<typeof listCommentsSchema>['query'];
export type CreateReplyInput = z.infer<typeof createReplySchema>['body'];
export type ListRepliesInput = z.infer<typeof listRepliesSchema>['query'];
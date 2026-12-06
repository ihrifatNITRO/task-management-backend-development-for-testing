import { z } from 'zod';

export const createWorkspaceSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Workspace name is required').max(100, 'Workspace name too long'),
    slug: z.string().min(1, 'Slug is required').max(50, 'Slug too long').regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens'),
    description: z.string().max(500, 'Description too long').optional().nullable(),
  }).strict(),
});

export const updateWorkspaceSchema = z.object({
  params: z.object({
    workspaceId: z.string().cuid('Invalid workspace ID'),
  }).strict(),
  body: z.object({
    name: z.string().min(1, 'Workspace name is required').max(100, 'Workspace name too long').optional(),
    slug: z.string().min(1, 'Slug is required').max(50, 'Slug too long').regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens').optional(),
    description: z.string().max(500, 'Description too long').optional().nullable(),
  }).strict(),
});

export const getWorkspaceSchema = z.object({
  params: z.object({
    workspaceId: z.string().cuid('Invalid workspace ID'),
  }).strict(),
});

export const deleteWorkspaceSchema = z.object({
  params: z.object({
    workspaceId: z.string().cuid('Invalid workspace ID'),
  }).strict(),
});

export const listWorkspacesSchema = z.object({
  query: z.object({
    page: z.string().regex(/^\d+$/, 'Page must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().regex(/^\d+$/, 'Limit must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 10)),
  }).strict(),
});

export const addMemberSchema = z.object({
  params: z.object({
    workspaceId: z.string().cuid('Invalid workspace ID'),
  }).strict(),
  body: z.object({
    userId: z.string().cuid('Invalid user ID'),
    role: z.enum(['owner', 'admin', 'member', 'viewer']).default('member'),
  }).strict(),
});

export const updateMemberSchema = z.object({
  params: z.object({
    workspaceId: z.string().cuid('Invalid workspace ID'),
    userId: z.string().cuid('Invalid user ID'),
  }).strict(),
  body: z.object({
    role: z.enum(['owner', 'admin', 'member', 'viewer']),
  }).strict(),
});

export const removeMemberSchema = z.object({
  params: z.object({
    workspaceId: z.string().cuid('Invalid workspace ID'),
    userId: z.string().cuid('Invalid user ID'),
  }).strict(),
});

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>['body'];
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>['body'];
export type GetWorkspaceInput = z.infer<typeof getWorkspaceSchema>['params'];
export type DeleteWorkspaceInput = z.infer<typeof deleteWorkspaceSchema>['params'];
export type ListWorkspacesInput = z.infer<typeof listWorkspacesSchema>['query'];
export type AddMemberInput = z.infer<typeof addMemberSchema>['body'];
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>['body'];
export type RemoveMemberInput = z.infer<typeof removeMemberSchema>['params'];

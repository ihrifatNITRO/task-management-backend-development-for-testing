import { z } from 'zod';

export const createProjectSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Project name is required').max(100, 'Project name too long'),
    key: z.string().min(1, 'Project key is required').max(20, 'Project key too long').regex(/^[A-Z0-9]+$/, 'Project key must contain only uppercase letters and numbers'),
    description: z.string().max(500, 'Description too long').optional().nullable(),
    workspaceId: z.string().cuid('Invalid workspace ID'),
  }).strict(),
});

export const updateProjectSchema = z.object({
  params: z.object({
    projectId: z.string().cuid('Invalid project ID'),
  }).strict(),
  body: z.object({
    name: z.string().min(1, 'Project name is required').max(100, 'Project name too long').optional(),
    key: z.string().min(1, 'Project key is required').max(20, 'Project key too long').regex(/^[A-Z0-9]+$/, 'Project key must contain only uppercase letters and numbers').optional(),
    description: z.string().max(500, 'Description too long').optional().nullable(),
    workspaceId: z.string().cuid('Invalid workspace ID').optional(),
  }).strict(),
});

export const getProjectSchema = z.object({
  params: z.object({
    projectId: z.string().cuid('Invalid project ID'),
  }).strict(),
});

export const deleteProjectSchema = z.object({
  params: z.object({
    projectId: z.string().cuid('Invalid project ID'),
  }).strict(),
});

export const listProjectsSchema = z.object({
  query: z.object({
    workspaceId: z.string().cuid('Invalid workspace ID').optional(),
    page: z.string().regex(/^\d+$/, 'Page must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().regex(/^\d+$/, 'Limit must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 10)),
  }).strict(),
});

export const addMemberSchema = z.object({
  params: z.object({
    projectId: z.string().cuid('Invalid project ID'),
  }).strict(),
  body: z.object({
    userId: z.string().cuid('Invalid user ID'),
    role: z.enum(['owner', 'admin', 'member', 'viewer']).default('member'),
  }).strict(),
});

export const updateMemberSchema = z.object({
  params: z.object({
    projectId: z.string().cuid('Invalid project ID'),
    userId: z.string().cuid('Invalid user ID'),
  }).strict(),
  body: z.object({
    role: z.enum(['owner', 'admin', 'member', 'viewer']),
  }).strict(),
});

export const removeMemberSchema = z.object({
  params: z.object({
    projectId: z.string().cuid('Invalid project ID'),
    userId: z.string().cuid('Invalid user ID'),
  }).strict(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>['body'];
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>['body'];
export type GetProjectInput = z.infer<typeof getProjectSchema>['params'];
export type DeleteProjectInput = z.infer<typeof deleteProjectSchema>['params'];
export type ListProjectsInput = z.infer<typeof listProjectsSchema>['query'];
export type AddMemberInput = z.infer<typeof addMemberSchema>['body'];
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>['body'];
export type RemoveMemberInput = z.infer<typeof removeMemberSchema>['params'];

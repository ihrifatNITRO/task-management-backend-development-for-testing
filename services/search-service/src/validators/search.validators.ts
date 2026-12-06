import { z } from 'zod';

export const searchSchema = z.object({
  query: z.object({
    q: z.string().min(1, 'Search query is required').max(500, 'Query too long'),
    entityType: z.string().max(50).optional(),
    projectId: z.string().cuid('Invalid project ID').optional(),
    page: z.string().regex(/^\d+$/, 'Page must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().regex(/^\d+$/, 'Limit must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 10)),
  }).strict(),
});

export const indexEntitySchema = z.object({
  body: z.object({
    entityType: z.string().min(1, 'Entity type is required').max(50, 'Entity type too long'),
    entityId: z.string().cuid('Invalid entity ID'),
    title: z.string().min(1, 'Title is required').max(500, 'Title too long'),
    content: z.string().min(1, 'Content is required').max(10000, 'Content too long'),
    projectId: z.string().cuid('Invalid project ID'),
    metadata: z.record(z.unknown()).optional(),
  }).strict(),
});

export const updateIndexSchema = z.object({
  params: z.object({
    indexId: z.string().cuid('Invalid index ID'),
  }).strict(),
  body: z.object({
    title: z.string().min(1).max(500).optional(),
    content: z.string().min(1).max(10000).optional(),
    metadata: z.record(z.unknown()).optional(),
  }).strict(),
});

export const deleteIndexSchema = z.object({
  params: z.object({
    indexId: z.string().cuid('Invalid index ID'),
  }).strict(),
});

export const createSavedSearchSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required').max(100, 'Name too long'),
    query: z.string().min(1, 'Query is required').max(500, 'Query too long'),
    filters: z.record(z.unknown()).optional(),
    projectId: z.string().cuid('Invalid project ID').optional(),
    isShared: z.boolean().optional(),
  }).strict(),
});

export const getSavedSearchSchema = z.object({
  params: z.object({
    savedSearchId: z.string().cuid('Invalid saved search ID'),
  }).strict(),
});

export const updateSavedSearchSchema = z.object({
  params: z.object({
    savedSearchId: z.string().cuid('Invalid saved search ID'),
  }).strict(),
  body: z.object({
    name: z.string().min(1).max(100).optional(),
    query: z.string().min(1).max(500).optional(),
    filters: z.record(z.unknown()).optional(),
    isShared: z.boolean().optional(),
  }).strict(),
});

export const deleteSavedSearchSchema = z.object({
  params: z.object({
    savedSearchId: z.string().cuid('Invalid saved search ID'),
  }).strict(),
});

export const listSavedSearchesSchema = z.object({
  query: z.object({
    userId: z.string().cuid('Invalid user ID').optional(),
    projectId: z.string().cuid('Invalid project ID').optional(),
    page: z.string().regex(/^\d+$/, 'Page must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().regex(/^\d+$/, 'Limit must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 10)),
  }).strict(),
});

export type SearchInput = z.infer<typeof searchSchema>['query'];
export type IndexEntityInput = z.infer<typeof indexEntitySchema>['body'];
export type UpdateIndexInput = z.infer<typeof updateIndexSchema>['body'];
export type DeleteIndexInput = z.infer<typeof deleteIndexSchema>['params'];
export type CreateSavedSearchInput = z.infer<typeof createSavedSearchSchema>['body'];
export type GetSavedSearchInput = z.infer<typeof getSavedSearchSchema>['params'];
export type UpdateSavedSearchInput = z.infer<typeof updateSavedSearchSchema>['body'];
export type DeleteSavedSearchInput = z.infer<typeof deleteSavedSearchSchema>['params'];
export type ListSavedSearchesInput = z.infer<typeof listSavedSearchesSchema>['query'];
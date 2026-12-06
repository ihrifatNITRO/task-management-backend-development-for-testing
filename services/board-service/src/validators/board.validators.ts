import { z } from 'zod';

export const createBoardSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Board name is required').max(100, 'Board name too long'),
    description: z.string().max(500, 'Description too long').optional().nullable(),
    projectId: z.string().cuid('Invalid project ID'),
  }),
});

export const updateBoardSchema = z.object({
  params: z.object({
    boardId: z.string().cuid('Invalid board ID'),
  }),
  body: z.object({
    name: z.string().min(1, 'Board name is required').max(100, 'Board name too long').optional(),
    description: z.string().max(500, 'Description too long').optional().nullable(),
    projectId: z.string().cuid('Invalid project ID').optional(),
  }),
});

export const getBoardSchema = z.object({
  params: z.object({
    boardId: z.string().cuid('Invalid board ID'),
  }),
});

export const deleteBoardSchema = z.object({
  params: z.object({
    boardId: z.string().cuid('Invalid board ID'),
  }),
});

export const listBoardsSchema = z.object({
  query: z.object({
    projectId: z.string().cuid('Invalid project ID').optional(),
    page: z.string().regex(/^\d+$/, 'Page must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().regex(/^\d+$/, 'Limit must be a number').optional().transform((val) => (val ? parseInt(val, 10) : 10)),
  }),
});

export const createColumnSchema = z.object({
  params: z.object({
    boardId: z.string().cuid('Invalid board ID'),
  }),
  body: z.object({
    name: z.string().min(1, 'Column name is required').max(100, 'Column name too long'),
    position: z.string().regex(/^\d+$/, 'Position must be a number').optional().transform((val) => (val ? parseInt(val, 10) : undefined)),
    wipLimit: z.string().regex(/^\d+$/, 'WIP limit must be a number').optional().transform((val) => (val ? parseInt(val, 10) : undefined)),
  }),
});

export const updateColumnSchema = z.object({
  params: z.object({
    boardId: z.string().cuid('Invalid board ID'),
    columnId: z.string().cuid('Invalid column ID'),
  }),
  body: z.object({
    name: z.string().min(1, 'Column name is required').max(100, 'Column name too long').optional(),
    position: z.string().regex(/^\d+$/, 'Position must be a number').optional().transform((val) => (val ? parseInt(val, 10) : undefined)),
    wipLimit: z.string().regex(/^\d+$/, 'WIP limit must be a number').optional().transform((val) => (val ? parseInt(val, 10) : undefined)),
  }),
});

export const getColumnSchema = z.object({
  params: z.object({
    boardId: z.string().cuid('Invalid board ID'),
    columnId: z.string().cuid('Invalid column ID'),
  }),
});

export const deleteColumnSchema = z.object({
  params: z.object({
    boardId: z.string().cuid('Invalid board ID'),
    columnId: z.string().cuid('Invalid column ID'),
  }),
});

export const reorderColumnsSchema = z.object({
  params: z.object({
    boardId: z.string().cuid('Invalid board ID'),
  }),
  body: z.object({
    columnIds: z.array(z.string().cuid('Invalid column ID')).min(1, 'At least one column ID is required'),
  }),
});

export type CreateBoardInput = z.infer<typeof createBoardSchema>['body'];
export type UpdateBoardInput = z.infer<typeof updateBoardSchema>['body'];
export type GetBoardInput = z.infer<typeof getBoardSchema>['params'];
export type DeleteBoardInput = z.infer<typeof deleteBoardSchema>['params'];
export type ListBoardsInput = z.infer<typeof listBoardsSchema>['query'];
export type CreateColumnInput = z.infer<typeof createColumnSchema>['body'];
export type UpdateColumnInput = z.infer<typeof updateColumnSchema>['body'];
export type GetColumnInput = z.infer<typeof getColumnSchema>['params'];
export type DeleteColumnInput = z.infer<typeof deleteColumnSchema>['params'];
export type ReorderColumnsInput = z.infer<typeof reorderColumnsSchema>['body'];

export interface EventEnvelope<T = unknown> {
  type: string;
  payload: T;
  timestamp: string;
  correlationId?: string;
  causationId?: string;
}

export interface TaskCreatedEvent {
  type: 'task.created';
  payload: {
    taskId: string;
    key: string;
    title: string;
    description: string | null;
    status: string;
    priority: string;
    position: number;
    projectId: string;
    boardId: string | null;
    columnId: string | null;
    assigneeId: string | null;
    reporterId: string;
    parentId: string | null;
    dueDate: string | null;
    startDate: string | null;
    createdAt: string;
    updatedAt: string;
  };
}

export interface TaskUpdatedEvent {
  type: 'task.updated';
  payload: {
    taskId: string;
    key: string;
    title: string;
    description: string | null;
    status: string;
    priority: string;
    position: number;
    projectId: string;
    boardId: string | null;
    columnId: string | null;
    assigneeId: string | null;
    reporterId: string;
    parentId: string | null;
    dueDate: string | null;
    startDate: string | null;
    completedAt: string | null;
    changedFields: string[];
    createdAt: string;
    updatedAt: string;
  };
}

export interface TaskMovedEvent {
  type: 'task.moved';
  payload: {
    taskId: string;
    key: string;
    fromColumnId: string | null;
    toColumnId: string;
    fromPosition: number;
    toPosition: number;
    boardId: string;
    projectId: string;
    movedAt: string;
  };
}

export interface TaskDeletedEvent {
  type: 'task.deleted';
  payload: {
    taskId: string;
    projectId: string;
    deletedAt: string;
  };
}

export interface CommentCreatedEvent {
  type: 'comment.created';
  payload: {
    commentId: string;
    content: string;
    taskId: string;
    authorId: string;
    parentId: string | null;
    createdAt: string;
  };
}

export interface CommentUpdatedEvent {
  type: 'comment.updated';
  payload: {
    commentId: string;
    content: string;
    taskId: string;
    authorId: string;
    updatedAt: string;
  };
}

export interface CommentDeletedEvent {
  type: 'comment.deleted';
  payload: {
    commentId: string;
    taskId: string;
    deletedAt: string;
  };
}

export interface AttachmentUploadedEvent {
  type: 'attachment.uploaded';
  payload: {
    attachmentId: string;
    filename: string;
    originalName: string;
    mimeType: string;
    size: number;
    taskId: string;
    uploadedBy: string;
    createdAt: string;
  };
}

export interface WorkspaceMemberAddedEvent {
  type: 'workspace.member.added';
  payload: {
    workspaceId: string;
    userId: string;
    role: string;
    addedBy: string;
    addedAt: string;
  };
}

export interface WorkspaceMemberRemovedEvent {
  type: 'workspace.member.removed';
  payload: {
    workspaceId: string;
    userId: string;
    removedBy: string;
    removedAt: string;
  };
}

export interface WorkspaceMemberRoleChangedEvent {
  type: 'workspace.member.role_changed';
  payload: {
    workspaceId: string;
    userId: string;
    oldRole: string;
    newRole: string;
    changedBy: string;
    changedAt: string;
  };
}

export interface UserRegisteredEvent {
  type: 'user.registered';
  payload: {
    userId: string;
    email: string;
    name: string | null;
    registeredAt: string;
  };
}

export type AppEvent =
  | TaskCreatedEvent
  | TaskUpdatedEvent
  | TaskMovedEvent
  | TaskDeletedEvent
  | CommentCreatedEvent
  | CommentUpdatedEvent
  | CommentDeletedEvent
  | AttachmentUploadedEvent
  | WorkspaceMemberAddedEvent
  | WorkspaceMemberRemovedEvent
  | WorkspaceMemberRoleChangedEvent
  | UserRegisteredEvent;

export const EVENT_CHANNELS = {
  TASK_CREATED: 'task.created',
  TASK_UPDATED: 'task.updated',
  TASK_MOVED: 'task.moved',
  TASK_DELETED: 'task.deleted',
  COMMENT_CREATED: 'comment.created',
  COMMENT_UPDATED: 'comment.updated',
  COMMENT_DELETED: 'comment.deleted',
  ATTACHMENT_UPLOADED: 'attachment.uploaded',
  WORKSPACE_MEMBER_ADDED: 'workspace.member.added',
  WORKSPACE_MEMBER_REMOVED: 'workspace.member.removed',
  WORKSPACE_MEMBER_ROLE_CHANGED: 'workspace.member.role_changed',
  USER_REGISTERED: 'user.registered',
} as const;
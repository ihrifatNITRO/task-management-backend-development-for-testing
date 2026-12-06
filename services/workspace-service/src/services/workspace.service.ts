import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { NotFoundError, ConflictError, AuthorizationError } from '../lib/errors';
import { createEventPublisher } from '../lib/redis-pubsub';
import {
  WorkspaceMemberAddedEvent,
  WorkspaceMemberRemovedEvent,
  WorkspaceMemberRoleChangedEvent,
  EVENT_CHANNELS,
} from '../types/events';
import {
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
  GetWorkspaceInput,
  DeleteWorkspaceInput,
  ListWorkspacesInput,
  AddMemberInput,
  UpdateMemberInput,
  RemoveMemberInput,
} from '../validators/workspace.validators';

export interface WorkspaceMemberWithUser {
  id: string;
  workspaceId: string;
  userId: string;
  role: string;
  joinedAt: Date;
}

export interface WorkspaceWithMembers {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
  members: WorkspaceMemberWithUser[];
}

export interface PaginatedWorkspaces {
  workspaces: WorkspaceWithMembers[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function createWorkspace(userId: string, input: CreateWorkspaceInput): Promise<WorkspaceWithMembers> {
  const existingSlug = await prisma.workspace.findUnique({ where: { slug: input.slug } });
  if (existingSlug) {
    throw new ConflictError('Workspace slug already exists');
  }

  const workspace = await prisma.$transaction(async (tx) => {
    const created = await tx.workspace.create({
      data: {
        name: input.name,
        slug: input.slug,
        description: input.description ?? null,
        ownerId: userId,
      },
    });
    await tx.workspaceMember.create({
      data: {
        workspaceId: created.id,
        userId,
        role: 'owner',
      },
    });
    return created;
  });

  logger.info({ workspaceId: workspace.id, ownerId: userId }, 'Workspace created');
  return getWorkspaceById({ workspaceId: workspace.id });
}

export async function getWorkspaceById(input: GetWorkspaceInput): Promise<WorkspaceWithMembers> {
  const workspace = await prisma.workspace.findUnique({
    where: { id: input.workspaceId },
    include: {
      members: {
        orderBy: { joinedAt: 'asc' },
      },
    },
  });
  if (!workspace) {
    throw new NotFoundError('Workspace');
  }
  return {
    id: workspace.id,
    name: workspace.name,
    slug: workspace.slug,
    description: workspace.description,
    ownerId: workspace.ownerId,
    createdAt: workspace.createdAt,
    updatedAt: workspace.updatedAt,
    members: workspace.members.map((m) => ({
      id: m.id,
      workspaceId: m.workspaceId,
      userId: m.userId,
      role: m.role,
      joinedAt: m.joinedAt,
    })),
  };
}

export async function listWorkspaces(userId: string, input: ListWorkspacesInput): Promise<PaginatedWorkspaces> {
  const page = input.page ?? 1;
  const limit = input.limit ?? 10;
  const skip = (page - 1) * limit;

  const [workspaces, total] = await prisma.$transaction([
    prisma.workspace.findMany({
      where: {
        members: { some: { userId } },
      },
      include: {
        members: {
          orderBy: { joinedAt: 'asc' },
        },
      },
      skip,
      take: limit,
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.workspace.count({
      where: {
        members: { some: { userId } },
      },
    }),
  ]);

  return {
    workspaces: workspaces.map((w) => ({
      id: w.id,
      name: w.name,
      slug: w.slug,
      description: w.description,
      ownerId: w.ownerId,
      createdAt: w.createdAt,
      updatedAt: w.updatedAt,
      members: w.members.map((m) => ({
        id: m.id,
        workspaceId: m.workspaceId,
        userId: m.userId,
        role: m.role,
        joinedAt: m.joinedAt,
      })),
    })),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function updateWorkspace(userId: string, input: UpdateWorkspaceInput & { workspaceId: string }): Promise<WorkspaceWithMembers> {
  const workspace = await prisma.workspace.findUnique({
    where: { id: input.workspaceId },
  });
  if (!workspace) {
    throw new NotFoundError('Workspace');
  }

  if (workspace.ownerId !== userId) {
    const member = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: { workspaceId: input.workspaceId, userId },
      },
    });
    if (!member || (member.role !== 'owner' && member.role !== 'admin')) {
      throw new AuthorizationError('Insufficient permissions to update this workspace');
    }
  }

  const updateData: Record<string, unknown> = {};
  if (input.name !== undefined) updateData.name = input.name;
  if (input.slug !== undefined) {
    const existing = await prisma.workspace.findUnique({ where: { slug: input.slug } });
    if (existing && existing.id !== input.workspaceId) {
      throw new ConflictError('Workspace slug already exists');
    }
    updateData.slug = input.slug;
  }
  if (input.description !== undefined) updateData.description = input.description;

  const updated = await prisma.workspace.update({
    where: { id: input.workspaceId },
    data: updateData,
    include: {
      members: {
        orderBy: { joinedAt: 'asc' },
      },
    },
  });

  logger.info({ workspaceId: updated.id, userId }, 'Workspace updated');
  return {
    id: updated.id,
    name: updated.name,
    slug: updated.slug,
    description: updated.description,
    ownerId: updated.ownerId,
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
    members: updated.members.map((m) => ({
      id: m.id,
      workspaceId: m.workspaceId,
      userId: m.userId,
      role: m.role,
      joinedAt: m.joinedAt,
    })),
  };
}

export async function deleteWorkspace(userId: string, input: DeleteWorkspaceInput): Promise<void> {
  const workspace = await prisma.workspace.findUnique({
    where: { id: input.workspaceId },
  });
  if (!workspace) {
    throw new NotFoundError('Workspace');
  }

  if (workspace.ownerId !== userId) {
    throw new AuthorizationError('Only the workspace owner can delete it');
  }

  await prisma.workspace.delete({ where: { id: input.workspaceId } });
  logger.info({ workspaceId: input.workspaceId, userId }, 'Workspace deleted');
}

export async function addMember(userId: string, input: AddMemberInput & { workspaceId: string }): Promise<WorkspaceMemberWithUser> {
  const workspace = await prisma.workspace.findUnique({
    where: { id: input.workspaceId },
  });
  if (!workspace) {
    throw new NotFoundError('Workspace');
  }

  const caller = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId: input.workspaceId, userId },
    },
  });
  if (!caller || (caller.role !== 'owner' && caller.role !== 'admin')) {
    throw new AuthorizationError('Insufficient permissions to add members');
  }

  const existing = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId: input.workspaceId, userId: input.userId },
    },
  });
  if (existing) {
    throw new ConflictError('User is already a member of this workspace');
  }

  const member = await prisma.workspaceMember.create({
    data: {
      workspaceId: input.workspaceId,
      userId: input.userId,
      role: input.role,
    },
  });

  logger.info({ workspaceId: input.workspaceId, targetUserId: input.userId, addedBy: userId, role: input.role }, 'Member added');

  // Publish workspace.member.added event
  const publisher = createEventPublisher();
  const memberAddedEvent: WorkspaceMemberAddedEvent = {
    type: EVENT_CHANNELS.WORKSPACE_MEMBER_ADDED,
    payload: {
      workspaceId: input.workspaceId,
      userId: input.userId,
      role: input.role,
      addedBy: userId,
      addedAt: new Date().toISOString(),
    },
  };
  await publisher.publish(EVENT_CHANNELS.WORKSPACE_MEMBER_ADDED, memberAddedEvent).catch((err) => {
    logger.error({ workspaceId: input.workspaceId, userId: input.userId, err }, 'Failed to publish workspace.member.added event');
  });

  return {
    id: member.id,
    workspaceId: member.workspaceId,
    userId: member.userId,
    role: member.role,
    joinedAt: member.joinedAt,
  };
}

export async function listMembers(workspaceId: string): Promise<WorkspaceMemberWithUser[]> {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
  });
  if (!workspace) {
    throw new NotFoundError('Workspace');
  }

  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId },
    orderBy: { joinedAt: 'asc' },
  });
  return members.map((m) => ({
    id: m.id,
    workspaceId: m.workspaceId,
    userId: m.userId,
    role: m.role,
    joinedAt: m.joinedAt,
  }));
}

export async function updateMemberRole(callerUserId: string, input: UpdateMemberInput & { workspaceId: string; userId: string }): Promise<WorkspaceMemberWithUser> {
  const workspace = await prisma.workspace.findUnique({
    where: { id: input.workspaceId },
  });
  if (!workspace) {
    throw new NotFoundError('Workspace');
  }

  const caller = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId: input.workspaceId, userId: callerUserId },
    },
  });
  if (!caller || caller.role !== 'owner') {
    throw new AuthorizationError('Only the workspace owner can change member roles');
  }

  const target = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId: input.workspaceId, userId: input.userId },
    },
  });
  if (!target) {
    throw new NotFoundError('Member');
  }

  if (target.role === 'owner' && input.role !== 'owner') {
    throw new AuthorizationError('Cannot change the owner role');
  }

  const updated = await prisma.workspaceMember.update({
    where: {
      workspaceId_userId: { workspaceId: input.workspaceId, userId: input.userId },
    },
    data: { role: input.role },
  });

  logger.info({ workspaceId: input.workspaceId, targetUserId: input.userId, changedBy: callerUserId, newRole: input.role }, 'Member role updated');

  // Publish workspace.member.role_changed event
  const publisher = createEventPublisher();
  const roleChangedEvent: WorkspaceMemberRoleChangedEvent = {
    type: EVENT_CHANNELS.WORKSPACE_MEMBER_ROLE_CHANGED,
    payload: {
      workspaceId: input.workspaceId,
      userId: input.userId,
      oldRole: target.role,
      newRole: input.role,
      changedBy: callerUserId,
      changedAt: new Date().toISOString(),
    },
  };
  await publisher.publish(EVENT_CHANNELS.WORKSPACE_MEMBER_ROLE_CHANGED, roleChangedEvent).catch((err) => {
    logger.error({ workspaceId: input.workspaceId, userId: input.userId, err }, 'Failed to publish workspace.member.role_changed event');
  });

  return {
    id: updated.id,
    workspaceId: updated.workspaceId,
    userId: updated.userId,
    role: updated.role,
    joinedAt: updated.joinedAt,
  };
}

export async function removeMember(callerUserId: string, input: RemoveMemberInput & { workspaceId: string }): Promise<void> {
  const workspace = await prisma.workspace.findUnique({
    where: { id: input.workspaceId },
  });
  if (!workspace) {
    throw new NotFoundError('Workspace');
  }

  const caller = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId: input.workspaceId, userId: callerUserId },
    },
  });
  if (!caller || (caller.role !== 'owner' && caller.role !== 'admin')) {
    throw new AuthorizationError('Insufficient permissions to remove members');
  }

  const target = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId: input.workspaceId, userId: input.userId },
    },
  });
  if (!target) {
    throw new NotFoundError('Member');
  }

  if (target.role === 'owner') {
    throw new AuthorizationError('Cannot remove the workspace owner');
  }

  if (callerUserId === input.userId && caller.role === 'admin') {
    throw new AuthorizationError('Admins cannot remove themselves');
  }

  await prisma.workspaceMember.delete({
    where: {
      workspaceId_userId: { workspaceId: input.workspaceId, userId: input.userId },
    },
  });

  logger.info({ workspaceId: input.workspaceId, targetUserId: input.userId, removedBy: callerUserId }, 'Member removed');

  // Publish workspace.member.removed event
  const publisher = createEventPublisher();
  const memberRemovedEvent: WorkspaceMemberRemovedEvent = {
    type: EVENT_CHANNELS.WORKSPACE_MEMBER_REMOVED,
    payload: {
      workspaceId: input.workspaceId,
      userId: input.userId,
      removedBy: callerUserId,
      removedAt: new Date().toISOString(),
    },
  };
  await publisher.publish(EVENT_CHANNELS.WORKSPACE_MEMBER_REMOVED, memberRemovedEvent).catch((err) => {
    logger.error({ workspaceId: input.workspaceId, userId: input.userId, err }, 'Failed to publish workspace.member.removed event');
  });
}

import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { NotFoundError, ConflictError, AuthorizationError } from '../lib/errors';
import {
  CreateProjectInput,
  UpdateProjectInput,
  GetProjectInput,
  DeleteProjectInput,
  ListProjectsInput,
  AddMemberInput,
  UpdateMemberInput,
  RemoveMemberInput,
} from '../validators/project.validators';

export interface ProjectMemberWithUser {
  id: string;
  projectId: string;
  userId: string;
  role: string;
  joinedAt: Date;
}

export interface ProjectWithMembers {
  id: string;
  name: string;
  key: string;
  description: string | null;
  workspaceId: string;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
  members: ProjectMemberWithUser[];
}

export interface PaginatedProjects {
  projects: ProjectWithMembers[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function createProject(userId: string, input: CreateProjectInput): Promise<ProjectWithMembers> {
  const existingKey = await prisma.project.findUnique({ where: { key: input.key } });
  if (existingKey) {
    throw new ConflictError('Project key already exists');
  }

  const project = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        name: input.name,
        key: input.key,
        description: input.description ?? null,
        workspaceId: input.workspaceId,
        ownerId: userId,
      },
    });
    await tx.projectMember.create({
      data: {
        projectId: created.id,
        userId,
        role: 'owner',
      },
    });
    return created;
  });

  logger.info({ projectId: project.id, ownerId: userId }, 'Project created');
  return getProjectById({ projectId: project.id });
}

export async function getProjectById(input: GetProjectInput): Promise<ProjectWithMembers> {
  const project = await prisma.project.findUnique({
    where: { id: input.projectId },
    include: {
      members: {
        orderBy: { joinedAt: 'asc' },
      },
    },
  });
  if (!project) {
    throw new NotFoundError('Project');
  }
  return {
    id: project.id,
    name: project.name,
    key: project.key,
    description: project.description,
    workspaceId: project.workspaceId,
    ownerId: project.ownerId,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    members: project.members.map((m) => ({
      id: m.id,
      projectId: m.projectId,
      userId: m.userId,
      role: m.role,
      joinedAt: m.joinedAt,
    })),
  };
}

export async function listProjects(userId: string, input: ListProjectsInput): Promise<PaginatedProjects> {
  const page = input.page ?? 1;
  const limit = input.limit ?? 10;
  const skip = (page - 1) * limit;

  const whereClause: Record<string, unknown> = {
    members: { some: { userId } },
  };
  if (input.workspaceId !== undefined) {
    whereClause.workspaceId = input.workspaceId;
  }

  const [projects, total] = await prisma.$transaction([
    prisma.project.findMany({
      where: whereClause,
      include: {
        members: {
          orderBy: { joinedAt: 'asc' },
        },
      },
      skip,
      take: limit,
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.project.count({ where: whereClause }),
  ]);

  return {
    projects: projects.map((p) => ({
      id: p.id,
      name: p.name,
      key: p.key,
      description: p.description,
      workspaceId: p.workspaceId,
      ownerId: p.ownerId,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      members: p.members.map((m) => ({
        id: m.id,
        projectId: m.projectId,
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

export async function updateProject(userId: string, input: UpdateProjectInput & { projectId: string }): Promise<ProjectWithMembers> {
  const project = await prisma.project.findUnique({
    where: { id: input.projectId },
  });
  if (!project) {
    throw new NotFoundError('Project');
  }

  if (project.ownerId !== userId) {
    const member = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: { projectId: input.projectId, userId },
      },
    });
    if (!member || (member.role !== 'owner' && member.role !== 'admin')) {
      throw new AuthorizationError('Insufficient permissions to update this project');
    }
  }

  const updateData: Record<string, unknown> = {};
  if (input.name !== undefined) updateData.name = input.name;
  if (input.key !== undefined) {
    const existing = await prisma.project.findUnique({ where: { key: input.key } });
    if (existing && existing.id !== input.projectId) {
      throw new ConflictError('Project key already exists');
    }
    updateData.key = input.key;
  }
  if (input.description !== undefined) updateData.description = input.description;
  if (input.workspaceId !== undefined) updateData.workspaceId = input.workspaceId;

  const updated = await prisma.project.update({
    where: { id: input.projectId },
    data: updateData,
    include: {
      members: {
        orderBy: { joinedAt: 'asc' },
      },
    },
  });

  logger.info({ projectId: updated.id, userId }, 'Project updated');
  return {
    id: updated.id,
    name: updated.name,
    key: updated.key,
    description: updated.description,
    workspaceId: updated.workspaceId,
    ownerId: updated.ownerId,
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
    members: updated.members.map((m) => ({
      id: m.id,
      projectId: m.projectId,
      userId: m.userId,
      role: m.role,
      joinedAt: m.joinedAt,
    })),
  };
}

export async function deleteProject(userId: string, input: DeleteProjectInput): Promise<void> {
  const project = await prisma.project.findUnique({
    where: { id: input.projectId },
  });
  if (!project) {
    throw new NotFoundError('Project');
  }

  if (project.ownerId !== userId) {
    throw new AuthorizationError('Only the project owner can delete it');
  }

  await prisma.project.delete({ where: { id: input.projectId } });
  logger.info({ projectId: input.projectId, userId }, 'Project deleted');
}

export async function addMember(userId: string, input: AddMemberInput & { projectId: string }): Promise<ProjectMemberWithUser> {
  const project = await prisma.project.findUnique({
    where: { id: input.projectId },
  });
  if (!project) {
    throw new NotFoundError('Project');
  }

  const caller = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: { projectId: input.projectId, userId },
    },
  });
  if (!caller || (caller.role !== 'owner' && caller.role !== 'admin')) {
    throw new AuthorizationError('Insufficient permissions to add members');
  }

  const existing = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: { projectId: input.projectId, userId: input.userId },
    },
  });
  if (existing) {
    throw new ConflictError('User is already a member of this project');
  }

  const member = await prisma.projectMember.create({
    data: {
      projectId: input.projectId,
      userId: input.userId,
      role: input.role,
    },
  });

  logger.info({ projectId: input.projectId, targetUserId: input.userId, addedBy: userId, role: input.role }, 'Member added');
  return {
    id: member.id,
    projectId: member.projectId,
    userId: member.userId,
    role: member.role,
    joinedAt: member.joinedAt,
  };
}

export async function listMembers(projectId: string): Promise<ProjectMemberWithUser[]> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
  });
  if (!project) {
    throw new NotFoundError('Project');
  }

  const members = await prisma.projectMember.findMany({
    where: { projectId },
    orderBy: { joinedAt: 'asc' },
  });
  return members.map((m) => ({
    id: m.id,
    projectId: m.projectId,
    userId: m.userId,
    role: m.role,
    joinedAt: m.joinedAt,
  }));
}

export async function updateMemberRole(callerUserId: string, input: UpdateMemberInput & { projectId: string; userId: string }): Promise<ProjectMemberWithUser> {
  const project = await prisma.project.findUnique({
    where: { id: input.projectId },
  });
  if (!project) {
    throw new NotFoundError('Project');
  }

  const caller = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: { projectId: input.projectId, userId: callerUserId },
    },
  });
  if (!caller || caller.role !== 'owner') {
    throw new AuthorizationError('Only the project owner can change member roles');
  }

  const target = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: { projectId: input.projectId, userId: input.userId },
    },
  });
  if (!target) {
    throw new NotFoundError('Member');
  }

  if (target.role === 'owner' && input.role !== 'owner') {
    throw new AuthorizationError('Cannot change the owner role');
  }

  const updated = await prisma.projectMember.update({
    where: {
      projectId_userId: { projectId: input.projectId, userId: input.userId },
    },
    data: { role: input.role },
  });

  logger.info({ projectId: input.projectId, targetUserId: input.userId, changedBy: callerUserId, newRole: input.role }, 'Member role updated');
  return {
    id: updated.id,
    projectId: updated.projectId,
    userId: updated.userId,
    role: updated.role,
    joinedAt: updated.joinedAt,
  };
}

export async function removeMember(callerUserId: string, input: RemoveMemberInput & { projectId: string }): Promise<void> {
  const project = await prisma.project.findUnique({
    where: { id: input.projectId },
  });
  if (!project) {
    throw new NotFoundError('Project');
  }

  const caller = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: { projectId: input.projectId, userId: callerUserId },
    },
  });
  if (!caller || (caller.role !== 'owner' && caller.role !== 'admin')) {
    throw new AuthorizationError('Insufficient permissions to remove members');
  }

  const target = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: { projectId: input.projectId, userId: input.userId },
    },
  });
  if (!target) {
    throw new NotFoundError('Member');
  }

  if (target.role === 'owner') {
    throw new AuthorizationError('Cannot remove the project owner');
  }

  if (callerUserId === input.userId && caller.role === 'admin') {
    throw new AuthorizationError('Admins cannot remove themselves');
  }

  await prisma.projectMember.delete({
    where: {
      projectId_userId: { projectId: input.projectId, userId: input.userId },
    },
  });

  logger.info({ projectId: input.projectId, targetUserId: input.userId, removedBy: callerUserId }, 'Member removed');
}

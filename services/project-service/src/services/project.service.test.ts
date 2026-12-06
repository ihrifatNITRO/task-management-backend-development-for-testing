import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  createProject,
  getProjectById,
  listProjects,
  updateProject,
  deleteProject,
  addMember,
  listMembers,
  updateMemberRole,
  removeMember,
} from '../services/project.service';
import { NotFoundError, ConflictError, AuthorizationError } from '../lib/errors';

const mockPrisma = vi.hoisted(() => ({
  project: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    count: vi.fn(),
  },
  projectMember: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock('../lib/prisma', () => ({
  prisma: mockPrisma,
}));

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('createProject', () => {
  it('should create a project with owner member', async () => {
    const userId = 'user-1';
    const input = { name: 'Test Project', key: 'TEST', description: 'A test project', workspaceId: 'ws-1' };

    mockPrisma.project.findUnique.mockResolvedValueOnce(null).mockResolvedValue({
      id: 'proj-1',
      name: 'Test Project',
      key: 'TEST',
      description: 'A test project',
      workspaceId: 'ws-1',
      ownerId: userId,
      createdAt: new Date(),
      updatedAt: new Date(),
      members: [{ id: 'pm-1', projectId: 'proj-1', userId, role: 'owner', joinedAt: new Date() }],
    });
    mockPrisma.$transaction.mockImplementation(async (callback: any) => {
      const tx = {
        project: { create: vi.fn().mockResolvedValue({ id: 'proj-1', name: 'Test Project', key: 'TEST', description: 'A test project', workspaceId: 'ws-1', ownerId: userId, createdAt: new Date(), updatedAt: new Date() }) },
        projectMember: { create: vi.fn().mockResolvedValue({ id: 'pm-1', projectId: 'proj-1', userId, role: 'owner', joinedAt: new Date() }) },
      };
      return callback(tx);
    });

    const result = await createProject(userId, input);

    expect(result.id).toBe('proj-1');
    expect(result.ownerId).toBe(userId);
    expect(result.members).toHaveLength(1);
    expect(result.members[0].role).toBe('owner');
  });

  it('should throw ConflictError if key already exists', async () => {
    mockPrisma.project.findUnique.mockResolvedValue({ id: 'proj-2', key: 'TEST' });

    await expect(createProject('user-1', { name: 'Test', key: 'TEST', workspaceId: 'ws-1' })).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('getProjectById', () => {
  it('should return project with members', async () => {
    mockPrisma.project.findUnique.mockResolvedValue({
      id: 'proj-1',
      name: 'Test',
      key: 'TEST',
      description: null,
      workspaceId: 'ws-1',
      ownerId: 'user-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      members: [
        { id: 'pm-1', projectId: 'proj-1', userId: 'user-1', role: 'owner', joinedAt: new Date() },
      ],
    });

    const result = await getProjectById({ projectId: 'proj-1' });

    expect(result.id).toBe('proj-1');
    expect(result.members).toHaveLength(1);
  });

  it('should throw NotFoundError if project does not exist', async () => {
    mockPrisma.project.findUnique.mockResolvedValue(null);

    await expect(getProjectById({ projectId: 'proj-missing' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('listProjects', () => {
  it('should return paginated projects where user is a member', async () => {
    const userId = 'user-1';
    mockPrisma.$transaction.mockResolvedValue([
      [
        {
          id: 'proj-1',
          name: 'Test',
          key: 'TEST',
          description: null,
          workspaceId: 'ws-1',
          ownerId: userId,
          createdAt: new Date(),
          updatedAt: new Date(),
          members: [{ id: 'pm-1', projectId: 'proj-1', userId, role: 'owner', joinedAt: new Date() }],
        },
      ],
      1,
    ]);

    const result = await listProjects(userId, { page: 1, limit: 10 });

    expect(result.projects).toHaveLength(1);
    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(10);
    expect(result.totalPages).toBe(1);
  });
});

describe('updateProject', () => {
  it('should update project for owner', async () => {
    const userId = 'user-1';
    mockPrisma.project.findUnique.mockResolvedValue({
      id: 'proj-1',
      name: 'Test',
      key: 'TEST',
      description: null,
      workspaceId: 'ws-1',
      ownerId: userId,
      createdAt: new Date(),
      updatedAt: new Date(),
      members: [],
    });

    mockPrisma.project.update.mockResolvedValue({
      id: 'proj-1',
      name: 'Updated',
      key: 'TEST',
      description: null,
      workspaceId: 'ws-1',
      ownerId: userId,
      createdAt: new Date(),
      updatedAt: new Date(),
      members: [],
    });

    const result = await updateProject(userId, { projectId: 'proj-1', name: 'Updated' });

    expect(result.name).toBe('Updated');
  });

  it('should throw AuthorizationError for non-owner without admin role', async () => {
    mockPrisma.project.findUnique.mockResolvedValue({
      id: 'proj-1',
      name: 'Test',
      key: 'TEST',
      description: null,
      workspaceId: 'ws-1',
      ownerId: 'owner-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      members: [],
    });
    mockPrisma.projectMember.findUnique.mockResolvedValue({ role: 'member' });

    await expect(updateProject('user-1', { projectId: 'proj-1', name: 'Updated' })).rejects.toBeInstanceOf(AuthorizationError);
  });
});

describe('deleteProject', () => {
  it('should delete project for owner', async () => {
    mockPrisma.project.findUnique.mockResolvedValue({
      id: 'proj-1',
      name: 'Test',
      key: 'TEST',
      description: null,
      workspaceId: 'ws-1',
      ownerId: 'user-1',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockPrisma.project.delete.mockResolvedValue({ id: 'proj-1' });

    await deleteProject('user-1', { projectId: 'proj-1' });

    expect(mockPrisma.project.delete).toHaveBeenCalledWith({ where: { id: 'proj-1' } });
  });

  it('should throw AuthorizationError for non-owner', async () => {
    mockPrisma.project.findUnique.mockResolvedValue({
      id: 'proj-1',
      name: 'Test',
      key: 'TEST',
      description: null,
      workspaceId: 'ws-1',
      ownerId: 'owner-1',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(deleteProject('user-1', { projectId: 'proj-1' })).rejects.toBeInstanceOf(AuthorizationError);
  });

  it('should throw NotFoundError if project does not exist', async () => {
    mockPrisma.project.findUnique.mockResolvedValue(null);

    await expect(deleteProject('user-1', { projectId: 'proj-missing' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('addMember', () => {
  it('should add a member with admin permissions', async () => {
    mockPrisma.project.findUnique.mockResolvedValue({ id: 'proj-1', name: 'Test', key: 'TEST', description: null, workspaceId: 'ws-1', ownerId: 'owner-1', createdAt: new Date(), updatedAt: new Date() });
    mockPrisma.projectMember.findUnique
      .mockResolvedValueOnce({ role: 'admin' })
      .mockResolvedValueOnce(null);
    mockPrisma.projectMember.create.mockResolvedValue({
      id: 'pm-2',
      projectId: 'proj-1',
      userId: 'user-2',
      role: 'member',
      joinedAt: new Date(),
    });

    const result = await addMember('admin-1', { projectId: 'proj-1', userId: 'user-2', role: 'member' });

    expect(result.userId).toBe('user-2');
    expect(result.role).toBe('member');
  });

  it('should throw ConflictError if user is already a member', async () => {
    mockPrisma.project.findUnique.mockResolvedValue({ id: 'proj-1', name: 'Test', key: 'TEST', description: null, workspaceId: 'ws-1', ownerId: 'owner-1', createdAt: new Date(), updatedAt: new Date() });
    mockPrisma.projectMember.findUnique
      .mockResolvedValueOnce({ role: 'admin' })
      .mockResolvedValueOnce({ role: 'member' });

    await expect(addMember('admin-1', { projectId: 'proj-1', userId: 'user-2', role: 'member' })).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('listMembers', () => {
  it('should return members for a project', async () => {
    mockPrisma.project.findUnique.mockResolvedValue({ id: 'proj-1', name: 'Test' });
    mockPrisma.projectMember.findMany.mockResolvedValue([
      { id: 'pm-1', projectId: 'proj-1', userId: 'user-1', role: 'owner', joinedAt: new Date() },
    ]);

    const result = await listMembers('proj-1');

    expect(result).toHaveLength(1);
    expect(result[0].role).toBe('owner');
  });

  it('should throw NotFoundError if project does not exist', async () => {
    mockPrisma.project.findUnique.mockResolvedValue(null);

    await expect(listMembers('proj-missing')).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('updateMemberRole', () => {
  it('should update member role for owner', async () => {
    mockPrisma.project.findUnique.mockResolvedValue({ id: 'proj-1', name: 'Test' });
    mockPrisma.projectMember.findUnique
      .mockResolvedValueOnce({ role: 'owner' })
      .mockResolvedValueOnce({ role: 'member' });
    mockPrisma.projectMember.update.mockResolvedValue({
      id: 'pm-1',
      projectId: 'proj-1',
      userId: 'user-2',
      role: 'admin',
      joinedAt: new Date(),
    });

    const result = await updateMemberRole('owner-1', { projectId: 'proj-1', userId: 'user-2', role: 'admin' });

    expect(result.role).toBe('admin');
  });

  it('should throw AuthorizationError for non-owner', async () => {
    mockPrisma.project.findUnique.mockResolvedValue({ id: 'proj-1', name: 'Test' });
    mockPrisma.projectMember.findUnique.mockResolvedValue({ role: 'member' });

    await expect(updateMemberRole('user-1', { projectId: 'proj-1', userId: 'user-2', role: 'admin' })).rejects.toBeInstanceOf(AuthorizationError);
  });
});

describe('removeMember', () => {
  it('should remove a member for owner', async () => {
    mockPrisma.project.findUnique.mockResolvedValue({ id: 'proj-1', name: 'Test' });
    mockPrisma.projectMember.findUnique
      .mockResolvedValueOnce({ role: 'owner' })
      .mockResolvedValueOnce({ role: 'member' });
    mockPrisma.projectMember.delete.mockResolvedValue({ id: 'pm-1' });

    await removeMember('owner-1', { projectId: 'proj-1', userId: 'user-2' });

    expect(mockPrisma.projectMember.delete).toHaveBeenCalledWith({
      where: { projectId_userId: { projectId: 'proj-1', userId: 'user-2' } },
    });
  });

  it('should throw AuthorizationError for non-admin', async () => {
    mockPrisma.project.findUnique.mockResolvedValue({ id: 'proj-1', name: 'Test' });
    mockPrisma.projectMember.findUnique.mockResolvedValue({ role: 'member' });

    await expect(removeMember('user-1', { projectId: 'proj-1', userId: 'user-2' })).rejects.toBeInstanceOf(AuthorizationError);
  });
});

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  createWorkspace,
  getWorkspaceById,
  listWorkspaces,
  updateWorkspace,
  deleteWorkspace,
  addMember,
  listMembers,
  updateMemberRole,
  removeMember,
} from '../services/workspace.service';
import { NotFoundError, ConflictError, AuthorizationError } from '../lib/errors';

const mockPrisma = vi.hoisted(() => ({
  workspace: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    count: vi.fn(),
  },
  workspaceMember: {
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

describe('createWorkspace', () => {
  it('should create a workspace with owner member', async () => {
    const userId = 'user-1';
    const input = { name: 'Test Workspace', slug: 'test-workspace', description: 'A test workspace' };

    mockPrisma.workspace.findUnique.mockResolvedValueOnce(null).mockResolvedValue({
      id: 'ws-1',
      name: 'Test Workspace',
      slug: 'test-workspace',
      description: 'A test workspace',
      ownerId: userId,
      createdAt: new Date(),
      updatedAt: new Date(),
      members: [{ id: 'wm-1', workspaceId: 'ws-1', userId, role: 'owner', joinedAt: new Date() }],
    });
    mockPrisma.$transaction.mockImplementation(async (callback: any) => {
      const tx = {
        workspace: { create: vi.fn().mockResolvedValue({ id: 'ws-1', name: 'Test Workspace', slug: 'test-workspace', description: 'A test workspace', ownerId: userId, createdAt: new Date(), updatedAt: new Date() }) },
        workspaceMember: { create: vi.fn().mockResolvedValue({ id: 'wm-1', workspaceId: 'ws-1', userId, role: 'owner', joinedAt: new Date() }) },
      };
      return callback(tx);
    });

    const result = await createWorkspace(userId, input);

    expect(result.id).toBe('ws-1');
    expect(result.ownerId).toBe(userId);
    expect(result.members).toHaveLength(1);
    expect(result.members[0].role).toBe('owner');
  });

  it('should throw ConflictError if slug already exists', async () => {
    mockPrisma.workspace.findUnique.mockResolvedValue({ id: 'ws-2', slug: 'test-workspace' });

    await expect(createWorkspace('user-1', { name: 'Test', slug: 'test-workspace' })).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('getWorkspaceById', () => {
  it('should return workspace with members', async () => {
    mockPrisma.workspace.findUnique.mockResolvedValue({
      id: 'ws-1',
      name: 'Test',
      slug: 'test',
      description: null,
      ownerId: 'user-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      members: [
        { id: 'wm-1', workspaceId: 'ws-1', userId: 'user-1', role: 'owner', joinedAt: new Date() },
      ],
    });

    const result = await getWorkspaceById({ workspaceId: 'ws-1' });

    expect(result.id).toBe('ws-1');
    expect(result.members).toHaveLength(1);
  });

  it('should throw NotFoundError if workspace does not exist', async () => {
    mockPrisma.workspace.findUnique.mockResolvedValue(null);

    await expect(getWorkspaceById({ workspaceId: 'ws-missing' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('listWorkspaces', () => {
  it('should return paginated workspaces where user is a member', async () => {
    const userId = 'user-1';
    mockPrisma.$transaction.mockResolvedValue([
      [
        {
          id: 'ws-1',
          name: 'Test',
          slug: 'test',
          description: null,
          ownerId: userId,
          createdAt: new Date(),
          updatedAt: new Date(),
          members: [{ id: 'wm-1', workspaceId: 'ws-1', userId, role: 'owner', joinedAt: new Date() }],
        },
      ],
      1,
    ]);

    const result = await listWorkspaces(userId, { page: 1, limit: 10 });

    expect(result.workspaces).toHaveLength(1);
    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(10);
    expect(result.totalPages).toBe(1);
  });
});

describe('updateWorkspace', () => {
  it('should update workspace for owner', async () => {
    const userId = 'user-1';
    mockPrisma.workspace.findUnique.mockResolvedValue({
      id: 'ws-1',
      name: 'Test',
      slug: 'test',
      description: null,
      ownerId: userId,
      createdAt: new Date(),
      updatedAt: new Date(),
      members: [],
    });

    mockPrisma.workspace.update.mockResolvedValue({
      id: 'ws-1',
      name: 'Updated',
      slug: 'test',
      description: null,
      ownerId: userId,
      createdAt: new Date(),
      updatedAt: new Date(),
      members: [],
    });

    const result = await updateWorkspace(userId, { workspaceId: 'ws-1', name: 'Updated' });

    expect(result.name).toBe('Updated');
  });

  it('should throw AuthorizationError for non-owner without admin role', async () => {
    mockPrisma.workspace.findUnique.mockResolvedValue({
      id: 'ws-1',
      name: 'Test',
      slug: 'test',
      description: null,
      ownerId: 'owner-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      members: [],
    });
    mockPrisma.workspaceMember.findUnique.mockResolvedValue({ role: 'member' });

    await expect(updateWorkspace('user-1', { workspaceId: 'ws-1', name: 'Updated' })).rejects.toBeInstanceOf(AuthorizationError);
  });
});

describe('deleteWorkspace', () => {
  it('should delete workspace for owner', async () => {
    mockPrisma.workspace.findUnique.mockResolvedValue({
      id: 'ws-1',
      name: 'Test',
      slug: 'test',
      description: null,
      ownerId: 'user-1',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockPrisma.workspace.delete.mockResolvedValue({ id: 'ws-1' });

    await deleteWorkspace('user-1', { workspaceId: 'ws-1' });

    expect(mockPrisma.workspace.delete).toHaveBeenCalledWith({ where: { id: 'ws-1' } });
  });

  it('should throw AuthorizationError for non-owner', async () => {
    mockPrisma.workspace.findUnique.mockResolvedValue({
      id: 'ws-1',
      name: 'Test',
      slug: 'test',
      description: null,
      ownerId: 'owner-1',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(deleteWorkspace('user-1', { workspaceId: 'ws-1' })).rejects.toBeInstanceOf(AuthorizationError);
  });

  it('should throw NotFoundError if workspace does not exist', async () => {
    mockPrisma.workspace.findUnique.mockResolvedValue(null);

    await expect(deleteWorkspace('user-1', { workspaceId: 'ws-missing' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('addMember', () => {
  it('should add a member with admin permissions', async () => {
    mockPrisma.workspace.findUnique.mockResolvedValue({ id: 'ws-1', name: 'Test', slug: 'test', description: null, ownerId: 'owner-1', createdAt: new Date(), updatedAt: new Date() });
    mockPrisma.workspaceMember.findUnique
      .mockResolvedValueOnce({ role: 'admin' })
      .mockResolvedValueOnce(null);
    mockPrisma.workspaceMember.create.mockResolvedValue({
      id: 'wm-2',
      workspaceId: 'ws-1',
      userId: 'user-2',
      role: 'member',
      joinedAt: new Date(),
    });

    const result = await addMember('admin-1', { workspaceId: 'ws-1', userId: 'user-2', role: 'member' });

    expect(result.userId).toBe('user-2');
    expect(result.role).toBe('member');
  });

  it('should throw ConflictError if user is already a member', async () => {
    mockPrisma.workspace.findUnique.mockResolvedValue({ id: 'ws-1', name: 'Test', slug: 'test', description: null, ownerId: 'owner-1', createdAt: new Date(), updatedAt: new Date() });
    mockPrisma.workspaceMember.findUnique
      .mockResolvedValueOnce({ role: 'admin' })
      .mockResolvedValueOnce({ role: 'member' });

    await expect(addMember('admin-1', { workspaceId: 'ws-1', userId: 'user-2', role: 'member' })).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('listMembers', () => {
  it('should return members for a workspace', async () => {
    mockPrisma.workspace.findUnique.mockResolvedValue({ id: 'ws-1', name: 'Test' });
    mockPrisma.workspaceMember.findMany.mockResolvedValue([
      { id: 'wm-1', workspaceId: 'ws-1', userId: 'user-1', role: 'owner', joinedAt: new Date() },
    ]);

    const result = await listMembers('ws-1');

    expect(result).toHaveLength(1);
    expect(result[0].role).toBe('owner');
  });

  it('should throw NotFoundError if workspace does not exist', async () => {
    mockPrisma.workspace.findUnique.mockResolvedValue(null);

    await expect(listMembers('ws-missing')).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('updateMemberRole', () => {
  it('should update member role for owner', async () => {
    mockPrisma.workspace.findUnique.mockResolvedValue({ id: 'ws-1', name: 'Test' });
    mockPrisma.workspaceMember.findUnique
      .mockResolvedValueOnce({ role: 'owner' })
      .mockResolvedValueOnce({ role: 'member' });
    mockPrisma.workspaceMember.update.mockResolvedValue({
      id: 'wm-1',
      workspaceId: 'ws-1',
      userId: 'user-2',
      role: 'admin',
      joinedAt: new Date(),
    });

    const result = await updateMemberRole('owner-1', { workspaceId: 'ws-1', userId: 'user-2', role: 'admin' });

    expect(result.role).toBe('admin');
  });

  it('should throw AuthorizationError for non-owner', async () => {
    mockPrisma.workspace.findUnique.mockResolvedValue({ id: 'ws-1', name: 'Test' });
    mockPrisma.workspaceMember.findUnique.mockResolvedValue({ role: 'member' });

    await expect(updateMemberRole('user-1', { workspaceId: 'ws-1', userId: 'user-2', role: 'admin' })).rejects.toBeInstanceOf(AuthorizationError);
  });
});

describe('removeMember', () => {
  it('should remove a member for owner', async () => {
    mockPrisma.workspace.findUnique.mockResolvedValue({ id: 'ws-1', name: 'Test' });
    mockPrisma.workspaceMember.findUnique
      .mockResolvedValueOnce({ role: 'owner' })
      .mockResolvedValueOnce({ role: 'member' });
    mockPrisma.workspaceMember.delete.mockResolvedValue({ id: 'wm-1' });

    await removeMember('owner-1', { workspaceId: 'ws-1', userId: 'user-2' });

    expect(mockPrisma.workspaceMember.delete).toHaveBeenCalledWith({
      where: { workspaceId_userId: { workspaceId: 'ws-1', userId: 'user-2' } },
    });
  });

  it('should throw AuthorizationError for non-admin', async () => {
    mockPrisma.workspace.findUnique.mockResolvedValue({ id: 'ws-1', name: 'Test' });
    mockPrisma.workspaceMember.findUnique.mockResolvedValue({ role: 'member' });

    await expect(removeMember('user-1', { workspaceId: 'ws-1', userId: 'user-2' })).rejects.toBeInstanceOf(AuthorizationError);
  });
});

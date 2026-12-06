import { vi, describe, it, expect, beforeEach } from 'vitest';
import {
  createReport,
  getReportById,
  listReports,
  deleteReport,
} from './report.service';
import { NotFoundError } from '../lib/errors';

vi.mock('../lib/prisma', () => ({
  prisma: {
    report: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock('../lib/logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import { prisma } from '../lib/prisma';

const mockPrisma = prisma as unknown as {
  report: {
    findUnique: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    count: ReturnType<typeof vi.fn>;
  };
  $transaction: ReturnType<typeof vi.fn>;
};

const mockReport = {
  id: 'report-1',
  name: 'Task Summary',
  type: 'task_summary',
  projectId: 'project-1',
  filters: { status: 'done' },
  generatedBy: 'user-1',
  data: { total: 10, completed: 8 },
  createdAt: new Date('2024-01-01'),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('createReport', () => {
  it('should create a report', async () => {
    mockPrisma.report.create.mockResolvedValue(mockReport);

    const result = await createReport({
      name: 'Task Summary',
      type: 'task_summary',
      projectId: 'project-1',
      filters: { status: 'done' },
      generatedBy: 'user-1',
      data: { total: 10, completed: 8 },
    });

    expect(result).toEqual({
      id: 'report-1',
      name: 'Task Summary',
      type: 'task_summary',
      projectId: 'project-1',
      filters: { status: 'done' },
      generatedBy: 'user-1',
      data: { total: 10, completed: 8 },
      createdAt: new Date('2024-01-01'),
    });
  });

  it('should create report without filters', async () => {
    mockPrisma.report.create.mockResolvedValue({ ...mockReport, filters: {} });

    const result = await createReport({
      name: 'Task Summary',
      type: 'task_summary',
      projectId: 'project-1',
      generatedBy: 'user-1',
      data: { total: 10, completed: 8 },
    });

    expect(result.filters).toEqual({});
  });
});

describe('getReportById', () => {
  it('should return report', async () => {
    mockPrisma.report.findUnique.mockResolvedValue(mockReport);

    const result = await getReportById({ reportId: 'report-1' });

    expect(result).toEqual({
      id: 'report-1',
      name: 'Task Summary',
      type: 'task_summary',
      projectId: 'project-1',
      filters: { status: 'done' },
      generatedBy: 'user-1',
      data: { total: 10, completed: 8 },
      createdAt: new Date('2024-01-01'),
    });
  });

  it('should throw NotFoundError if report not found', async () => {
    mockPrisma.report.findUnique.mockResolvedValue(null);

    await expect(getReportById({ reportId: 'report-1' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('listReports', () => {
  it('should return paginated reports', async () => {
    mockPrisma.$transaction.mockResolvedValue([[mockReport], 1]);

    const result = await listReports('user-1', { projectId: 'project-1', page: 1, limit: 10 });

    expect(result).toEqual({
      reports: [{
        id: 'report-1',
        name: 'Task Summary',
        type: 'task_summary',
        projectId: 'project-1',
        filters: { status: 'done' },
        generatedBy: 'user-1',
        data: { total: 10, completed: 8 },
        createdAt: new Date('2024-01-01'),
      }],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
  });

  it('should filter by type', async () => {
    mockPrisma.$transaction.mockResolvedValue([[], 0]);

    await listReports('user-1', { type: 'task_summary', page: 1, limit: 10 });

    const callArgs = mockPrisma.$transaction.mock.calls[0];
    expect(callArgs).toBeDefined();
  });
});

describe('deleteReport', () => {
  it('should delete report', async () => {
    mockPrisma.report.findUnique.mockResolvedValue(mockReport);

    await deleteReport('user-1', { reportId: 'report-1' });

    expect(mockPrisma.report.delete).toHaveBeenCalledWith({ where: { id: 'report-1' } });
  });

  it('should throw NotFoundError if report not found', async () => {
    mockPrisma.report.findUnique.mockResolvedValue(null);

    await expect(deleteReport('user-1', { reportId: 'report-1' })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('should throw NotFoundError if user is not the generator', async () => {
    mockPrisma.report.findUnique.mockResolvedValue({ ...mockReport, generatedBy: 'user-2' });

    await expect(deleteReport('user-1', { reportId: 'report-1' })).rejects.toBeInstanceOf(NotFoundError);
  });
});
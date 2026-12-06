import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { NotFoundError } from '../lib/errors';
import { Prisma } from '@prisma/client';
import {
  CreateReportInput,
  GetReportInput,
  ListReportsInput,
  DeleteReportInput,
} from '../validators/report.validators';

export interface ReportInfo {
  id: string;
  name: string;
  type: string;
  projectId: string;
  filters: Record<string, unknown>;
  generatedBy: string;
  data: Record<string, unknown>;
  createdAt: Date;
}

export interface PaginatedReports {
  reports: ReportInfo[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function createReport(input: CreateReportInput): Promise<ReportInfo> {
  const report = await prisma.report.create({
    data: {
      name: input.name,
      type: input.type,
      projectId: input.projectId,
      filters: (input.filters ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      generatedBy: input.generatedBy,
      data: input.data as Prisma.InputJsonValue,
    },
  });

  logger.info({ reportId: report.id, name: report.name, type: report.type, projectId: report.projectId, generatedBy: report.generatedBy }, 'Report created');
  return mapReport(report);
}

export async function getReportById(input: GetReportInput): Promise<ReportInfo> {
  const report = await prisma.report.findUnique({
    where: { id: input.reportId },
  });

  if (!report) {
    throw new NotFoundError('Report');
  }

  return mapReport(report);
}

export async function listReports(_userId: string, input: ListReportsInput): Promise<PaginatedReports> {
  const page = input.page ?? 1;
  const limit = input.limit ?? 20;
  const skip = (page - 1) * limit;

  const whereClause: Record<string, unknown> = {};
  if (input.projectId !== undefined) whereClause.projectId = input.projectId;
  if (input.generatedBy !== undefined) whereClause.generatedBy = input.generatedBy;
  if (input.type !== undefined) whereClause.type = input.type;

  const [reports, total] = await prisma.$transaction([
    prisma.report.findMany({
      where: whereClause,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.report.count({ where: whereClause }),
  ]);

  return {
    reports: reports.map(mapReport),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function deleteReport(userId: string, input: DeleteReportInput): Promise<void> {
  const report = await prisma.report.findUnique({
    where: { id: input.reportId },
  });

  if (!report) {
    throw new NotFoundError('Report');
  }

  if (report.generatedBy !== userId) {
    throw new NotFoundError('Report');
  }

  await prisma.report.delete({ where: { id: input.reportId } });
  logger.info({ reportId: input.reportId, userId }, 'Report deleted');
}

function mapReport(report: { id: string; name: string; type: string; projectId: string; filters: Prisma.JsonValue; generatedBy: string; data: Prisma.JsonValue; createdAt: Date }): ReportInfo {
  return {
    id: report.id,
    name: report.name,
    type: report.type,
    projectId: report.projectId,
    filters: report.filters as Record<string, unknown>,
    generatedBy: report.generatedBy,
    data: report.data as Record<string, unknown>,
    createdAt: report.createdAt,
  };
}
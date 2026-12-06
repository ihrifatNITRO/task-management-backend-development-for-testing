import { Request, Response, NextFunction } from 'express';
import {
  createReport,
  getReportById,
  listReports,
  deleteReport,
} from '../services/report.service';
import { logger } from '../lib/logger';
import { getRequestId } from '../middleware/request-id';
import { AuthenticatedRequest } from '../middleware/auth';
import {
  CreateReportInput,
  GetReportInput,
  ListReportsInput,
  DeleteReportInput,
} from '../validators/report.validators';

export async function createReportController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.body as CreateReportInput;
    const report = await createReport(input);
    logger.info({ requestId, reportId: report.id, userId }, 'Report created');
    res.status(201).json({ report });
  } catch (err) {
    next(err);
  }
}

export async function getReportController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.params as GetReportInput;
    const report = await getReportById(input);
    res.json({ report });
  } catch (err) {
    next(err);
  }
}

export async function listReportsController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.query as unknown as ListReportsInput;
    const result = await listReports(userId, input);
    logger.info({ requestId, userId, count: result.reports.length }, 'Reports listed');
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function deleteReportController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.params as DeleteReportInput;
    await deleteReport(userId, input);
    logger.info({ requestId, reportId: input.reportId, userId }, 'Report deleted');
    res.json({ message: 'Report deleted' });
  } catch (err) {
    next(err);
  }
}
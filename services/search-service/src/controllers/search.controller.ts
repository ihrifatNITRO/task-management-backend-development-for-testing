import { Request, Response, NextFunction } from 'express';
import {
  search,
  indexEntity,
  updateIndex,
  deleteIndex,
  createSavedSearch,
  getSavedSearchById,
  updateSavedSearch,
  deleteSavedSearch,
  listSavedSearches,
} from '../services/search.service';
import { logger } from '../lib/logger';
import { getRequestId } from '../middleware/request-id';
import { AuthenticatedRequest } from '../middleware/auth';
import {
  SearchInput,
  IndexEntityInput,
  UpdateIndexInput,
  DeleteIndexInput,
  CreateSavedSearchInput,
  GetSavedSearchInput,
  UpdateSavedSearchInput,
  DeleteSavedSearchInput,
  ListSavedSearchesInput,
} from '../validators/search.validators';

export async function searchController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const input = req.query as unknown as SearchInput;
    const result = await search(input);
    logger.info({ requestId, count: result.results.length, query: input.q }, 'Search executed');
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function indexEntityController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.body as IndexEntityInput;
    const result = await indexEntity(input);
    logger.info({ requestId, indexId: result.id, userId }, 'Entity indexed');
    res.status(201).json({ result });
  } catch (err) {
    next(err);
  }
}

export async function updateIndexController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const params = req.params as DeleteIndexInput;
    const input = req.body as UpdateIndexInput;
    const result = await updateIndex({ ...input, indexId: params.indexId });
    logger.info({ requestId, indexId: result.id, userId }, 'Search index updated');
    res.json({ result });
  } catch (err) {
    next(err);
  }
}

export async function deleteIndexController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.params as DeleteIndexInput;
    await deleteIndex(input);
    logger.info({ requestId, indexId: input.indexId, userId }, 'Search index deleted');
    res.json({ message: 'Search index deleted' });
  } catch (err) {
    next(err);
  }
}

export async function createSavedSearchController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.body as CreateSavedSearchInput;
    const result = await createSavedSearch(userId, input);
    logger.info({ requestId, savedSearchId: result.id, userId }, 'Saved search created');
    res.status(201).json({ savedSearch: result });
  } catch (err) {
    next(err);
  }
}

export async function getSavedSearchController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.params as GetSavedSearchInput;
    const result = await getSavedSearchById(input);
    res.json({ savedSearch: result });
  } catch (err) {
    next(err);
  }
}

export async function updateSavedSearchController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const params = req.params as GetSavedSearchInput;
    const input = req.body as UpdateSavedSearchInput;
    const result = await updateSavedSearch(userId, { ...input, savedSearchId: params.savedSearchId });
    logger.info({ requestId, savedSearchId: result.id, userId }, 'Saved search updated');
    res.json({ savedSearch: result });
  } catch (err) {
    next(err);
  }
}

export async function deleteSavedSearchController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.params as DeleteSavedSearchInput;
    await deleteSavedSearch(userId, input);
    logger.info({ requestId, savedSearchId: input.savedSearchId, userId }, 'Saved search deleted');
    res.json({ message: 'Saved search deleted' });
  } catch (err) {
    next(err);
  }
}

export async function listSavedSearchesController(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = getRequestId(req);
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.sub;
    if (!userId) throw new Error('User not authenticated');

    const input = req.query as unknown as ListSavedSearchesInput;
    const result = await listSavedSearches(userId, input);
    logger.info({ requestId, userId, count: result.savedSearches.length }, 'Saved searches listed');
    res.json(result);
  } catch (err) {
    next(err);
  }
}
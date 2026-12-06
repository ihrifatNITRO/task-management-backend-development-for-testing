import express, { Application, Request, Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { config } from './config';
import { requestIdMiddleware } from './middleware/request-id';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { workspaceRouter } from './routes/workspace.routes';
import { setupSwagger } from './lib/openapi';

export function createApp(): Application {
  const app = express();
  app.use(helmet());
  app.use(cors({
    origin: config.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true,
  }));
  app.use(cookieParser());
  app.use(express.json({ limit: '10kb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(requestIdMiddleware);
  app.use(rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
  }));

  setupSwagger(app);

  app.get('/healthz', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'workspace-service', timestamp: new Date().toISOString() });
  });
  app.use('/api/v1/workspaces', workspaceRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}



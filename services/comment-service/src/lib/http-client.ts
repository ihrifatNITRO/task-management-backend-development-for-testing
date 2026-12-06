import axios, { AxiosInstance, AxiosRequestConfig, AxiosError } from 'axios';
import { logger } from './logger';

export const SERVICE_NAMES = {
  auth: 'auth-service',
  user: 'user-service',
  workspace: 'workspace-service',
  project: 'project-service',
  board: 'board-service',
  task: 'task-service',
  comment: 'comment-service',
  attachment: 'attachment-service',
} as const;

const SERVICE_PORTS: Record<keyof typeof SERVICE_NAMES, number> = {
  auth: 3001,
  user: 3002,
  workspace: 3003,
  project: 3004,
  board: 3005,
  task: 3006,
  comment: 3007,
  attachment: 3008,
};

const DEFAULT_TIMEOUT = 5000;
const MAX_RETRIES = 3;
const RETRY_DELAY_BASE = 1000;

function getServiceUrl(service: keyof typeof SERVICE_NAMES): string {
  const host = process.env[`${service.toUpperCase()}_SERVICE_HOST`] ?? 'localhost';
  const port = SERVICE_PORTS[service];
  return `http://${host}:${port}`;
}

function createAxiosInstance(service: keyof typeof SERVICE_NAMES): AxiosInstance {
  const instance = axios.create({
    baseURL: getServiceUrl(service),
    timeout: DEFAULT_TIMEOUT,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  instance.interceptors.request.use((requestConfig) => {
    const requestId = requestConfig.headers?.['x-request-id'] as string ?? '';
    if (requestId) {
      requestConfig.headers['x-request-id'] = requestId;
    }
    const authHeader = requestConfig.headers?.['authorization'] as string ?? '';
    if (authHeader) {
      requestConfig.headers['authorization'] = authHeader;
    }
    logger.debug({ service, url: requestConfig.url, method: requestConfig.method }, 'Outgoing HTTP request');
    return requestConfig;
  });

  instance.interceptors.response.use(
    (response) => {
      logger.debug({ service, url: response.config.url, status: response.status }, 'HTTP response received');
      return response;
    },
    async (error: AxiosError) => {
      const { config: requestConfig, response } = error;
      const attempt = (requestConfig as AxiosRequestConfig & { __retryCount?: number }).__retryCount ?? 0;

      if (response) {
        logger.warn(
          { service, url: requestConfig?.url, status: response.status, attempt },
          'HTTP request failed with response'
        );
      } else {
        logger.warn(
          { service, url: requestConfig?.url, message: error.message, attempt },
          'HTTP request failed (network error)'
        );
      }

      const shouldRetry =
        attempt < MAX_RETRIES &&
        (!response || response.status >= 500) &&
        ['GET', 'HEAD', 'OPTIONS'].includes(requestConfig?.method?.toUpperCase() ?? '');

      if (shouldRetry && requestConfig) {
        const delay = RETRY_DELAY_BASE * Math.pow(2, attempt);
        logger.info({ service, url: requestConfig.url, attempt: attempt + 1, delay }, 'Retrying request');
        (requestConfig as AxiosRequestConfig & { __retryCount?: number }).__retryCount = attempt + 1;
        await new Promise((resolve) => setTimeout(resolve, delay));
        return instance(requestConfig);
      }

      throw error;
    }
  );

  return instance;
}

const clients: Partial<Record<keyof typeof SERVICE_NAMES, AxiosInstance>> = {};

export function getHttpClient(service: keyof typeof SERVICE_NAMES): AxiosInstance {
  if (!clients[service]) {
    clients[service] = createAxiosInstance(service);
  }
  return clients[service];
}

export async function callService<T>(
  service: keyof typeof SERVICE_NAMES,
  method: 'get' | 'post' | 'patch' | 'delete',
  path: string,
  options?: {
    data?: unknown;
    params?: Record<string, unknown>;
    headers?: Record<string, string>;
    requestId?: string;
    authToken?: string;
  }
): Promise<T> {
  const client = getHttpClient(service);
  const headers: Record<string, string> = {
    ...(options?.headers ?? {}),
    ...(options?.requestId ? { 'x-request-id': options.requestId } : {}),
    ...(options?.authToken ? { authorization: `Bearer ${options.authToken}` } : {}),
  };

  const response = await client.request<T>({
    method,
    url: path,
    data: options?.data,
    params: options?.params,
    headers,
  });

  return response.data;
}

export const httpClient = {
  auth: {
    get: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('auth', 'get', path, options),
    post: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('auth', 'post', path, options),
    patch: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('auth', 'patch', path, options),
    delete: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('auth', 'delete', path, options),
  },
  user: {
    get: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('user', 'get', path, options),
    post: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('user', 'post', path, options),
    patch: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('user', 'patch', path, options),
    delete: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('user', 'delete', path, options),
  },
  workspace: {
    get: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('workspace', 'get', path, options),
    post: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('workspace', 'post', path, options),
    patch: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('workspace', 'patch', path, options),
    delete: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('workspace', 'delete', path, options),
  },
  project: {
    get: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('project', 'get', path, options),
    post: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('project', 'post', path, options),
    patch: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('project', 'patch', path, options),
    delete: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('project', 'delete', path, options),
  },
  board: {
    get: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('board', 'get', path, options),
    post: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('board', 'post', path, options),
    patch: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('board', 'patch', path, options),
    delete: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('board', 'delete', path, options),
  },
  task: {
    get: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('task', 'get', path, options),
    post: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('task', 'post', path, options),
    patch: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('task', 'patch', path, options),
    delete: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('task', 'delete', path, options),
  },
  comment: {
    get: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('comment', 'get', path, options),
    post: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('comment', 'post', path, options),
    patch: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('comment', 'patch', path, options),
    delete: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('comment', 'delete', path, options),
  },
  attachment: {
    get: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('attachment', 'get', path, options),
    post: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('attachment', 'post', path, options),
    patch: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('attachment', 'patch', path, options),
    delete: <T>(path: string, options?: Parameters<typeof callService>[3]) => callService<T>('attachment', 'delete', path, options),
  },
};
import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { verifyToken } from '../services/auth-integration';
import { subscribeToChannel } from '../lib/redis-pubsub';
import { EVENT_CHANNELS } from '../types/events';
import { logger } from '../lib/logger';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  userEmail?: string;
  userRole?: string;
}

const userSockets = new Map<string, Set<string>>(); // userId -> Set of socketIds
const boardRooms = new Map<string, Set<string>>(); // boardId -> Set of socketIds
const taskRooms = new Map<string, Set<string>>(); // taskId -> Set of socketIds

export function createWebSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CORS_ORIGIN ?? '*',
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');
      
      if (!token) {
        return next(new Error('Authentication required'));
      }

      const payload = await verifyToken(token);
      socket.userId = payload.sub;
      socket.userEmail = payload.email;
      socket.userRole = payload.role;
      
      next();
    } catch (err) {
      logger.warn({ err }, 'WebSocket authentication failed');
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket: AuthenticatedSocket) => {
    if (!socket.userId) return;

    logger.info({ userId: socket.userId, socketId: socket.id }, 'WebSocket connected');

    // Track user socket
    if (!userSockets.has(socket.userId)) {
      userSockets.set(socket.userId, new Set());
    }
    const userSocketSet = userSockets.get(socket.userId);
    if (userSocketSet) {
      userSocketSet.add(socket.id);
    }

    // Join board room
    socket.on('join:board', (boardId: string) => {
      socket.join(`board:${boardId}`);
      if (!boardRooms.has(boardId)) {
        boardRooms.set(boardId, new Set());
      }
      const boardSocketSet = boardRooms.get(boardId);
      if (boardSocketSet) {
        boardSocketSet.add(socket.id);
      }
      logger.debug({ userId: socket.userId, boardId, socketId: socket.id }, 'Joined board room');
    });

    // Leave board room
    socket.on('leave:board', (boardId: string) => {
      socket.leave(`board:${boardId}`);
      boardRooms.get(boardId)?.delete(socket.id);
      logger.debug({ userId: socket.userId, boardId, socketId: socket.id }, 'Left board room');
    });

    // Join task room
    socket.on('join:task', (taskId: string) => {
      socket.join(`task:${taskId}`);
      if (!taskRooms.has(taskId)) {
        taskRooms.set(taskId, new Set());
      }
      const taskSocketSet = taskRooms.get(taskId);
      if (taskSocketSet) {
        taskSocketSet.add(socket.id);
      }
      logger.debug({ userId: socket.userId, taskId, socketId: socket.id }, 'Joined task room');
    });

    // Leave task room
    socket.on('leave:task', (taskId: string) => {
      socket.leave(`task:${taskId}`);
      taskRooms.get(taskId)?.delete(socket.id);
      logger.debug({ userId: socket.userId, taskId, socketId: socket.id }, 'Left task room');
    });

    // Typing indicator
    socket.on('typing:start', (taskId: string) => {
      socket.to(`task:${taskId}`).emit('user:typing', {
        userId: socket.userId,
        taskId,
      });
    });

    socket.on('typing:stop', (taskId: string) => {
      socket.to(`task:${taskId}`).emit('user:stopped_typing', {
        userId: socket.userId,
        taskId,
      });
    });

    // Presence
    socket.on('presence:update', (status: 'online' | 'away' | 'busy') => {
      socket.broadcast.emit('user:presence', {
        userId: socket.userId,
        status,
      });
    });

    socket.on('disconnect', () => {
      const userId = socket.userId;
      logger.info({ userId, socketId: socket.id }, 'WebSocket disconnected');
      
      if (userId) {
        const userSocketSet = userSockets.get(userId);
        userSocketSet?.delete(socket.id);
        if (userSocketSet?.size === 0) {
          userSockets.delete(userId);
          io.emit('user:offline', { userId });
        }
      }

      boardRooms.forEach((sockets, boardId) => {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          boardRooms.delete(boardId);
        }
      });

      taskRooms.forEach((sockets, taskId) => {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          taskRooms.delete(taskId);
        }
      });
    });
  });

  // Subscribe to Redis events and broadcast to appropriate rooms
  setupEventBroadcasters(io);

  logger.info('WebSocket server initialized');
  return io;
}

async function setupEventBroadcasters(io: Server): Promise<void> {
  // Task events -> board rooms
  await subscribeToChannel(EVENT_CHANNELS.TASK_CREATED, async (event) => {
    const payload = (event as { payload: { boardId?: string; projectId: string; taskId: string } }).payload;
    if (payload.boardId) {
      io.to(`board:${payload.boardId}`).emit('task:created', payload);
    }
  });

  await subscribeToChannel(EVENT_CHANNELS.TASK_UPDATED, async (event) => {
    const payload = (event as { payload: { boardId?: string; projectId: string; taskId: string } }).payload;
    if (payload.boardId) {
      io.to(`board:${payload.boardId}`).emit('task:updated', payload);
    }
  });

  await subscribeToChannel(EVENT_CHANNELS.TASK_MOVED, async (event) => {
    const payload = (event as { payload: { boardId?: string; projectId: string; taskId: string; fromColumnId?: string; toColumnId: string } }).payload;
    if (payload.boardId) {
      io.to(`board:${payload.boardId}`).emit('task:moved', payload);
    }
  });

  await subscribeToChannel(EVENT_CHANNELS.TASK_DELETED, async (event) => {
    const payload = (event as { payload: { projectId: string; taskId: string } }).payload;
    // We need to get the boardId from the task
    io.to(`task:${payload.taskId}`).emit('task:deleted', payload);
  });

  // Comment events -> task rooms
  await subscribeToChannel(EVENT_CHANNELS.COMMENT_CREATED, async (event) => {
    const payload = (event as { payload: { taskId: string; commentId: string } }).payload;
    io.to(`task:${payload.taskId}`).emit('comment:created', payload);
  });

  await subscribeToChannel(EVENT_CHANNELS.COMMENT_UPDATED, async (event) => {
    const payload = (event as { payload: { taskId: string; commentId: string } }).payload;
    io.to(`task:${payload.taskId}`).emit('comment:updated', payload);
  });

  await subscribeToChannel(EVENT_CHANNELS.COMMENT_DELETED, async (event) => {
    const payload = (event as { payload: { taskId: string; commentId: string } }).payload;
    io.to(`task:${payload.taskId}`).emit('comment:deleted', payload);
  });

  // Attachment events -> task rooms
  await subscribeToChannel(EVENT_CHANNELS.ATTACHMENT_UPLOADED, async (event) => {
    const payload = (event as { payload: { taskId: string; attachmentId: string } }).payload;
    io.to(`task:${payload.taskId}`).emit('attachment:uploaded', payload);
  });

  logger.info('WebSocket event broadcasters set up');
}

export function getOnlineUsers(): string[] {
  return Array.from(userSockets.keys());
}

export function isUserOnline(userId: string): boolean {
  return userSockets.has(userId);
}

export function getBoardUserCount(boardId: string): number {
  return boardRooms.get(boardId)?.size ?? 0;
}

export function getTaskUserCount(taskId: string): number {
  return taskRooms.get(taskId)?.size ?? 0;
}
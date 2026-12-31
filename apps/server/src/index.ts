import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import cors from 'cors';
import express from 'express';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents, User } from '@vela/shared';
import { loadConfig, type ServerConfig } from './config.js';
import { VelaDatabase } from './db/database.js';
import { createAiRouter } from './routes/ai.js';
import { createApiRouter } from './routes/api.js';
import { createAuthRouter } from './routes/auth.js';

export interface VelaServerInstance {
  app: express.Express;
  httpServer: http.Server;
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents>;
  db: VelaDatabase;
  config: ServerConfig;
  close: () => Promise<void>;
}

interface AuthedSocketData {
  userId: string;
  user: User;
  token: string;
}

export function createVelaServer(overrides: Partial<ServerConfig> = {}): VelaServerInstance {
  const config = loadConfig(overrides);
  const db = new VelaDatabase(config.sqlitePath, config.databaseMode);

  const app = express();
  app.use(cors({ origin: config.corsOrigin, credentials: true }));
  app.use(express.json({ limit: '16mb' }));

  const httpServer = http.createServer(app);
  const io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: {
      origin: config.corsOrigin,
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    },
  });

  // Track active socket IDs per userId for accurate online/offline presence
  const userSockets = new Map<string, Set<string>>();

  // Auth + AI + REST routes
  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/ai', createAiRouter(db, config));
  app.use('/api', createApiRouter(db, config, io));

  // Serve built web app from apps/web/dist when available
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const webDistDir = path.resolve(__dirname, '../../web/dist');
  const webIndexPath = path.join(webDistDir, 'index.html');
  const hasWebBuild = fs.existsSync(webIndexPath);

  const apiSummary = {
    name: 'Vela API',
    version: '3.0.0',
    status: 'running',
    auth: 'multi-user Bearer session + authenticated Socket.IO',
    databaseMode: db.mode,
    aiDemoMode: !config.geminiApiKey,
    endpoints: [
      '/api/health',
      '/api/auth/register',
      '/api/auth/login',
      '/api/auth/me',
      '/api/auth/logout',
      '/api/auth/qr/create',
      '/api/auth/qr/status/:id',
      '/api/auth/qr/approve',
      '/api/users/search',
      '/api/contacts',
      '/api/contacts/requests',
      '/api/chats',
      '/api/chats/direct',
      '/api/chats/group',
      '/api/uploads',
      '/api/statuses',
      '/api/moments',
      '/api/calls',
      '/api/sessions',
    ],
  };

  app.get('/api', (_req, res) => {
    res.json(apiSummary);
  });

  if (hasWebBuild) {
    app.use(express.static(webDistDir));
    app.get(/^(?!\/api(?:\/|$)|\/socket\.io(?:\/|$)).*/, (_req, res) => {
      res.sendFile(webIndexPath);
    });
  } else {
    app.get('/', (_req, res) => {
      res.json(apiSummary);
    });
  }

  // ---------- Strictly Authenticated Socket.IO Middleware ----------
  io.use((socket, next) => {
    const authToken =
      typeof socket.handshake.auth?.token === 'string'
        ? socket.handshake.auth.token.trim()
        : typeof socket.handshake.headers.authorization === 'string' &&
            socket.handshake.headers.authorization.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.slice(7).trim()
          : '';

    if (!authToken) {
      next(new Error('Unauthorized: missing session token'));
      return;
    }

    const validated = db.validateSession(authToken);
    if (!validated) {
      next(new Error('Unauthorized: invalid or revoked session token'));
      return;
    }

    (socket.data as AuthedSocketData).userId = validated.user.id;
    (socket.data as AuthedSocketData).user = validated.user;
    (socket.data as AuthedSocketData).token = authToken;
    next();
  });

  const emitPresenceToContacts = (userId: string, online: boolean, status: User['status'], statusMessage?: string) => {
    const now = new Date().toISOString();
    const contactIds = db.getContactUserIds(userId);
    const payload = { userId, online, status, statusMessage, lastSeenAt: now };
    for (const cid of contactIds) {
      io.to(`user:${cid}`).emit('presence:update', payload);
    }
    io.to(`user:${userId}`).emit('presence:update', payload);
  };

  io.on('connection', (socket: Socket<ClientToServerEvents, ServerToClientEvents>) => {
    const { userId, user } = socket.data as AuthedSocketData;

    // Join personal room & all authorized chat rooms
    socket.join(`user:${userId}`);
    for (const chatId of db.getUserChatIds(userId)) {
      socket.join(`chat:${chatId}`);
    }

    // Track multi-tab / multi-device socket presence
    let set = userSockets.get(userId);
    const isFirstSocket = !set || set.size === 0;
    if (!set) {
      set = new Set<string>();
      userSockets.set(userId, set);
    }
    set.add(socket.id);

    if (isFirstSocket) {
      db.setUserOnline(userId, true);
      emitPresenceToContacts(userId, true, 'online');
    }

    // Send message strictly to authorized chat room
    socket.on('message:send', (payload, ack) => {
      try {
        if (!payload?.chatId || !db.isChatMember(payload.chatId, userId)) {
          ack?.({ ok: false, error: 'Forbidden: you are not a member of this chat.' });
          return;
        }
        const msg = db.createMessage({
          chatId: payload.chatId,
          senderId: userId, // ALWAYS trust authenticated socket identity
          type: payload.type ?? 'text',
          attachmentType: payload.attachmentType,
          body: payload.body,
          replyToId: payload.replyToId,
          replyPrivately: payload.replyPrivately,
          formatting: payload.formatting,
          viewOnce: payload.viewOnce,
          scheduledFor: payload.scheduledFor,
          metadata: payload.metadata,
        });
        io.to(`chat:${payload.chatId}`).emit('message:receive', msg);
        io.to(`chat:${payload.chatId}`).emit('message:send', msg);
        ack?.({ ok: true, message: msg });
      } catch (err) {
        ack?.({ ok: false, error: (err as Error).message });
      }
    });

    socket.on('message:edit', (payload) => {
      if (!payload?.messageId) return;
      const existing = db.getMessage(payload.messageId, userId);
      if (!existing || !db.isChatMember(existing.chatId, userId) || existing.senderId !== userId) return;
      const updated = db.editMessage(payload.messageId, userId, payload.body);
      if (!updated) return;
      io.to(`chat:${updated.chatId}`).emit('message:edit', {
        chatId: updated.chatId,
        messageId: updated.id,
        body: updated.body,
        userId,
        editedAt: updated.editedAt,
        message: updated,
      });
    });

    socket.on('message:react', (payload) => {
      if (!payload?.messageId || !payload?.emoji) return;
      const existing = db.getMessage(payload.messageId, userId);
      if (!existing || !db.isChatMember(existing.chatId, userId)) return;
      const updated = db.toggleReaction(payload.messageId, payload.emoji, userId);
      if (!updated) return;
      io.to(`chat:${updated.chatId}`).emit('message:react', {
        chatId: updated.chatId,
        messageId: updated.id,
        emoji: payload.emoji,
        userId,
        message: updated,
      });
    });

    socket.on('message:delivered', (payload) => {
      if (!payload?.chatId || !Array.isArray(payload.messageIds)) return;
      if (!db.isChatMember(payload.chatId, userId)) return;
      const updatedIds = db.markMessagesDelivered(payload.chatId, payload.messageIds, userId);
      if (updatedIds.length > 0) {
        io.to(`chat:${payload.chatId}`).emit('message:delivered', {
          chatId: payload.chatId,
          messageIds: updatedIds,
          userId,
        });
      }
    });

    socket.on('message:read', (payload) => {
      if (!payload?.chatId || !Array.isArray(payload.messageIds)) return;
      if (!db.isChatMember(payload.chatId, userId)) return;
      const updatedIds = db.markMessagesRead(payload.chatId, payload.messageIds, userId);
      if (updatedIds.length > 0) {
        io.to(`chat:${payload.chatId}`).emit('message:read', {
          chatId: payload.chatId,
          messageIds: updatedIds,
          userId,
        });
      }
    });

    socket.on('message:recall', (payload) => {
      if (!payload?.messageId) return;
      const existing = db.getMessage(payload.messageId, userId);
      if (!existing || !db.isChatMember(existing.chatId, userId) || existing.senderId !== userId) return;
      const updated = db.recallMessage(payload.messageId, userId);
      if (!updated) return;
      io.to(`chat:${updated.chatId}`).emit('message:recall', {
        chatId: updated.chatId,
        messageId: updated.id,
        userId,
        message: updated,
      });
    });

    socket.on('typing:start', (payload) => {
      if (!payload?.chatId || !db.isChatMember(payload.chatId, userId)) return;
      socket.to(`chat:${payload.chatId}`).emit('typing:start', {
        chatId: payload.chatId,
        userId,
        displayName: user.displayName,
      });
    });

    socket.on('typing:stop', (payload) => {
      if (!payload?.chatId || !db.isChatMember(payload.chatId, userId)) return;
      socket.to(`chat:${payload.chatId}`).emit('typing:stop', {
        chatId: payload.chatId,
        userId,
        displayName: user.displayName,
      });
    });

    socket.on('presence:update', (payload) => {
      if (!payload?.status) return;
      const updated = db.updatePresence(userId, payload.status, payload.statusMessage);
      emitPresenceToContacts(userId, Boolean(updated?.online), payload.status, payload.statusMessage);
    });

    // ---------- Authenticated WebRTC Call Signaling + Call Persistence ----------
    const enrichSignal = (payload: Parameters<ClientToServerEvents['call:offer']>[0]) => ({
      ...payload,
      fromUserId: userId, // enforce authentic sender
      fromUser: {
        id: user.id,
        displayName: user.displayName,
        handle: user.handle,
        avatarUrl: user.avatarUrl,
        avatarColor: user.avatarColor,
      },
    });

    socket.on('call:offer', (payload) => {
      if (!payload?.toUserId) return;
      const enriched = enrichSignal(payload);
      db.createOrUpdateCall({
        id: payload.callId,
        chatId: payload.chatId,
        callerId: userId,
        calleeId: payload.toUserId,
        type: payload.type === 'video' ? 'video' : 'voice',
        status: 'ringing',
      });
      io.to(`user:${payload.toUserId}`).emit('call:offer', enriched);
    });

    socket.on('call:answer', (payload) => {
      if (!payload?.toUserId) return;
      db.createOrUpdateCall({
        id: payload.callId,
        chatId: payload.chatId,
        callerId: payload.toUserId,
        calleeId: userId,
        type: payload.type === 'video' ? 'video' : 'voice',
        status: 'answered',
      });
      io.to(`user:${payload.toUserId}`).emit('call:answer', enrichSignal(payload));
    });

    socket.on('call:ice', (payload) => {
      if (!payload?.toUserId) return;
      io.to(`user:${payload.toUserId}`).emit('call:ice', enrichSignal(payload));
    });

    socket.on('call:end', (payload) => {
      if (!payload?.toUserId) return;
      db.createOrUpdateCall({
        id: payload.callId,
        chatId: payload.chatId,
        callerId: userId,
        calleeId: payload.toUserId,
        type: payload.type === 'video' ? 'video' : 'voice',
        status: 'ended',
      });
      io.to(`user:${payload.toUserId}`).emit('call:end', enrichSignal(payload));
    });

    socket.on('call:reject', (payload) => {
      if (!payload?.toUserId) return;
      db.createOrUpdateCall({
        id: payload.callId,
        chatId: payload.chatId,
        callerId: payload.toUserId,
        calleeId: userId,
        type: payload.type === 'video' ? 'video' : 'voice',
        status: 'rejected',
      });
      io.to(`user:${payload.toUserId}`).emit('call:reject', enrichSignal(payload));
    });

    socket.on('disconnect', () => {
      const sockets = userSockets.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          userSockets.delete(userId);
          db.setUserOnline(userId, false);
          emitPresenceToContacts(userId, false, 'offline');
        }
      }
    });
  });

  // Error handler
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(500).json({ error: err.message || 'Internal server error' });
  });

  const close = () =>
    new Promise<void>((resolve) => {
      io.close(() => {
        httpServer.close(() => {
          db.close();
          resolve();
        });
      });
    });

  return { app, httpServer, io, db, config, close };
}

const isEntrypoint =
  typeof process.argv[1] === 'string' && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  const server = createVelaServer();
  const host = process.env.HOST ?? '0.0.0.0';
  server.httpServer.listen(server.config.port, host, () => {
    console.log(
      `[vela-server] Listening on http://${host}:${server.config.port} (db=${server.config.databaseMode}, aiDemoMode=${!server.config.geminiApiKey})`,
    );
  });
}

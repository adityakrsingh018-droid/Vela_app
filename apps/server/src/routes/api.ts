import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router, type Request, type Response } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import type {
  ApiHealth,
  BroadcastRequest,
  ClientToServerEvents,
  ReportTargetType,
  ServerToClientEvents,
} from '@vela/shared';
import { AI_MODELS, type ServerConfig } from '../config.js';
import { AuthError, type VelaDatabase } from '../db/database.js';
import { createRequireAuth, type AuthenticatedRequest } from './auth.js';

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB
const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/wav': 'wav',
  'video/webm': 'webm',
  'video/mp4': 'mp4',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'application/json': 'json',
  'application/zip': 'zip',
};

const EXT_TO_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webm': 'audio/webm',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json',
  '.zip': 'application/zip',
};

export function createPublicUploadsRouter(config: ServerConfig): Router {
  const router = Router();
  fs.mkdirSync(config.uploadsDir, { recursive: true });

  // Public serving of uploaded media with strict safe filename check
  router.get('/:filename', (req: Request, res: Response) => {
    const rawName = String(req.params.filename ?? '');
    if (!/^[a-zA-Z0-9._-]+$/.test(rawName) || rawName.includes('..')) {
      res.status(400).json({ error: 'Invalid filename' });
      return;
    }
    const filePath = path.resolve(config.uploadsDir, rawName);
    if (!filePath.startsWith(path.resolve(config.uploadsDir))) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    const ext = path.extname(rawName).toLowerCase();
    res.setHeader('Content-Type', EXT_TO_MIME[ext] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(rawName, { root: path.resolve(config.uploadsDir), dotfiles: 'allow' });
  });

  return router;
}

export function createApiRouter(
  db: VelaDatabase,
  config: ServerConfig,
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents>,
): Router {
  const router = Router();
  const requireAuth = createRequireAuth(db);
  fs.mkdirSync(config.uploadsDir, { recursive: true });

  // ---------- Public Health ----------
  router.get('/health', (_req: Request, res: Response) => {
    const payload: ApiHealth = {
      ok: true,
      service: 'vela-server',
      version: '3.0.0',
      timestamp: new Date().toISOString(),
      database: { mode: db.mode, ready: true },
      ai: { configured: Boolean(config.geminiApiKey), demoMode: !config.geminiApiKey, models: AI_MODELS },
    };
    res.json(payload);
  });

  // Public uploaded files serving
  router.use('/uploads', createPublicUploadsRouter(config));

  // ---------- Explicit Wallet/Payment Removal ----------
  router.all(/^\/wallet(?:\/.*)?$/, (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Everything below requires a valid Bearer session token!
  router.use(requireAuth);

  // ---------- Auth / Profile ----------
  router.get('/me', (req: AuthenticatedRequest, res: Response) => {
    res.json(req.authUser);
  });

  router.patch('/me', (req: AuthenticatedRequest, res: Response) => {
    try {
      const updated = db.updateUserProfile(req.userId!, req.body ?? {});
      if (req.body?.status) {
        const contactIds = db.getContactUserIds(req.userId!);
        for (const cid of contactIds) {
          io.to(`user:${cid}`).emit('presence:update', {
            userId: updated.id,
            online: updated.online,
            status: updated.status,
            statusMessage: updated.statusMessage,
            lastSeenAt: updated.lastSeenAt,
          });
        }
      }
      res.json(updated);
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.delete('/me', (req: AuthenticatedRequest, res: Response) => {
    res.json(db.deleteUserSoft(req.userId!));
  });

  // ---------- Uploads (Authenticated, 12MB limit, MIME allowlist) ----------
  router.post('/uploads', (req: AuthenticatedRequest, res: Response) => {
    const rawDataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : undefined;
    const rawBase64 = typeof req.body?.base64 === 'string' ? req.body.base64 : undefined;
    let mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : '';
    const originalName = typeof req.body?.filename === 'string' ? req.body.filename : '';
    let base64Payload = rawBase64 ?? '';

    if (rawDataUrl) {
      const match = rawDataUrl.match(/^data:([^;,]+)(?:;[^,]*)?;base64,(.+)$/s);
      if (!match) {
        res.status(400).json({ error: 'Invalid dataUrl format. Expected base64 data URL.' });
        return;
      }
      mimeType = match[1].trim().toLowerCase();
      base64Payload = match[2];
    }

    if (!base64Payload) {
      res.status(400).json({ error: 'dataUrl or base64 content is required.' });
      return;
    }

    const ext = ALLOWED_MIME_EXT[mimeType];
    if (!ext) {
      res.status(415).json({ error: `Unsupported file type: ${mimeType || 'unknown'}` });
      return;
    }

    let buffer: Buffer;
    try {
      buffer = Buffer.from(base64Payload, 'base64');
    } catch {
      res.status(400).json({ error: 'Invalid base64 payload.' });
      return;
    }

    if (buffer.length === 0) {
      res.status(400).json({ error: 'Uploaded file is empty.' });
      return;
    }
    if (buffer.length > MAX_UPLOAD_BYTES) {
      res.status(413).json({ error: 'File exceeds the 12MB upload limit.' });
      return;
    }

    const filename = `${Date.now()}_${crypto.randomBytes(8).toString('hex')}.${ext}`;
    const targetPath = path.join(config.uploadsDir, filename);
    fs.writeFileSync(targetPath, buffer);

    res.status(201).json({
      ok: true,
      url: `/api/uploads/${filename}`,
      filename,
      originalName: originalName || filename,
      mimeType,
      size: buffer.length,
    });
  });

  // ---------- Real Multi-User Search ----------
  router.get('/users/search', (req: AuthenticatedRequest, res: Response) => {
    const q = String(req.query.q ?? '').trim();
    if (!q) {
      res.json([]);
      return;
    }
    res.json(db.searchUsers(req.userId!, q));
  });

  // ---------- Contacts & Contact Requests ----------
  router.get('/contacts', (req: AuthenticatedRequest, res: Response) => {
    res.json(db.listContacts(req.userId!));
  });

  router.get('/contacts/requests', (req: AuthenticatedRequest, res: Response) => {
    res.json(db.listContactRequests(req.userId!));
  });

  router.post('/contacts/requests/:id/respond', (req: AuthenticatedRequest, res: Response) => {
    const action = req.body?.action === 'decline' ? 'decline' : req.body?.action === 'accept' ? 'accept' : null;
    if (!action) {
      res.status(400).json({ error: 'action must be "accept" or "decline"' });
      return;
    }
    try {
      const result = db.respondContactRequest(String(req.params.id), req.userId!, action);
      if (action === 'accept' && result.chat && result.contactForResponder && result.contactForRequester) {
        const requesterId = result.request.fromUserId;
        const chatForRequester = db.getChatForUser(result.chat.id, requesterId);
        const chatForResponder = db.getChatForUser(result.chat.id, req.userId!);

        // Ensure online sockets of both users join the new chat room immediately!
        io.in(`user:${req.userId!}`).socketsJoin(`chat:${result.chat.id}`);
        io.in(`user:${requesterId}`).socketsJoin(`chat:${result.chat.id}`);

        io.to(`user:${req.userId!}`).emit('contact:accepted', {
          request: result.request,
          contact: result.contactForResponder,
          chat: chatForResponder,
        });
        io.to(`user:${requesterId}`).emit('contact:accepted', {
          request: result.request,
          contact: result.contactForRequester,
          chat: chatForRequester,
        });
      }
      res.json({
        ok: true,
        ...result,
        contact: result.contactForResponder,
      });
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.post('/contacts/direct', (req: AuthenticatedRequest, res: Response) => {
    const rawTarget = String(req.body?.targetUserId ?? req.body?.identifier ?? req.body?.qrCode ?? '').trim();
    if (!rawTarget) {
      res.status(400).json({ error: 'targetUserId, identifier, or qrCode is required' });
      return;
    }
    const target = db.findUserByIdentifier(rawTarget);
    if (!target) {
      res.status(404).json({ error: 'No Vela user matches that handle or QR code.' });
      return;
    }
    try {
      const result = db.addContactDirect(req.userId!, target.id);
      io.in(`user:${req.userId!}`).socketsJoin(`chat:${result.chat.id}`);
      io.in(`user:${target.id}`).socketsJoin(`chat:${result.chat.id}`);

      const contactForTarget = db.getContact(target.id, req.userId!);
      const chatForTarget = db.getChatForUser(result.chat.id, target.id);
      if (contactForTarget && chatForTarget) {
        io.to(`user:${target.id}`).emit('contact:accepted', {
          request: {
            id: `direct_${Date.now()}`,
            fromUserId: req.userId!,
            toUserId: target.id,
            status: 'accepted',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          contact: contactForTarget,
          chat: chatForTarget,
        });
      }

      res.status(201).json({ ok: true, ...result });
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.post('/contacts', (req: AuthenticatedRequest, res: Response) => {
    const rawTarget = String(req.body?.targetUserId ?? req.body?.identifier ?? req.body?.handle ?? req.body?.qrCode ?? '').trim();
    if (!rawTarget) {
      res.status(400).json({ error: 'targetUserId or identifier is required' });
      return;
    }
    const target = db.findUserByIdentifier(rawTarget);
    if (!target) {
      res.status(404).json({ error: 'No registered Vela user found for that identifier.' });
      return;
    }
    const mode = req.body?.mode === 'direct' ? 'direct' : 'request';
    const message = typeof req.body?.message === 'string' ? req.body.message : undefined;

    try {
      if (mode === 'direct') {
        const result = db.addContactDirect(req.userId!, target.id);
        io.in(`user:${req.userId!}`).socketsJoin(`chat:${result.chat.id}`);
        io.in(`user:${target.id}`).socketsJoin(`chat:${result.chat.id}`);
        res.status(201).json({ ok: true, status: 'accepted', ...result });
        return;
      }

      const result = db.sendContactRequest(req.userId!, target.id, message);
      if (result.status === 'requested' && result.request) {
        io.to(`user:${target.id}`).emit('contact:request', result.request);
      } else if (result.status === 'accepted' && result.chat && result.request) {
        io.in(`user:${req.userId!}`).socketsJoin(`chat:${result.chat.id}`);
        io.in(`user:${target.id}`).socketsJoin(`chat:${result.chat.id}`);
        const cMe = db.getContact(req.userId!, target.id);
        const cThem = db.getContact(target.id, req.userId!);
        if (cMe) io.to(`user:${req.userId!}`).emit('contact:accepted', { request: result.request, contact: cMe, chat: result.chat });
        if (cThem) {
          io.to(`user:${target.id}`).emit('contact:accepted', {
            request: result.request,
            contact: cThem,
            chat: db.getChatForUser(result.chat.id, target.id),
          });
        }
      }
      res.status(201).json({ ok: true, ...result });
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.get('/contacts/qr/:code', (req: AuthenticatedRequest, res: Response) => {
    const found = db.findUserByIdentifier(String(req.params.code));
    if (!found) {
      res.status(404).json({ error: 'No Vela profile matches that QR code or handle' });
      return;
    }
    res.json({ ...found, phone: undefined, email: undefined });
  });

  router.patch('/contacts/:contactUserId', (req: AuthenticatedRequest, res: Response) => {
    const updated = db.updateContact(req.userId!, String(req.params.contactUserId), req.body ?? {});
    if (!updated) {
      res.status(404).json({ error: 'Contact not found' });
      return;
    }
    res.json(updated);
  });

  router.delete('/contacts/:contactUserId', (req: AuthenticatedRequest, res: Response) => {
    const deleted = db.deleteContact(req.userId!, String(req.params.contactUserId));
    if (!deleted) {
      res.status(404).json({ error: 'Contact not found' });
      return;
    }
    res.json({ ok: true });
  });

  // ---------- Communities ----------
  router.get('/communities', (req: AuthenticatedRequest, res: Response) => {
    res.json(db.listCommunitiesForUser(req.userId!));
  });

  // ---------- Chats & Membership-Scoped Messaging ----------
  router.get('/chats', (req: AuthenticatedRequest, res: Response) => {
    res.json(db.listChatsForUser(req.userId!));
  });

  router.post('/chats/direct', (req: AuthenticatedRequest, res: Response) => {
    const rawTarget = String(req.body?.targetUserId ?? req.body?.identifier ?? '').trim();
    if (!rawTarget) {
      res.status(400).json({ error: 'targetUserId is required' });
      return;
    }
    const target = db.findUserByIdentifier(rawTarget);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    try {
      const chat = db.getOrCreateDirectChat(req.userId!, target.id);
      io.in(`user:${req.userId!}`).socketsJoin(`chat:${chat.id}`);
      io.in(`user:${target.id}`).socketsJoin(`chat:${chat.id}`);
      io.to(`user:${target.id}`).emit('chat:created', db.getChatForUser(chat.id, target.id)!);
      res.status(201).json(chat);
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.post('/chats/group', (req: AuthenticatedRequest, res: Response) => {
    const { title, memberIds, description, avatarUrl, disappearingSeconds, shareHistory } = req.body ?? {};
    if (!title || !Array.isArray(memberIds)) {
      res.status(400).json({ error: 'title and memberIds[] are required' });
      return;
    }
    try {
      const chat = db.createGroupChat(req.userId!, {
        title,
        memberIds,
        description,
        avatarUrl,
        disappearingSeconds,
        shareHistory,
      });
      for (const uid of chat.memberIds) {
        io.in(`user:${uid}`).socketsJoin(`chat:${chat.id}`);
        if (uid !== req.userId!) {
          const peerChat = db.getChatForUser(chat.id, uid);
          if (peerChat) io.to(`user:${uid}`).emit('chat:created', peerChat);
        }
      }
      res.status(201).json(chat);
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.post('/chats', (req: AuthenticatedRequest, res: Response) => {
    const { title, type, memberIds, description, avatarUrl, disappearingSeconds, shareHistory } = req.body ?? {};
    if (!Array.isArray(memberIds)) {
      res.status(400).json({ error: 'memberIds[] is required' });
      return;
    }
    try {
      if (type === 'direct' && memberIds.length === 1) {
        const chat = db.getOrCreateDirectChat(req.userId!, String(memberIds[0]));
        io.in(`user:${req.userId!}`).socketsJoin(`chat:${chat.id}`);
        io.in(`user:${String(memberIds[0])}`).socketsJoin(`chat:${chat.id}`);
        res.status(201).json(chat);
        return;
      }
      if (!title) {
        res.status(400).json({ error: 'title is required for group chats' });
        return;
      }
      const chat = db.createGroupChat(req.userId!, {
        title,
        type,
        memberIds,
        description,
        avatarUrl,
        disappearingSeconds,
        shareHistory,
      });
      for (const uid of chat.memberIds) {
        io.in(`user:${uid}`).socketsJoin(`chat:${chat.id}`);
      }
      res.status(201).json(chat);
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.get('/chats/:chatId', (req: AuthenticatedRequest, res: Response) => {
    const chatId = String(req.params.chatId);
    if (!db.chatExists(chatId)) {
      res.status(404).json({ error: 'Chat not found' });
      return;
    }
    const chat = db.getChatForUser(chatId, req.userId!);
    if (!chat) {
      res.status(403).json({ error: 'Forbidden: you are not a member of this chat.' });
      return;
    }
    res.json(chat);
  });

  router.patch('/chats/:chatId', (req: AuthenticatedRequest, res: Response) => {
    const chatId = String(req.params.chatId);
    if (!db.chatExists(chatId)) {
      res.status(404).json({ error: 'Chat not found' });
      return;
    }
    if (!db.isChatMember(chatId, req.userId!)) {
      res.status(403).json({ error: 'Forbidden: you are not a member of this chat.' });
      return;
    }
    res.json(db.updateChatForUser(chatId, req.userId!, req.body ?? {}));
  });

  router.post('/chats/:chatId/announcements', (req: AuthenticatedRequest, res: Response) => {
    const chatId = String(req.params.chatId);
    const body = String(req.body?.body ?? '').trim();
    if (!body) {
      res.status(400).json({ error: 'body is required' });
      return;
    }
    if (!db.chatExists(chatId)) {
      res.status(404).json({ error: 'Chat not found' });
      return;
    }
    if (!db.isChatMember(chatId, req.userId!)) {
      res.status(403).json({ error: 'Forbidden: you are not a member of this chat.' });
      return;
    }
    res.status(201).json(db.addGroupAnnouncement(chatId, req.userId!, body));
  });

  router.patch('/chats/:chatId/disappearing', (req: AuthenticatedRequest, res: Response) => {
    const chatId = String(req.params.chatId);
    if (!db.chatExists(chatId)) {
      res.status(404).json({ error: 'Chat not found' });
      return;
    }
    if (!db.isChatMember(chatId, req.userId!)) {
      res.status(403).json({ error: 'Forbidden: you are not a member of this chat.' });
      return;
    }
    const seconds = Number(req.body?.disappearingSeconds ?? 0);
    res.json(db.updateChatForUser(chatId, req.userId!, { disappearingSeconds: Math.max(0, seconds) }));
  });

  router.delete('/chats/:chatId', (req: AuthenticatedRequest, res: Response) => {
    const chatId = String(req.params.chatId);
    if (!db.chatExists(chatId)) {
      res.status(404).json({ error: 'Chat not found' });
      return;
    }
    if (!db.isChatMember(chatId, req.userId!)) {
      res.status(403).json({ error: 'Forbidden: you are not a member of this chat.' });
      return;
    }
    db.deleteChatForUser(chatId, req.userId!);
    res.json({ ok: true });
  });

  router.get('/chats/:chatId/messages', (req: AuthenticatedRequest, res: Response) => {
    const chatId = String(req.params.chatId);
    if (!db.chatExists(chatId)) {
      res.status(404).json({ error: 'Chat not found' });
      return;
    }
    if (!db.isChatMember(chatId, req.userId!)) {
      res.status(403).json({ error: 'Forbidden: you are not a member of this chat.' });
      return;
    }
    res.json(db.listMessages(chatId, req.userId!));
  });

  router.post('/chats/:chatId/messages', (req: AuthenticatedRequest, res: Response) => {
    const chatId = String(req.params.chatId);
    if (!db.chatExists(chatId)) {
      res.status(404).json({ error: 'Chat not found' });
      return;
    }
    if (!db.isChatMember(chatId, req.userId!)) {
      res.status(403).json({ error: 'Forbidden: you are not a member of this chat.' });
      return;
    }

    const {
      type,
      attachmentType,
      body,
      replyToId,
      replyPrivately,
      formatting,
      viewOnce,
      scheduledFor,
      forwarded,
      location,
      contactCard,
      language,
      metadata,
    } = req.body ?? {};
    const msgBody = typeof body === 'string' ? body : '';
    if (!msgBody.trim() && !metadata?.attachment && !metadata?.voice) {
      res.status(400).json({ error: 'body is required' });
      return;
    }

    const msg = db.createMessage({
      chatId,
      senderId: req.userId!,
      type,
      attachmentType,
      body: msgBody.trim() || (type === 'image' ? 'Image' : type === 'voice' ? 'Voice note' : 'Attachment'),
      replyToId,
      replyPrivately,
      formatting,
      viewOnce,
      scheduledFor,
      forwarded,
      location,
      contactCard,
      language,
      metadata,
    });

    // Emit strictly to members in chat:<chatId>
    io.to(`chat:${chatId}`).emit('message:receive', msg);
    io.to(`chat:${chatId}`).emit('message:send', msg);
    res.status(201).json(msg);
  });

  router.patch('/messages/:messageId', (req: AuthenticatedRequest, res: Response) => {
    const messageId = String(req.params.messageId);
    const existing = db.getMessage(messageId, req.userId!);
    if (!existing) {
      res.status(404).json({ error: 'Message not found' });
      return;
    }
    if (!db.isChatMember(existing.chatId, req.userId!)) {
      res.status(403).json({ error: 'Forbidden: you are not a member of this chat.' });
      return;
    }

    const { body, text, pinned, starred, viewOnceOpened, language } = req.body ?? {};
    const newBody = typeof body === 'string' ? body : typeof text === 'string' ? text : undefined;

    try {
      let updated = existing;
      if (newBody !== undefined && newBody.trim()) {
        updated = db.editMessage(messageId, req.userId!, newBody.trim())!;
        io.to(`chat:${updated.chatId}`).emit('message:edit', {
          chatId: updated.chatId,
          messageId: updated.id,
          body: updated.body,
          userId: req.userId!,
          editedAt: updated.editedAt,
          message: updated,
        });
      }
      if (pinned !== undefined || starred !== undefined || viewOnceOpened !== undefined || language !== undefined) {
        updated = db.patchMessageFlags(messageId, req.userId!, { pinned, starred, viewOnceOpened, language })!;
      }
      res.json(updated);
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.delete('/messages/:messageId', (req: AuthenticatedRequest, res: Response) => {
    const messageId = String(req.params.messageId);
    const existing = db.getMessage(messageId, req.userId!);
    if (!existing) {
      res.status(404).json({ error: 'Message not found' });
      return;
    }
    if (!db.isChatMember(existing.chatId, req.userId!)) {
      res.status(403).json({ error: 'Forbidden: you are not a member of this chat.' });
      return;
    }
    const forEveryone = Boolean(req.body?.forEveryone);
    const result = db.deleteMessageForUser(messageId, req.userId!, forEveryone);
    if (result.recalled) {
      io.to(`chat:${result.recalled.chatId}`).emit('message:recall', {
        chatId: result.recalled.chatId,
        messageId: result.recalled.id,
        userId: req.userId!,
        message: result.recalled,
      });
    }
    res.json({ ok: result.ok, recalled: result.recalled });
  });

  router.post('/messages/:messageId/react', (req: AuthenticatedRequest, res: Response) => {
    const messageId = String(req.params.messageId);
    const existing = db.getMessage(messageId, req.userId!);
    if (!existing) {
      res.status(404).json({ error: 'Message not found' });
      return;
    }
    if (!db.isChatMember(existing.chatId, req.userId!)) {
      res.status(403).json({ error: 'Forbidden: you are not a member of this chat.' });
      return;
    }
    const emoji = String(req.body?.emoji ?? '').trim();
    if (!emoji) {
      res.status(400).json({ error: 'emoji is required' });
      return;
    }
    const updated = db.toggleReaction(messageId, emoji, req.userId!)!;
    io.to(`chat:${updated.chatId}`).emit('message:react', {
      chatId: updated.chatId,
      messageId: updated.id,
      emoji,
      userId: req.userId!,
      message: updated,
    });
    res.json(updated);
  });

  router.post('/chats/:chatId/read', (req: AuthenticatedRequest, res: Response) => {
    const chatId = String(req.params.chatId);
    if (!db.chatExists(chatId)) {
      res.status(404).json({ error: 'Chat not found' });
      return;
    }
    if (!db.isChatMember(chatId, req.userId!)) {
      res.status(403).json({ error: 'Forbidden: you are not a member of this chat.' });
      return;
    }
    const ids: string[] = Array.isArray(req.body?.messageIds)
      ? req.body.messageIds.map(String)
      : db.listMessages(chatId, req.userId!).map((m) => m.id);
    const updatedIds = db.markMessagesRead(chatId, ids, req.userId!);
    if (updatedIds.length > 0) {
      io.to(`chat:${chatId}`).emit('message:read', { chatId, messageIds: updatedIds, userId: req.userId! });
    }
    res.json({ ok: true, chatId, count: updatedIds.length, messageIds: updatedIds });
  });

  router.post('/messages/:messageId/recall', (req: AuthenticatedRequest, res: Response) => {
    const messageId = String(req.params.messageId);
    const existing = db.getMessage(messageId, req.userId!);
    if (!existing) {
      res.status(404).json({ error: 'Message not found' });
      return;
    }
    if (!db.isChatMember(existing.chatId, req.userId!)) {
      res.status(403).json({ error: 'Forbidden: you are not a member of this chat.' });
      return;
    }
    try {
      const updated = db.recallMessage(messageId, req.userId!)!;
      io.to(`chat:${updated.chatId}`).emit('message:recall', {
        chatId: updated.chatId,
        messageId: updated.id,
        userId: req.userId!,
        message: updated,
      });
      res.json(updated);
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: (err as Error).message });
    }
  });

  const handlePollVote = (req: AuthenticatedRequest, res: Response) => {
    const messageId = String(req.params.messageId);
    const existing = db.getMessage(messageId, req.userId!);
    if (!existing) {
      res.status(404).json({ error: 'Poll message not found' });
      return;
    }
    if (!db.isChatMember(existing.chatId, req.userId!)) {
      res.status(403).json({ error: 'Forbidden: you are not a member of this chat.' });
      return;
    }
    const optionId = String(req.body?.optionId ?? '').trim();
    if (!optionId) {
      res.status(400).json({ error: 'optionId is required' });
      return;
    }
    const updated = db.votePoll(messageId, optionId, req.userId!);
    if (!updated) {
      res.status(404).json({ error: 'Poll message not found' });
      return;
    }
    io.to(`chat:${updated.chatId}`).emit('message:receive', updated);
    io.to(`chat:${updated.chatId}`).emit('message:send', updated);
    res.json(updated);
  };

  router.post('/messages/:messageId/poll/vote', handlePollVote);
  router.post('/messages/:messageId/vote', handlePollVote);

  router.post('/broadcast', (req: AuthenticatedRequest, res: Response) => {
    const { chatIds, recipientIds, body, type, metadata } = req.body as BroadcastRequest;
    if (!body?.trim()) {
      res.status(400).json({ error: 'body is required' });
      return;
    }
    const targetChats = new Set<string>();
    if (Array.isArray(chatIds)) {
      for (const cid of chatIds) {
        if (db.isChatMember(cid, req.userId!)) targetChats.add(cid);
      }
    }
    if (Array.isArray(recipientIds)) {
      for (const uid of recipientIds) {
        if (uid !== req.userId! && db.getUserById(uid)) {
          const direct = db.getOrCreateDirectChat(req.userId!, uid);
          targetChats.add(direct.id);
        }
      }
    }
    if (targetChats.size === 0) {
      res.status(400).json({ error: 'At least one authorized chatId or recipientId is required' });
      return;
    }
    const sent = [];
    for (const chatId of targetChats) {
      const msg = db.createMessage({ chatId, senderId: req.userId!, type: type ?? 'text', body, metadata });
      io.to(`chat:${chatId}`).emit('message:receive', msg);
      io.to(`chat:${chatId}`).emit('message:send', msg);
      sent.push(msg);
    }
    res.status(201).json({ count: sent.length, messages: sent });
  });

  // ---------- Calls & Call Links ----------
  router.get('/calls', (req: AuthenticatedRequest, res: Response) => {
    res.json(db.listCallsForUser(req.userId!));
  });

  router.post('/calls', (req: AuthenticatedRequest, res: Response) => {
    const { id, chatId, peerId, calleeId, type, status, durationSec, isGroup, participantIds, quality } = req.body ?? {};
    const targetId = String(calleeId ?? peerId ?? '').trim();
    if (!targetId || !type) {
      res.status(400).json({ error: 'peerId/calleeId and type are required' });
      return;
    }
    const normalizedStatus =
      status === 'completed' || status === 'ended'
        ? 'ended'
        : status === 'answered'
          ? 'answered'
          : status === 'missed'
            ? 'missed'
            : status === 'rejected'
              ? 'rejected'
              : 'ringing';
    const callId = db.createOrUpdateCall({
      id: typeof id === 'string' ? id : undefined,
      chatId: typeof chatId === 'string' ? chatId : undefined,
      callerId: req.userId!,
      calleeId: targetId,
      type: type === 'video' ? 'video' : 'voice',
      status: normalizedStatus,
      durationSec: Number(durationSec ?? 0),
      isGroup: Boolean(isGroup),
      participantIds: Array.isArray(participantIds) ? participantIds : undefined,
      quality,
    });
    const record = db.listCallsForUser(req.userId!).find((c) => c.id === callId);
    res.status(201).json(record);
  });

  router.get('/call-links', (req: AuthenticatedRequest, res: Response) => {
    res.json(db.listCallLinks(req.userId!));
  });

  router.post('/call-links', (req: AuthenticatedRequest, res: Response) => {
    const { title, isVideo } = req.body ?? {};
    res.status(201).json(db.createCallLink(req.userId!, { title, isVideo }));
  });

  // ---------- Status Strip (24h TTL, self + contacts) ----------
  router.get('/statuses', (req: AuthenticatedRequest, res: Response) => {
    res.json(db.listStatusesForUser(req.userId!));
  });

  router.post('/statuses', (req: AuthenticatedRequest, res: Response) => {
    const { type, caption, mediaUrl, bgColor, audience } = req.body ?? {};
    if (!caption?.trim() && !mediaUrl) {
      res.status(400).json({ error: 'caption or mediaUrl is required' });
      return;
    }
    const statusItem = db.createStatus(req.userId!, {
      type,
      caption: String(caption ?? '').trim(),
      mediaUrl,
      bgColor,
      audience,
    });
    const recipients = [req.userId!, ...db.getContactUserIds(req.userId!)];
    for (const uid of recipients) {
      io.to(`user:${uid}`).emit('status:new', statusItem);
    }
    res.status(201).json(statusItem);
  });

  router.post('/statuses/:statusId/view', (req: AuthenticatedRequest, res: Response) => {
    const updated = db.markStatusViewed(String(req.params.statusId), req.userId!);
    if (!updated) {
      res.status(404).json({ error: 'Status not found' });
      return;
    }
    res.json(updated);
  });

  // ---------- Moments ----------
  router.get('/moments', (_req: AuthenticatedRequest, res: Response) => {
    res.json(db.listMoments());
  });

  router.post('/moments', (req: AuthenticatedRequest, res: Response) => {
    const { body, mediaUrls, locationLabel, hashtags, visibility } = req.body ?? {};
    if (!body?.trim()) {
      res.status(400).json({ error: 'body is required' });
      return;
    }
    const post = db.createMoment(req.userId!, { body, mediaUrls, locationLabel, hashtags, visibility });
    io.emit('moment:new', post);
    res.status(201).json(post);
  });

  router.post('/moments/:momentId/like', (req: AuthenticatedRequest, res: Response) => {
    const updated = db.toggleMomentLike(String(req.params.momentId), req.userId!);
    if (!updated) {
      res.status(404).json({ error: 'Moment not found' });
      return;
    }
    res.json(updated);
  });

  router.post('/moments/:momentId/comments', (req: AuthenticatedRequest, res: Response) => {
    const commentText = String(req.body?.body ?? req.body?.text ?? '').trim();
    if (!commentText) {
      res.status(400).json({ error: 'comment body is required' });
      return;
    }
    const updated = db.addMomentComment(
      String(req.params.momentId),
      req.userId!,
      commentText,
      req.body?.replyToUserId ? String(req.body.replyToUserId) : undefined,
    );
    if (!updated) {
      res.status(404).json({ error: 'Moment not found' });
      return;
    }
    res.status(201).json(updated);
  });

  // ---------- Social Extras & Catalog ----------
  router.get('/creators', (_req: AuthenticatedRequest, res: Response) => {
    res.json(db.listCreators());
  });

  router.post('/creators/:id/follow', (req: AuthenticatedRequest, res: Response) => {
    const updated = db.toggleFollowCreator(String(req.params.id));
    if (!updated) {
      res.status(404).json({ error: 'Creator not found' });
      return;
    }
    res.json(updated);
  });

  router.get('/short-videos', (_req: AuthenticatedRequest, res: Response) => {
    res.json(db.listShortVideos());
  });

  router.post('/short-videos/:id/like', (req: AuthenticatedRequest, res: Response) => {
    const updated = db.toggleShortVideoLike(String(req.params.id), req.userId!);
    if (!updated) {
      res.status(404).json({ error: 'Short video not found' });
      return;
    }
    res.json(updated);
  });

  router.post('/short-videos/:id/comments', (req: AuthenticatedRequest, res: Response) => {
    const body = String(req.body?.body ?? '').trim();
    if (!body) {
      res.status(400).json({ error: 'body is required' });
      return;
    }
    const updated = db.addShortVideoComment(String(req.params.id), req.userId!, body);
    if (!updated) {
      res.status(404).json({ error: 'Short video not found' });
      return;
    }
    res.status(201).json(updated);
  });

  router.get('/live-streams', (_req: AuthenticatedRequest, res: Response) => {
    res.json(db.listLiveStreams());
  });

  router.get('/reports', (req: AuthenticatedRequest, res: Response) => {
    res.json(db.listReports(req.userId!));
  });

  router.post('/reports', (req: AuthenticatedRequest, res: Response) => {
    const { targetType, targetId, reason, details } = req.body ?? {};
    if (!targetType || !targetId || !reason?.trim()) {
      res.status(400).json({ error: 'targetType, targetId, and reason are required' });
      return;
    }
    res.status(201).json(
      db.createReport(req.userId!, {
        targetType: targetType as ReportTargetType,
        targetId: String(targetId),
        reason: String(reason),
        details: details ? String(details) : undefined,
      }),
    );
  });

  router.get('/stickers', (_req: AuthenticatedRequest, res: Response) => {
    res.json(db.listStickerPacks());
  });

  router.get('/gifs', (req: AuthenticatedRequest, res: Response) => {
    res.json(db.listGifs(String(req.query.q ?? '')));
  });

  router.get('/wallpapers', (_req: AuthenticatedRequest, res: Response) => {
    res.json(db.listWallpapers());
  });

  router.get('/themes', (_req: AuthenticatedRequest, res: Response) => {
    res.json(db.listThemes());
  });

  router.get('/official-accounts', (_req: AuthenticatedRequest, res: Response) => {
    res.json(db.listOfficialAccounts());
  });

  router.post('/official-accounts/:id/follow', (req: AuthenticatedRequest, res: Response) => {
    const updated = db.toggleFollowOfficialAccount(String(req.params.id));
    if (!updated) {
      res.status(404).json({ error: 'Official account not found' });
      return;
    }
    res.json(updated);
  });

  router.get('/mini-programs', (_req: AuthenticatedRequest, res: Response) => {
    res.json(db.listMiniPrograms());
  });

  router.get('/mini-games', (_req: AuthenticatedRequest, res: Response) => {
    res.json(db.listMiniGames());
  });

  router.get('/business', (_req: AuthenticatedRequest, res: Response) => {
    res.json(db.listBusinessProfiles());
  });

  router.patch('/business/:id', (req: AuthenticatedRequest, res: Response) => {
    const updated = db.updateBusinessProfile(String(req.params.id), req.body ?? {});
    if (!updated) {
      res.status(404).json({ error: 'Business profile not found' });
      return;
    }
    res.json(updated);
  });

  router.get('/products', (_req: AuthenticatedRequest, res: Response) => {
    res.json(db.listProducts());
  });

  router.post('/products', (req: AuthenticatedRequest, res: Response) => {
    const { businessId, name, sku, description, priceLabel, category, imageUrl, inStock, tags } = req.body ?? {};
    if (!name || !category) {
      res.status(400).json({ error: 'name and category are required' });
      return;
    }
    res.status(201).json(
      db.createProduct({
        businessId: businessId || 'biz_vela_studio',
        name,
        sku,
        description: description || '',
        priceLabel: priceLabel || 'Catalog Inquiry',
        category,
        imageUrl: imageUrl || '',
        inStock: inStock !== false,
        tags: Array.isArray(tags) ? tags : [],
      }),
    );
  });

  router.delete('/products/:id', (req: AuthenticatedRequest, res: Response) => {
    const ok = db.deleteProduct(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json({ ok: true });
  });

  router.get('/coupons', (_req: AuthenticatedRequest, res: Response) => {
    res.json(db.listCoupons());
  });

  router.post('/coupons/:id/claim', (req: AuthenticatedRequest, res: Response) => {
    const updated = db.claimCoupon(String(req.params.id));
    if (!updated) {
      res.status(404).json({ error: 'Coupon not found' });
      return;
    }
    res.json(updated);
  });

  router.get('/appointments', (_req: AuthenticatedRequest, res: Response) => {
    res.json(db.listAppointments());
  });

  router.post('/appointments', (req: AuthenticatedRequest, res: Response) => {
    const { serviceName, providerName, category, date, timeSlot, notes } = req.body ?? {};
    if (!serviceName || !date || !timeSlot) {
      res.status(400).json({ error: 'serviceName, date, and timeSlot are required' });
      return;
    }
    res.status(201).json(
      db.createAppointment({
        serviceName: String(serviceName),
        providerName: String(providerName || 'Vela Partner'),
        category: String(category || 'Consultation'),
        date: String(date),
        timeSlot: String(timeSlot),
        notes: notes ? String(notes) : undefined,
      }),
    );
  });

  router.get('/travel-services', (_req: AuthenticatedRequest, res: Response) => {
    res.json(db.listTravelServices());
  });

  router.get('/public-services', (_req: AuthenticatedRequest, res: Response) => {
    res.json(db.listPublicServices());
  });

  router.get('/quick-replies', (_req: AuthenticatedRequest, res: Response) => {
    res.json(db.listQuickReplies());
  });

  router.post('/quick-replies', (req: AuthenticatedRequest, res: Response) => {
    const { shortcut, title, body, category } = req.body ?? {};
    if (!shortcut || !body) {
      res.status(400).json({ error: 'shortcut and body are required' });
      return;
    }
    try {
      res.status(201).json(db.createQuickReply({ shortcut, title: title || shortcut, body, category: category || 'General' }));
    } catch (err) {
      res.status(409).json({ error: (err as Error).message });
    }
  });

  // ---------- Integrated Search (Auth-scoped) ----------
  router.get('/search', (req: AuthenticatedRequest, res: Response) => {
    res.json(db.integratedSearchForUser(req.userId!, String(req.query.q ?? '')));
  });

  // ---------- Real Persisted Sessions & Security Settings ----------
  router.get('/sessions', (req: AuthenticatedRequest, res: Response) => {
    res.json(db.listUserSessions(req.userId!, req.authToken));
  });

  router.delete('/sessions/:tokenOrId', (req: AuthenticatedRequest, res: Response) => {
    const ok = db.revokeSessionByToken(String(req.params.tokenOrId), req.userId!);
    if (!ok) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    res.json({ ok: true });
  });

  router.get('/settings/security', (req: AuthenticatedRequest, res: Response) => {
    res.json(db.getUserSecuritySettings(req.userId!));
  });

  router.patch('/settings/security', (req: AuthenticatedRequest, res: Response) => {
    res.json(db.updateUserSecuritySettings(req.userId!, req.body ?? {}));
  });

  router.get('/settings/notifications', (req: AuthenticatedRequest, res: Response) => {
    res.json(db.getUserNotificationSettings(req.userId!));
  });

  router.patch('/settings/notifications', (req: AuthenticatedRequest, res: Response) => {
    res.json(db.updateUserNotificationSettings(req.userId!, req.body ?? {}));
  });

  router.get('/backup/export', (req: AuthenticatedRequest, res: Response) => {
    res.json(db.exportBackupForUser(req.userId!));
  });

  router.post('/backup/restore', (req: AuthenticatedRequest, res: Response) => {
    const payload = req.body ?? {};
    if (payload.securitySettings) db.updateUserSecuritySettings(req.userId!, payload.securitySettings);
    if (payload.notificationSettings) db.updateUserNotificationSettings(req.userId!, payload.notificationSettings);
    res.json({ ok: true, restored: { settings: 1 } });
  });

  return router;
}

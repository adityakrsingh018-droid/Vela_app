import { Router, type NextFunction, type Request, type Response } from 'express';
import { AuthError, type StoredAuthSession, type VelaDatabase } from '../db/database.js';
import type { User } from '@vela/shared';

export interface AuthenticatedRequest extends Request {
  userId?: string;
  authUser?: User;
  authToken?: string;
  authSession?: StoredAuthSession;
}

export function extractBearerToken(req: Request): string {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return '';
}

export function createRequireAuth(db: VelaDatabase) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ ok: false, error: 'Authentication required. Please sign in.' });
      return;
    }
    const validated = db.validateSession(token);
    if (!validated) {
      res.status(401).json({ ok: false, error: 'Session expired or revoked. Please sign in again.' });
      return;
    }
    req.userId = validated.user.id;
    req.authUser = validated.user;
    req.authToken = token;
    req.authSession = validated.session;
    next();
  };
}

export function createAuthRouter(db: VelaDatabase): Router {
  const router = Router();
  const requireAuth = createRequireAuth(db);

  // Register a real multi-user account persisted in SQLite
  router.post('/register', (req: Request, res: Response) => {
    const { displayName, handle, password, phone, email, bio, avatarColor, deviceLabel } = req.body ?? {};
    if (typeof displayName !== 'string' || typeof handle !== 'string' || typeof password !== 'string') {
      res.status(400).json({ ok: false, error: 'displayName, handle, and password are required.' });
      return;
    }
    try {
      const result = db.registerUser({
        displayName,
        handle,
        password,
        phone: typeof phone === 'string' ? phone : undefined,
        email: typeof email === 'string' ? email : undefined,
        bio: typeof bio === 'string' ? bio : undefined,
        avatarColor: typeof avatarColor === 'string' ? avatarColor : undefined,
        deviceLabel: typeof deviceLabel === 'string' && deviceLabel.trim() ? deviceLabel.trim() : 'Vela Web',
        userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
      });
      res.status(201).json({
        ok: true,
        token: result.token,
        user: result.user,
        session: {
          id: result.session.id,
          userId: result.session.userId,
          deviceLabel: result.session.deviceLabel,
          createdAt: result.session.createdAt,
          lastActiveAt: result.session.lastActiveAt,
          current: true,
        },
      });
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.status).json({ ok: false, error: err.message });
        return;
      }
      res.status(500).json({ ok: false, error: (err as Error).message || 'Registration failed.' });
    }
  });

  // Login with phone, email, or @handle + real scrypt password verification
  router.post('/login', (req: Request, res: Response) => {
    const { identifier, password, deviceLabel } = req.body ?? {};
    if (typeof identifier !== 'string' || typeof password !== 'string') {
      res.status(400).json({ ok: false, error: 'identifier and password are required.' });
      return;
    }
    try {
      const result = db.loginUser({
        identifier,
        password,
        deviceLabel: typeof deviceLabel === 'string' && deviceLabel.trim() ? deviceLabel.trim() : 'Vela Web',
        userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
      });
      res.json({
        ok: true,
        token: result.token,
        user: result.user,
        session: {
          id: result.session.id,
          userId: result.session.userId,
          deviceLabel: result.session.deviceLabel,
          createdAt: result.session.createdAt,
          lastActiveAt: result.session.lastActiveAt,
          current: true,
        },
      });
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.status).json({ ok: false, error: err.message });
        return;
      }
      res.status(500).json({ ok: false, error: (err as Error).message || 'Login failed.' });
    }
  });

  // Validate current Bearer token against persisted auth_sessions
  router.get('/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({
      ok: true,
      authenticated: true,
      user: req.authUser,
      session: {
        id: req.authSession!.id,
        userId: req.authSession!.userId,
        deviceLabel: req.authSession!.deviceLabel,
        createdAt: req.authSession!.createdAt,
        lastActiveAt: req.authSession!.lastActiveAt,
        current: true,
      },
    });
  });

  // Revoke current session in SQLite
  router.post('/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      db.revokeSessionByToken(token);
    }
    res.json({ ok: true });
  });

  // Public: create QR login challenge for a new browser/device
  router.post('/qr/create', (_req: Request, res: Response) => {
    const record = db.createQrLoginSession();
    res.json({
      ok: true,
      id: record.id,
      sessionId: record.id,
      qrPayload: record.qrPayload,
      status: record.status,
      expiresAt: record.expiresAt,
      expiresInSec: Math.max(0, Math.round((Date.parse(record.expiresAt) - Date.now()) / 1000)),
    });
  });

  // Public: poll QR login challenge status (only returns token AFTER an authenticated session approves!)
  router.get('/qr/status/:id', (req: Request, res: Response) => {
    const status = db.getQrLoginStatus(String(req.params.id));
    if (status.status === 'expired' && !status.id) {
      res.status(404).json({ ok: false, status: 'expired', error: 'QR login code not found or expired.' });
      return;
    }
    res.json({
      ok: true,
      ...status,
    });
  });

  // PROTECTED: ONLY an already-authenticated session can approve a QR login!
  router.post('/qr/approve', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rawId = String(req.body?.id ?? req.body?.sessionId ?? req.body?.qrPayload ?? '').trim();
    if (!rawId) {
      res.status(400).json({ ok: false, error: 'QR login id or payload is required.' });
      return;
    }
    try {
      const deviceLabel = String(req.body?.deviceLabel ?? 'Vela Web (QR Linked)').trim();
      const record = db.approveQrLoginSession(rawId, req.userId!, deviceLabel);
      res.json({
        ok: true,
        approved: true,
        id: record.id,
        status: record.status,
      });
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.status).json({ ok: false, error: err.message });
        return;
      }
      res.status(500).json({ ok: false, error: (err as Error).message || 'Failed to approve QR login.' });
    }
  });

  return router;
}

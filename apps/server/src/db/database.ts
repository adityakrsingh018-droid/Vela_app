import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  Appointment,
  AttachmentType,
  AuthSessionInfo,
  BackupPayload,
  BusinessProfile,
  CallLink,
  CallRecord,
  Chat,
  Community,
  Contact,
  ContactCardData,
  ContactRequest,
  ContentReport,
  Coupon,
  CreatorProfile,
  GifItem,
  GroupAnnouncement,
  IntegratedSearchResult,
  LinkedDeviceSession,
  LiveStream,
  LocationData,
  Message,
  MessageMetadata,
  MessageType,
  MiniGameMeta,
  MiniProgramMeta,
  MomentComment,
  MomentPost,
  NotificationSettings,
  OfficialAccount,
  PresenceStatus,
  PrivacyVisibility,
  ProductItem,
  PublicService,
  QuickReply,
  Reaction,
  ReportTargetType,
  SecuritySettings,
  ShortVideo,
  ShortVideoComment,
  SpamWarningData,
  StatusItem,
  StickerPack,
  ThemeOption,
  TravelService,
  User,
  WallpaperOption,
} from '@vela/shared';
import {
  seedBusinessProfiles,
  seedCoupons,
  seedCreators,
  seedGifs,
  seedLiveStreams,
  seedMiniGames,
  seedMiniPrograms,
  seedNotificationSettings,
  seedOfficialAccounts,
  seedProducts,
  seedPublicServices,
  seedQuickReplies,
  seedSecuritySettings,
  seedShortVideos,
  seedStickerPacks,
  seedThemes,
  seedTravelServices,
  seedWallpapers,
} from './seed.js';

export const VELA_AI_USER_ID = 'u_vela_ai';

function genId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(password, salt, keyBuf.length);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function normalizeHandle(handle: string): string {
  return handle
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
}

export function buildInitialsAvatar(displayName: string, color = '#1E3A8A'): string {
  const initials =
    displayName
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((s) => s[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'VL';
  const safeColor = /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : '#1E3A8A';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" rx="36" fill="${safeColor}"/><text x="64" y="77" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="44" font-weight="700" fill="#FFFFFF">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function detectSpamWarning(body: string): SpamWarningData | undefined {
  const urls = body.match(/https?:\/\/[^\s]+/gi) ?? [];
  const suspiciousPatterns = [/free-gift/i, /bit\.ly/i, /tinyurl/i, /claim-prize/i, /urgent-verify/i, /phish/i];
  const suspiciousUrls = urls.filter((u) => suspiciousPatterns.some((p) => p.test(u)));
  if (suspiciousUrls.length > 0) {
    return {
      flagged: true,
      reason: 'Contains a potentially suspicious or shortened link.',
      suspiciousUrls,
    };
  }
  return undefined;
}

export function detectSimpleLanguage(text: string): { language: string; code: string; confidence: number } {
  if (/[\u4e00-\u9fff]/.test(text)) return { language: 'Chinese', code: 'zh', confidence: 0.94 };
  if (/[\u3040-\u30ff]/.test(text)) return { language: 'Japanese', code: 'ja', confidence: 0.94 };
  if (/[\uac00-\ud7af]/.test(text)) return { language: 'Korean', code: 'ko', confidence: 0.94 };
  if (/[\u0600-\u06ff]/.test(text)) return { language: 'Arabic', code: 'ar', confidence: 0.92 };
  if (/\b(hola|gracias|buenos|cómo|amigo)\b/i.test(text)) return { language: 'Spanish', code: 'es', confidence: 0.88 };
  if (/\b(bonjour|merci|salut|ça va|comment)\b/i.test(text)) return { language: 'French', code: 'fr', confidence: 0.88 };
  if (/\b(hallo|danke|guten|wie geht)\b/i.test(text)) return { language: 'German', code: 'de', confidence: 0.87 };
  return { language: 'English', code: 'en', confidence: 0.91 };
}

export class AuthError extends Error {
  public readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export interface StoredAuthSession extends AuthSessionInfo {
  token: string;
}

export interface QrLoginSessionRecord {
  id: string;
  qrPayload: string;
  status: 'pending' | 'approved' | 'expired';
  approvedByUserId?: string | null;
  issuedToken?: string | null;
  expiresAt: string;
  createdAt: string;
}

export class VelaDatabase {
  public readonly db: DatabaseSync;
  public readonly mode: 'sqlite' | 'postgres';

  constructor(sqlitePath: string, mode: 'sqlite' | 'postgres' = 'sqlite') {
    this.mode = mode;
    if (sqlitePath !== ':memory:') {
      fs.mkdirSync(path.dirname(sqlitePath), { recursive: true });
    }
    this.db = new DatabaseSync(sqlitePath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
    this.seedCatalogIfEmpty();
  }

  close(): void {
    this.db.close();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        handle TEXT UNIQUE NOT NULL,
        phone TEXT UNIQUE,
        email TEXT UNIQUE,
        password_hash TEXT NOT NULL,
        bio TEXT NOT NULL DEFAULT '',
        status_message TEXT,
        avatar_color TEXT NOT NULL DEFAULT '#1E3A8A',
        avatar_url TEXT NOT NULL,
        cover_url TEXT,
        qr_code TEXT UNIQUE NOT NULL,
        is_ai INTEGER NOT NULL DEFAULT 0,
        verified INTEGER NOT NULL DEFAULT 0,
        online INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'offline',
        last_seen_at TEXT NOT NULL,
        privacy_json TEXT NOT NULL DEFAULT '{}',
        security_json TEXT NOT NULL DEFAULT '{}',
        notification_json TEXT NOT NULL DEFAULT '{}',
        account_deleted INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS auth_sessions (
        token TEXT PRIMARY KEY,
        id TEXT UNIQUE NOT NULL,
        user_id TEXT NOT NULL,
        device_label TEXT NOT NULL DEFAULT 'Vela Web',
        user_agent TEXT,
        created_at TEXT NOT NULL,
        last_active_at TEXT NOT NULL,
        revoked_at TEXT,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id);

      CREATE TABLE IF NOT EXISTS qr_login_sessions (
        id TEXT PRIMARY KEY,
        qr_payload TEXT UNIQUE NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        approved_by_user_id TEXT,
        issued_token TEXT,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS contacts (
        owner_id TEXT NOT NULL,
        contact_user_id TEXT NOT NULL,
        nickname TEXT,
        note TEXT,
        tags_json TEXT NOT NULL DEFAULT '[]',
        pinned INTEGER NOT NULL DEFAULT 0,
        favorite INTEGER NOT NULL DEFAULT 0,
        blocked INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        PRIMARY KEY (owner_id, contact_user_id),
        FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (contact_user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS contact_requests (
        id TEXT PRIMARY KEY,
        from_user_id TEXT NOT NULL,
        to_user_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        message TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (to_user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_contact_req_to ON contact_requests(to_user_id, status);
      CREATE INDEX IF NOT EXISTS idx_contact_req_from ON contact_requests(from_user_id, status);

      CREATE TABLE IF NOT EXISTS chats (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        avatar_url TEXT NOT NULL,
        description TEXT,
        disappearing_seconds INTEGER NOT NULL DEFAULT 0,
        community_id TEXT,
        announcements_json TEXT NOT NULL DEFAULT '[]',
        invite_code TEXT,
        share_history INTEGER NOT NULL DEFAULT 1,
        theme_id TEXT,
        last_message_preview TEXT,
        last_message_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS chat_members (
        chat_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'member',
        pinned INTEGER NOT NULL DEFAULT 0,
        archived INTEGER NOT NULL DEFAULT 0,
        muted INTEGER NOT NULL DEFAULT 0,
        favorite INTEGER NOT NULL DEFAULT 0,
        unread_count INTEGER NOT NULL DEFAULT 0,
        unread_reminder_at TEXT,
        last_read_at TEXT,
        labels_json TEXT NOT NULL DEFAULT '[]',
        list_name TEXT,
        custom_list_ids_json TEXT NOT NULL DEFAULT '[]',
        draft TEXT,
        wallpaper TEXT,
        joined_at TEXT NOT NULL,
        PRIMARY KEY (chat_id, user_id),
        FOREIGN KEY (chat_id) REFERENCES chats(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_chat_members_user ON chat_members(user_id);

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        chat_id TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'text',
        attachment_type TEXT,
        body TEXT NOT NULL,
        reply_to_id TEXT,
        reply_privately INTEGER NOT NULL DEFAULT 0,
        formatting TEXT,
        metadata_json TEXT,
        reactions_json TEXT NOT NULL DEFAULT '[]',
        delivered_to_json TEXT NOT NULL DEFAULT '[]',
        read_by_json TEXT NOT NULL DEFAULT '[]',
        edited_at TEXT,
        recalled_at TEXT,
        deleted_for_json TEXT NOT NULL DEFAULT '[]',
        pinned INTEGER NOT NULL DEFAULT 0,
        starred_by_json TEXT NOT NULL DEFAULT '[]',
        forwarded INTEGER NOT NULL DEFAULT 0,
        view_once INTEGER NOT NULL DEFAULT 0,
        view_once_opened INTEGER NOT NULL DEFAULT 0,
        scheduled_for TEXT,
        expires_at TEXT,
        location_json TEXT,
        contact_card_json TEXT,
        spam_warning_json TEXT,
        language TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (chat_id) REFERENCES chats(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_messages_chat_id ON messages(chat_id, created_at);

      CREATE TABLE IF NOT EXISTS communities (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        avatar_url TEXT NOT NULL,
        banner_url TEXT,
        owner_id TEXT NOT NULL,
        member_ids_json TEXT NOT NULL,
        chat_ids_json TEXT NOT NULL,
        verified INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS statuses (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        type TEXT NOT NULL,
        caption TEXT NOT NULL,
        media_url TEXT,
        bg_color TEXT,
        audience TEXT NOT NULL DEFAULT 'contacts',
        viewed_by_json TEXT NOT NULL DEFAULT '[]',
        reactions_json TEXT NOT NULL DEFAULT '[]',
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS moments (
        id TEXT PRIMARY KEY,
        author_id TEXT NOT NULL,
        body TEXT NOT NULL,
        media_urls_json TEXT NOT NULL DEFAULT '[]',
        location_label TEXT,
        hashtags_json TEXT NOT NULL DEFAULT '[]',
        liked_by_json TEXT NOT NULL DEFAULT '[]',
        reactions_json TEXT NOT NULL DEFAULT '[]',
        reposts INTEGER NOT NULL DEFAULT 0,
        visibility TEXT NOT NULL DEFAULT 'contacts',
        created_at TEXT NOT NULL,
        FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS moment_comments (
        id TEXT PRIMARY KEY,
        moment_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        body TEXT NOT NULL,
        reply_to_user_id TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (moment_id) REFERENCES moments(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS calls (
        id TEXT PRIMARY KEY,
        chat_id TEXT,
        caller_id TEXT NOT NULL,
        callee_id TEXT,
        type TEXT NOT NULL,
        status TEXT NOT NULL,
        duration_sec INTEGER NOT NULL DEFAULT 0,
        is_group INTEGER NOT NULL DEFAULT 0,
        participant_ids_json TEXT NOT NULL DEFAULT '[]',
        quality TEXT NOT NULL DEFAULT 'auto',
        started_at TEXT NOT NULL,
        ended_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_calls_caller ON calls(caller_id, started_at);
      CREATE INDEX IF NOT EXISTS idx_calls_callee ON calls(callee_id, started_at);

      CREATE TABLE IF NOT EXISTS call_links (
        id TEXT PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        url TEXT NOT NULL,
        title TEXT NOT NULL,
        is_video INTEGER NOT NULL DEFAULT 1,
        created_by TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1,
        expires_at TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS creators (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        handle TEXT UNIQUE NOT NULL,
        display_name TEXT NOT NULL,
        avatar_url TEXT NOT NULL,
        bio TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL,
        followers INTEGER NOT NULL DEFAULT 0,
        following INTEGER NOT NULL DEFAULT 0,
        verified INTEGER NOT NULL DEFAULT 0,
        live INTEGER NOT NULL DEFAULT 0,
        total_views INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS short_videos (
        id TEXT PRIMARY KEY,
        creator_id TEXT NOT NULL,
        title TEXT NOT NULL,
        caption TEXT NOT NULL,
        cover_url TEXT NOT NULL,
        video_url TEXT,
        duration_sec INTEGER NOT NULL DEFAULT 30,
        hashtags_json TEXT NOT NULL DEFAULT '[]',
        liked_by_json TEXT NOT NULL DEFAULT '[]',
        views INTEGER NOT NULL DEFAULT 0,
        reposts INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS short_video_comments (
        id TEXT PRIMARY KEY,
        video_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        body TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (video_id) REFERENCES short_videos(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS live_streams (
        id TEXT PRIMARY KEY,
        creator_id TEXT NOT NULL,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        cover_url TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1,
        viewers INTEGER NOT NULL DEFAULT 0,
        tags_json TEXT NOT NULL DEFAULT '[]',
        started_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS reports (
        id TEXT PRIMARY KEY,
        target_type TEXT NOT NULL,
        target_id TEXT NOT NULL,
        reason TEXT NOT NULL,
        details TEXT,
        reporter_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'submitted',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sticker_packs (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        author TEXT NOT NULL,
        icon TEXT NOT NULL,
        is_animated INTEGER NOT NULL DEFAULT 0,
        installed INTEGER NOT NULL DEFAULT 1,
        favorite INTEGER NOT NULL DEFAULT 0,
        stickers_json TEXT NOT NULL DEFAULT '[]'
      );

      CREATE TABLE IF NOT EXISTS gifs (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        tags_json TEXT NOT NULL DEFAULT '[]',
        preview_url TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS wallpapers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        preview_css TEXT NOT NULL,
        is_dark INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS themes (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        mode TEXT NOT NULL,
        primary_hex TEXT NOT NULL,
        accent_hex TEXT NOT NULL,
        surface_css TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS official_accounts (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        handle TEXT UNIQUE NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL,
        avatar_url TEXT NOT NULL,
        banner_url TEXT,
        verified INTEGER NOT NULL DEFAULT 0,
        follower_count INTEGER NOT NULL DEFAULT 0,
        following INTEGER NOT NULL DEFAULT 0,
        notifications_enabled INTEGER NOT NULL DEFAULT 0,
        latest_posts_json TEXT NOT NULL DEFAULT '[]'
      );

      CREATE TABLE IF NOT EXISTS mini_programs (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL,
        icon TEXT NOT NULL,
        accent_color TEXT NOT NULL,
        url TEXT NOT NULL,
        pinned INTEGER NOT NULL DEFAULT 0,
        rating REAL NOT NULL DEFAULT 4.8,
        active_users_label TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS mini_games (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL,
        icon TEXT NOT NULL,
        accent_color TEXT NOT NULL,
        rating REAL NOT NULL DEFAULT 4.8,
        players_label TEXT NOT NULL,
        playable_key TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS business_profiles (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        handle TEXT UNIQUE NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL,
        address TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT NOT NULL,
        website TEXT,
        hours TEXT NOT NULL,
        avatar_url TEXT NOT NULL,
        verified INTEGER NOT NULL DEFAULT 0,
        auto_greeting_json TEXT NOT NULL,
        away_message_json TEXT NOT NULL,
        customer_labels_json TEXT NOT NULL DEFAULT '[]'
      );

      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        business_id TEXT NOT NULL,
        name TEXT NOT NULL,
        sku TEXT,
        description TEXT NOT NULL,
        price_label TEXT NOT NULL,
        category TEXT NOT NULL,
        image_url TEXT NOT NULL,
        in_stock INTEGER NOT NULL DEFAULT 1,
        inquiry_count INTEGER NOT NULL DEFAULT 0,
        tags_json TEXT NOT NULL DEFAULT '[]'
      );

      CREATE TABLE IF NOT EXISTS coupons (
        id TEXT PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        business_name TEXT NOT NULL,
        discount_label TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        claimed INTEGER NOT NULL DEFAULT 0,
        redeemed INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS appointments (
        id TEXT PRIMARY KEY,
        service_name TEXT NOT NULL,
        provider_name TEXT NOT NULL,
        category TEXT NOT NULL,
        date TEXT NOT NULL,
        time_slot TEXT NOT NULL,
        notes TEXT,
        status TEXT NOT NULL DEFAULT 'confirmed',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS travel_services (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        provider TEXT NOT NULL,
        subtitle TEXT NOT NULL,
        status_label TEXT NOT NULL,
        price_hint TEXT NOT NULL,
        icon TEXT NOT NULL,
        url TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS public_services (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        status_label TEXT NOT NULL,
        link_url TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS quick_replies (
        id TEXT PRIMARY KEY,
        shortcut TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        category TEXT NOT NULL
      );
    `);

    // Ensure non-user catalog metadata exists, and migrate legacy V1/V2 DBs cleanly
    const cols = this.db.prepare('PRAGMA table_info(users)').all().map((c) => String(c.name));
    if (cols.length > 0 && !cols.includes('password_hash')) {
      throw new Error(
        'Legacy single-user database schema detected. Please remove apps/server/data/vela.sqlite so Vela can initialize the multi-user authenticated schema.',
      );
    }
  }

  private seedCatalogIfEmpty(): void {
    // Non-user catalog metadata ONLY — NO fake personal users, NO Alex auto-login, NO fake passwords!
    const oaCount = Number(this.db.prepare('SELECT COUNT(*) as c FROM official_accounts').get()?.c ?? 0);
    if (oaCount === 0) {
      const ins = this.db.prepare(`
        INSERT OR IGNORE INTO official_accounts (
          id, name, handle, category, description, avatar_url, banner_url,
          verified, follower_count, following, notifications_enabled, latest_posts_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const oa of seedOfficialAccounts) {
        ins.run(
          oa.id,
          oa.name,
          oa.handle,
          oa.category,
          oa.description,
          oa.avatarUrl,
          oa.bannerUrl ?? null,
          oa.verified ? 1 : 0,
          oa.followerCount,
          oa.following ? 1 : 0,
          oa.notificationsEnabled ? 1 : 0,
          JSON.stringify(oa.latestPosts),
        );
      }
    }

    if (Number(this.db.prepare('SELECT COUNT(*) as c FROM mini_programs').get()?.c ?? 0) === 0) {
      const ins = this.db.prepare(`
        INSERT OR IGNORE INTO mini_programs (
          id, name, category, description, icon, accent_color, url, pinned, rating, active_users_label
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const mp of seedMiniPrograms) {
        ins.run(
          mp.id.trim(),
          mp.name,
          mp.category,
          mp.description,
          mp.icon,
          mp.accentColor,
          mp.url,
          mp.pinned ? 1 : 0,
          mp.rating,
          mp.activeUsersLabel,
        );
      }
    }

    if (Number(this.db.prepare('SELECT COUNT(*) as c FROM mini_games').get()?.c ?? 0) === 0) {
      const ins = this.db.prepare(`
        INSERT OR IGNORE INTO mini_games (id, name, category, description, icon, accent_color, rating, players_label, playable_key)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const mg of seedMiniGames) {
        ins.run(mg.id, mg.name, mg.category, mg.description, mg.icon, mg.accentColor, mg.rating, mg.playersLabel, mg.playableKey);
      }
    }

    if (Number(this.db.prepare('SELECT COUNT(*) as c FROM creators').get()?.c ?? 0) === 0) {
      const ins = this.db.prepare(`
        INSERT OR IGNORE INTO creators (id, user_id, handle, display_name, avatar_url, bio, category, followers, following, verified, live, total_views)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const cr of seedCreators) {
        ins.run(
          cr.id,
          null,
          cr.handle,
          cr.displayName,
          cr.avatarUrl,
          cr.bio,
          cr.category,
          cr.followers,
          cr.following ? 1 : 0,
          cr.verified ? 1 : 0,
          cr.live ? 1 : 0,
          cr.totalViews,
        );
      }
    }

    if (Number(this.db.prepare('SELECT COUNT(*) as c FROM short_videos').get()?.c ?? 0) === 0) {
      const ins = this.db.prepare(`
        INSERT OR IGNORE INTO short_videos (id, creator_id, title, caption, cover_url, video_url, duration_sec, hashtags_json, liked_by_json, views, reposts, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const sv of seedShortVideos) {
        ins.run(
          sv.id,
          sv.creatorId,
          sv.title,
          sv.caption,
          sv.coverUrl,
          sv.videoUrl ?? null,
          sv.durationSec,
          JSON.stringify(sv.hashtags),
          '[]',
          sv.views,
          sv.reposts,
          sv.createdAt,
        );
      }
    }

    if (Number(this.db.prepare('SELECT COUNT(*) as c FROM live_streams').get()?.c ?? 0) === 0) {
      const ins = this.db.prepare(`
        INSERT OR IGNORE INTO live_streams (id, creator_id, title, category, cover_url, active, viewers, tags_json, started_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const lv of seedLiveStreams) {
        ins.run(lv.id, lv.creatorId, lv.title, lv.category, lv.coverUrl, lv.active ? 1 : 0, lv.viewers, JSON.stringify(lv.tags), lv.startedAt);
      }
    }

    if (Number(this.db.prepare('SELECT COUNT(*) as c FROM sticker_packs').get()?.c ?? 0) === 0) {
      const ins = this.db.prepare(`
        INSERT OR IGNORE INTO sticker_packs (id, name, description, author, icon, is_animated, installed, favorite, stickers_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const p of seedStickerPacks) {
        ins.run(p.id, p.name, p.description, p.author, p.icon, p.isAnimated ? 1 : 0, p.installed ? 1 : 0, p.favorite ? 1 : 0, JSON.stringify(p.stickers));
      }
    }

    if (Number(this.db.prepare('SELECT COUNT(*) as c FROM gifs').get()?.c ?? 0) === 0) {
      const ins = this.db.prepare(`INSERT OR IGNORE INTO gifs (id, title, category, tags_json, preview_url) VALUES (?, ?, ?, ?, ?)`);
      for (const g of seedGifs) ins.run(g.id, g.title, g.category, JSON.stringify(g.tags), g.previewUrl);
    }

    if (Number(this.db.prepare('SELECT COUNT(*) as c FROM wallpapers').get()?.c ?? 0) === 0) {
      const ins = this.db.prepare(`INSERT OR IGNORE INTO wallpapers (id, name, category, preview_css, is_dark) VALUES (?, ?, ?, ?, ?)`);
      for (const w of seedWallpapers) ins.run(w.id, w.name, w.category, w.previewCss, w.isDark ? 1 : 0);
    }

    if (Number(this.db.prepare('SELECT COUNT(*) as c FROM themes').get()?.c ?? 0) === 0) {
      const ins = this.db.prepare(`INSERT OR IGNORE INTO themes (id, name, mode, primary_hex, accent_hex, surface_css) VALUES (?, ?, ?, ?, ?, ?)`);
      for (const t of seedThemes) ins.run(t.id, t.name, t.mode, t.primaryHex, t.accentHex, t.surfaceCss);
    }

    if (Number(this.db.prepare('SELECT COUNT(*) as c FROM business_profiles').get()?.c ?? 0) === 0) {
      const ins = this.db.prepare(`
        INSERT OR IGNORE INTO business_profiles (
          id, name, handle, category, description, address, phone, email, website, hours,
          avatar_url, verified, auto_greeting_json, away_message_json, customer_labels_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const b of seedBusinessProfiles) {
        ins.run(
          b.id,
          b.name,
          b.handle,
          b.category,
          b.description,
          b.address,
          b.phone,
          b.email,
          b.website ?? null,
          b.hours,
          b.avatarUrl,
          b.verified ? 1 : 0,
          JSON.stringify(b.autoGreeting),
          JSON.stringify(b.awayMessage),
          JSON.stringify(b.customerLabels),
        );
      }
    }

    if (Number(this.db.prepare('SELECT COUNT(*) as c FROM products').get()?.c ?? 0) === 0) {
      const ins = this.db.prepare(`
        INSERT OR IGNORE INTO products (id, business_id, name, sku, description, price_label, category, image_url, in_stock, inquiry_count, tags_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const pr of seedProducts) {
        ins.run(pr.id, pr.businessId, pr.name, pr.sku ?? null, pr.description, pr.priceLabel, pr.category, pr.imageUrl, pr.inStock ? 1 : 0, pr.inquiryCount, JSON.stringify(pr.tags));
      }
    }

    if (Number(this.db.prepare('SELECT COUNT(*) as c FROM coupons').get()?.c ?? 0) === 0) {
      const ins = this.db.prepare(`
        INSERT OR IGNORE INTO coupons (id, code, title, description, business_name, discount_label, expires_at, claimed, redeemed)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const cp of seedCoupons) {
        ins.run(cp.id, cp.code, cp.title, cp.description, cp.businessName, cp.discountLabel, cp.expiresAt, cp.claimed ? 1 : 0, cp.redeemed ? 1 : 0);
      }
    }

    if (Number(this.db.prepare('SELECT COUNT(*) as c FROM travel_services').get()?.c ?? 0) === 0) {
      const ins = this.db.prepare(`
        INSERT OR IGNORE INTO travel_services (id, type, title, provider, subtitle, status_label, price_hint, icon, url)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const t of seedTravelServices) {
        ins.run(t.id, t.type, t.title, t.provider, t.subtitle, t.statusLabel, t.priceHint, t.icon, t.url);
      }
    }

    if (Number(this.db.prepare('SELECT COUNT(*) as c FROM public_services').get()?.c ?? 0) === 0) {
      const ins = this.db.prepare(`
        INSERT OR IGNORE INTO public_services (id, category, title, description, status_label, link_url, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      for (const p of seedPublicServices) {
        ins.run(p.id, p.category, p.title, p.description, p.statusLabel, p.linkUrl, p.updatedAt);
      }
    }

    if (Number(this.db.prepare('SELECT COUNT(*) as c FROM quick_replies').get()?.c ?? 0) === 0) {
      const ins = this.db.prepare(`INSERT OR IGNORE INTO quick_replies (id, shortcut, title, body, category) VALUES (?, ?, ?, ?, ?)`);
      for (const q of seedQuickReplies) ins.run(q.id, q.shortcut, q.title, q.body, q.category);
    }
  }

  // ---------- Safe User Mappers (NEVER expose password_hash!) ----------

  public mapSafeUser(row: Record<string, unknown>): User {
    const isOnline = Boolean(row.online);
    const storedStatus = String(row.status || 'offline') as PresenceStatus;
    const status: PresenceStatus = isOnline ? (storedStatus === 'offline' ? 'online' : storedStatus) : 'offline';
    const security = parseJson<Partial<SecuritySettings>>(row.security_json, {});
    return {
      id: String(row.id),
      displayName: String(row.display_name),
      handle: String(row.handle),
      phone: row.phone ? String(row.phone) : undefined,
      email: row.email ? String(row.email) : undefined,
      bio: String(row.bio ?? ''),
      statusMessage: row.status_message ? String(row.status_message) : undefined,
      avatarColor: String(row.avatar_color ?? '#1E3A8A'),
      avatarUrl: String(row.avatar_url),
      coverUrl: row.cover_url ? String(row.cover_url) : undefined,
      qrCode: String(row.qr_code),
      isAi: Boolean(row.is_ai),
      verified: Boolean(row.verified),
      online: isOnline,
      status,
      twoStepEnabled: Boolean(security.twoStepEnabled),
      accountDeleted: Boolean(row.account_deleted),
      lastSeenAt: String(row.last_seen_at),
      createdAt: String(row.created_at),
    };
  }

  private mapPublicSearchUser(row: Record<string, unknown>): User {
    const full = this.mapSafeUser(row);
    // Keep public search strictly safe: no private phone/email exposed unless needed
    return {
      ...full,
      phone: undefined,
      email: undefined,
    };
  }

  private mapContactRow(row: Record<string, unknown>): Contact {
    const user = this.mapSafeUser(row);
    return {
      ...user,
      contactUserId: String(row.contact_user_id ?? row.id),
      nickname: row.nickname ? String(row.nickname) : undefined,
      note: row.note ? String(row.note) : undefined,
      tags: parseJson<string[]>(row.tags_json, []),
      pinned: Boolean(row.pinned),
      favorite: Boolean(row.favorite),
      blocked: Boolean(row.blocked),
      relation: 'contact',
    };
  }

  // ---------- Multi-User Auth & Sessions ----------

  registerUser(input: {
    displayName: string;
    handle: string;
    password: string;
    phone?: string;
    email?: string;
    bio?: string;
    avatarColor?: string;
    deviceLabel?: string;
    userAgent?: string;
  }): { user: User; token: string; session: StoredAuthSession } {
    const displayName = input.displayName.trim();
    const handle = normalizeHandle(input.handle);
    const password = input.password;
    const phone = input.phone?.trim() || null;
    const email = input.email?.trim().toLowerCase() || null;
    const bio = input.bio?.trim() || '';
    const avatarColor = input.avatarColor?.trim() || '#1E3A8A';

    if (!displayName || displayName.length < 2) {
      throw new AuthError('Display name must be at least 2 characters.', 400);
    }
    if (!handle || handle.length < 3 || handle.length > 32) {
      throw new AuthError('Handle must be 3–32 characters (letters, numbers, ".", "_", "-").', 400);
    }
    if (!password || password.length < 6) {
      throw new AuthError('Password must be at least 6 characters.', 400);
    }
    if (!phone && !email) {
      throw new AuthError('Please provide a phone number or email address.', 400);
    }

    if (this.db.prepare('SELECT id FROM users WHERE LOWER(handle) = LOWER(?)').get(handle)) {
      throw new AuthError(`Handle @${handle} is already taken.`, 409);
    }
    if (email && this.db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(email)) {
      throw new AuthError('An account with that email already exists.', 409);
    }
    if (phone && this.db.prepare('SELECT id FROM users WHERE phone = ?').get(phone)) {
      throw new AuthError('An account with that phone number already exists.', 409);
    }

    const id = genId('u');
    const qrCode = `VELA:USER:${id}`;
    const avatarUrl = buildInitialsAvatar(displayName, avatarColor);
    const passwordHash = hashPassword(password);
    const now = new Date().toISOString();

    this.db
      .prepare(`
        INSERT INTO users (
          id, display_name, handle, phone, email, password_hash, bio, avatar_color, avatar_url,
          qr_code, online, status, last_seen_at, privacy_json, security_json, notification_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'offline', ?, '{}', ?, ?, ?)
      `)
      .run(
        id,
        displayName,
        handle,
        phone,
        email,
        passwordHash,
        bio,
        avatarColor,
        avatarUrl,
        qrCode,
        now,
        JSON.stringify(seedSecuritySettings),
        JSON.stringify(seedNotificationSettings),
        now,
      );

    const session = this.createSession(id, input.deviceLabel ?? 'Vela Web', input.userAgent);
    const user = this.getUserById(id)!;
    return { user, token: session.token, session };
  }

  loginUser(input: {
    identifier: string;
    password: string;
    deviceLabel?: string;
    userAgent?: string;
  }): { user: User; token: string; session: StoredAuthSession } {
    const raw = input.identifier.trim();
    const password = input.password;
    if (!raw || !password) {
      throw new AuthError('Identifier and password are required.', 400);
    }

    const normalized = raw.replace(/^@+/, '').toLowerCase();
    const row = this.db
      .prepare(`
        SELECT * FROM users
        WHERE is_ai = 0 AND account_deleted = 0
          AND (LOWER(handle) = ? OR LOWER(email) = ? OR phone = ?)
        LIMIT 1
      `)
      .get(normalized, raw.toLowerCase(), raw);

    if (!row || !verifyPassword(password, String(row.password_hash ?? ''))) {
      throw new AuthError('Invalid credentials. Please check your login and password.', 401);
    }

    const userId = String(row.id);
    const session = this.createSession(userId, input.deviceLabel ?? 'Vela Web', input.userAgent);
    const user = this.mapSafeUser(row);
    return { user, token: session.token, session };
  }

  createSession(userId: string, deviceLabel = 'Vela Web', userAgent?: string): StoredAuthSession {
    const token = generateSessionToken();
    const id = genId('sess');
    const now = new Date().toISOString();
    this.db
      .prepare(`
        INSERT INTO auth_sessions (token, id, user_id, device_label, user_agent, created_at, last_active_at, revoked_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, NULL)
      `)
      .run(token, id, userId, deviceLabel.slice(0, 80), userAgent ? userAgent.slice(0, 240) : null, now, now);
    return {
      token,
      id,
      userId,
      deviceLabel: deviceLabel.slice(0, 80),
      userAgent,
      current: true,
      createdAt: now,
      lastActiveAt: now,
      revokedAt: null,
    };
  }

  validateSession(token: string): { user: User; session: StoredAuthSession } | null {
    if (!token) return null;
    const row = this.db
      .prepare(`
        SELECT s.token as s_token, s.id as s_id, s.user_id as s_user_id,
               s.device_label as s_device_label, s.user_agent as s_user_agent,
               s.created_at as s_created_at, s.last_active_at as s_last_active_at, s.revoked_at as s_revoked_at,
               u.*
        FROM auth_sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token = ? AND s.revoked_at IS NULL AND u.account_deleted = 0
      `)
      .get(token);
    if (!row) return null;

    const now = new Date().toISOString();
    this.db.prepare('UPDATE auth_sessions SET last_active_at = ? WHERE token = ?').run(now, token);

    const user = this.mapSafeUser(row);
    const session: StoredAuthSession = {
      token: String(row.s_token),
      id: String(row.s_id),
      userId: String(row.s_user_id),
      deviceLabel: String(row.s_device_label),
      userAgent: row.s_user_agent ? String(row.s_user_agent) : undefined,
      current: true,
      createdAt: String(row.s_created_at),
      lastActiveAt: now,
      revokedAt: null,
    };
    return { user, session };
  }

  revokeSessionByToken(token: string, ownerUserId?: string): boolean {
    const now = new Date().toISOString();
    const res = ownerUserId
      ? this.db
          .prepare('UPDATE auth_sessions SET revoked_at = ? WHERE (token = ? OR id = ?) AND user_id = ? AND revoked_at IS NULL')
          .run(now, token, token, ownerUserId)
      : this.db.prepare('UPDATE auth_sessions SET revoked_at = ? WHERE token = ? AND revoked_at IS NULL').run(now, token);
    return Number(res.changes) > 0;
  }

  listUserSessions(userId: string, currentToken?: string): LinkedDeviceSession[] {
    const rows = this.db
      .prepare('SELECT * FROM auth_sessions WHERE user_id = ? AND revoked_at IS NULL ORDER BY last_active_at DESC')
      .all(userId);
    return rows.map((r) => {
      const ua = String(r.user_agent ?? '');
      const platform: LinkedDeviceSession['platform'] = /mobile|android|iphone/i.test(ua)
        ? 'mobile'
        : /electron|desktop/i.test(ua)
          ? 'desktop'
          : /ipad|tablet/i.test(ua)
            ? 'tablet'
            : 'web';
      const isCurrent = Boolean(currentToken && String(r.token) === currentToken);
      return {
        id: String(r.id),
        deviceName: String(r.device_label),
        platform,
        browser: ua ? ua.slice(0, 48) : 'Vela Client',
        location: 'Local Session',
        ipMasked: 'Active',
        current: isCurrent,
        active: true,
        lastActiveAt: String(r.last_active_at),
        createdAt: String(r.created_at),
      };
    });
  }

  // ---------- QR Login Sessions (STRICT: only authenticated session can approve!) ----------

  createQrLoginSession(ttlMs = 3 * 60 * 1000): QrLoginSessionRecord {
    const id = crypto.randomBytes(8).toString('hex');
    const qrPayload = `VELA:LINK:${id}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMs).toISOString();
    this.db
      .prepare(`
        INSERT INTO qr_login_sessions (id, qr_payload, status, approved_by_user_id, issued_token, expires_at, created_at)
        VALUES (?, ?, 'pending', NULL, NULL, ?, ?)
      `)
      .run(id, qrPayload, expiresAt, now.toISOString());
    return { id, qrPayload, status: 'pending', expiresAt, createdAt: now.toISOString() };
  }

  getQrLoginStatus(idOrPayload: string): {
    status: 'pending' | 'approved' | 'expired';
    id?: string;
    qrPayload?: string;
    token?: string;
    user?: User;
    expiresAt?: string;
  } {
    const cleanId = idOrPayload.trim().replace(/^VELA:LINK:/i, '');
    const row = this.db
      .prepare('SELECT * FROM qr_login_sessions WHERE id = ? OR UPPER(qr_payload) = UPPER(?)')
      .get(cleanId, idOrPayload.trim());
    if (!row) return { status: 'expired' };

    const expiresAt = String(row.expires_at);
    const status = String(row.status) as 'pending' | 'approved' | 'expired';
    if (status === 'pending' && Date.parse(expiresAt) <= Date.now()) {
      this.db.prepare("UPDATE qr_login_sessions SET status = 'expired' WHERE id = ?").run(String(row.id));
      return { status: 'expired', id: String(row.id), qrPayload: String(row.qr_payload), expiresAt };
    }

    if (status === 'approved' && row.issued_token && row.approved_by_user_id) {
      const user = this.getUserById(String(row.approved_by_user_id));
      return {
        status: 'approved',
        id: String(row.id),
        qrPayload: String(row.qr_payload),
        token: String(row.issued_token),
        user,
        expiresAt,
      };
    }

    return { status, id: String(row.id), qrPayload: String(row.qr_payload), expiresAt };
  }

  approveQrLoginSession(idOrPayload: string, approverUserId: string, deviceLabel = 'Vela Web (QR Linked)'): QrLoginSessionRecord {
    const cleanId = idOrPayload.trim().replace(/^VELA:LINK:/i, '');
    const row = this.db
      .prepare('SELECT * FROM qr_login_sessions WHERE id = ? OR UPPER(qr_payload) = UPPER(?)')
      .get(cleanId, idOrPayload.trim());
    if (!row) {
      throw new AuthError('QR login session not found.', 404);
    }
    const expiresAt = String(row.expires_at);
    if (Date.parse(expiresAt) <= Date.now() || String(row.status) === 'expired') {
      this.db.prepare("UPDATE qr_login_sessions SET status = 'expired' WHERE id = ?").run(String(row.id));
      throw new AuthError('QR login code expired. Please generate a new one.', 410);
    }
    if (String(row.status) === 'approved') {
      throw new AuthError('QR login code has already been approved.', 409);
    }

    const session = this.createSession(approverUserId, deviceLabel);
    this.db
      .prepare("UPDATE qr_login_sessions SET status = 'approved', approved_by_user_id = ?, issued_token = ? WHERE id = ?")
      .run(approverUserId, session.token, String(row.id));

    return {
      id: String(row.id),
      qrPayload: String(row.qr_payload),
      status: 'approved',
      approvedByUserId: approverUserId,
      issuedToken: session.token,
      expiresAt,
      createdAt: String(row.created_at),
    };
  }

  // ---------- Users & Profile ----------

  getUserById(userId: string): User | undefined {
    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    return row ? this.mapSafeUser(row) : undefined;
  }

  findUserByIdentifier(identifier: string): User | undefined {
    const raw = identifier.trim();
    if (!raw) return undefined;
    const handle = raw.replace(/^@+/, '').toLowerCase();
    const row = this.db
      .prepare(`
        SELECT * FROM users
        WHERE account_deleted = 0
          AND (id = ? OR UPPER(qr_code) = UPPER(?) OR LOWER(handle) = ? OR LOWER(email) = ? OR phone = ?)
        LIMIT 1
      `)
      .get(raw, raw, handle, raw.toLowerCase(), raw);
    return row ? this.mapSafeUser(row) : undefined;
  }

  updateUserProfile(
    userId: string,
    patch: Partial<Pick<User, 'displayName' | 'bio' | 'avatarUrl' | 'avatarColor' | 'coverUrl' | 'status' | 'statusMessage' | 'phone' | 'email' | 'twoStepEnabled'>>,
  ): User {
    const current = this.getUserById(userId);
    if (!current) throw new AuthError('User not found', 404);
    const now = new Date().toISOString();
    const nextDisplay = patch.displayName?.trim() || current.displayName;
    const nextColor = patch.avatarColor?.trim() || current.avatarColor || '#1E3A8A';
    const nextAvatar = patch.avatarUrl !== undefined ? patch.avatarUrl : current.avatarUrl;
    const nextPhone = patch.phone !== undefined ? (patch.phone.trim() || null) : (current.phone ?? null);
    const nextEmail = patch.email !== undefined ? (patch.email.trim().toLowerCase() || null) : (current.email ?? null);

    try {
      this.db
        .prepare(`
          UPDATE users
          SET display_name = ?, bio = ?, avatar_url = ?, avatar_color = ?, cover_url = ?,
              status = ?, status_message = ?, phone = ?, email = ?, last_seen_at = ?
          WHERE id = ?
        `)
        .run(
          nextDisplay,
          patch.bio ?? current.bio,
          nextAvatar,
          nextColor,
          patch.coverUrl ?? current.coverUrl ?? null,
          patch.status ?? current.status,
          patch.statusMessage ?? current.statusMessage ?? null,
          nextPhone,
          nextEmail,
          now,
          userId,
        );
    } catch (err) {
      throw new AuthError((err as Error).message.includes('UNIQUE') ? 'Phone or email is already used by another account.' : (err as Error).message, 409);
    }

    if (patch.twoStepEnabled !== undefined) {
      this.updateUserSecuritySettings(userId, { twoStepEnabled: patch.twoStepEnabled });
    }
    return this.getUserById(userId)!;
  }

  setUserOnline(userId: string, online: boolean): User | undefined {
    const now = new Date().toISOString();
    this.db
      .prepare('UPDATE users SET online = ?, status = ?, last_seen_at = ? WHERE id = ?')
      .run(online ? 1 : 0, online ? 'online' : 'offline', now, userId);
    return this.getUserById(userId);
  }

  updatePresence(userId: string, status: PresenceStatus, statusMessage?: string): User | undefined {
    const now = new Date().toISOString();
    const online = status === 'offline' ? 0 : 1;
    this.db
      .prepare('UPDATE users SET online = ?, status = ?, status_message = COALESCE(?, status_message), last_seen_at = ? WHERE id = ?')
      .run(online, status, statusMessage ?? null, now, userId);
    return this.getUserById(userId);
  }

  deleteUserSoft(userId: string): { ok: boolean; deleted: boolean; demoSafe: boolean; message: string } {
    const now = new Date().toISOString();
    this.db.prepare('UPDATE users SET account_deleted = 1, online = 0, status = \'offline\', last_seen_at = ? WHERE id = ?').run(now, userId);
    this.db.prepare('UPDATE auth_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now, userId);
    return {
      ok: true,
      deleted: true,
      demoSafe: false,
      message: 'Account deactivated and all active sessions revoked.',
    };
  }

  // ---------- Contacts & Contact Requests ----------

  searchUsers(currentUserId: string, query: string): Array<User & { relation: Contact['relation'] }> {
    const q = query.trim();
    if (!q) return [];
    const cleanedHandle = q.replace(/^@+/, '').toLowerCase();
    const pattern = `%${cleanedHandle}%`;

    const rows = this.db
      .prepare(`
        SELECT * FROM users
        WHERE id != ?
          AND account_deleted = 0
          AND is_ai = 0
          AND (
            LOWER(handle) LIKE ?
            OR LOWER(display_name) LIKE ?
            OR LOWER(email) = ?
            OR phone = ?
            OR UPPER(qr_code) = UPPER(?)
          )
        ORDER BY
          CASE WHEN LOWER(handle) = ? OR UPPER(qr_code) = UPPER(?) THEN 0 ELSE 1 END,
          online DESC,
          display_name ASC
        LIMIT 25
      `)
      .all(currentUserId, pattern, pattern, q.toLowerCase(), q, q, cleanedHandle, q);

    const contactsMap = new Map<string, { blocked: boolean }>();
    for (const c of this.db.prepare('SELECT contact_user_id, blocked FROM contacts WHERE owner_id = ?').all(currentUserId)) {
      contactsMap.set(String(c.contact_user_id), { blocked: Boolean(c.blocked) });
    }
    const blockedBySet = new Set<string>(
      this.db
        .prepare('SELECT owner_id FROM contacts WHERE contact_user_id = ? AND blocked = 1')
        .all(currentUserId)
        .map((r) => String(r.owner_id)),
    );
    const pendingOutgoing = new Set<string>(
      this.db
        .prepare("SELECT to_user_id FROM contact_requests WHERE from_user_id = ? AND status = 'pending'")
        .all(currentUserId)
        .map((r) => String(r.to_user_id)),
    );
    const pendingIncoming = new Set<string>(
      this.db
        .prepare("SELECT from_user_id FROM contact_requests WHERE to_user_id = ? AND status = 'pending'")
        .all(currentUserId)
        .map((r) => String(r.from_user_id)),
    );

    return rows
      .filter((r) => !blockedBySet.has(String(r.id)))
      .map((r) => {
        const uid = String(r.id);
        const safe = this.mapPublicSearchUser(r);
        let relation: Contact['relation'] = 'none';
        const cEntry = contactsMap.get(uid);
        if (cEntry?.blocked) relation = 'blocked';
        else if (cEntry) relation = 'contact';
        else if (pendingOutgoing.has(uid)) relation = 'outgoing';
        else if (pendingIncoming.has(uid)) relation = 'incoming';
        return { ...safe, relation };
      });
  }

  listContacts(ownerId: string): Contact[] {
    const rows = this.db
      .prepare(`
        SELECT c.contact_user_id, c.nickname, c.note, c.tags_json, c.pinned, c.favorite, c.blocked,
               u.*
        FROM contacts c
        JOIN users u ON u.id = c.contact_user_id
        WHERE c.owner_id = ? AND u.account_deleted = 0
        ORDER BY c.pinned DESC, c.favorite DESC, u.online DESC, u.display_name ASC
      `)
      .all(ownerId);
    return rows.map((r) => this.mapContactRow(r));
  }

  getContactUserIds(userId: string): string[] {
    const rows = this.db
      .prepare('SELECT contact_user_id FROM contacts WHERE owner_id = ? AND blocked = 0')
      .all(userId);
    return rows.map((r) => String(r.contact_user_id));
  }

  getContact(ownerId: string, contactUserId: string): Contact | undefined {
    const row = this.db
      .prepare(`
        SELECT c.contact_user_id, c.nickname, c.note, c.tags_json, c.pinned, c.favorite, c.blocked,
               u.*
        FROM contacts c
        JOIN users u ON u.id = c.contact_user_id
        WHERE c.owner_id = ? AND c.contact_user_id = ?
      `)
      .get(ownerId, contactUserId);
    return row ? this.mapContactRow(row) : undefined;
  }

  ensureMutualContacts(userA: string, userB: string): void {
    const now = new Date().toISOString();
    const ins = this.db.prepare(`
      INSERT OR IGNORE INTO contacts (owner_id, contact_user_id, tags_json, pinned, favorite, blocked, created_at)
      VALUES (?, ?, '[]', 0, 0, 0, ?)
    `);
    ins.run(userA, userB, now);
    ins.run(userB, userA, now);
  }

  private mapContactRequest(row: Record<string, unknown>): ContactRequest {
    const fromUser = this.getUserById(String(row.from_user_id));
    const toUser = this.getUserById(String(row.to_user_id));
    return {
      id: String(row.id),
      fromUserId: String(row.from_user_id),
      toUserId: String(row.to_user_id),
      status: String(row.status) as ContactRequest['status'],
      message: row.message ? String(row.message) : undefined,
      fromUser: fromUser ? { ...fromUser, phone: undefined, email: undefined } : undefined,
      toUser: toUser ? { ...toUser, phone: undefined, email: undefined } : undefined,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  sendContactRequest(fromUserId: string, targetUserId: string, message?: string): {
    status: 'requested' | 'accepted' | 'already_contact';
    request?: ContactRequest;
    contact?: Contact;
    chat?: Chat;
  } {
    if (fromUserId === targetUserId) {
      throw new AuthError('You cannot add yourself as a contact.', 400);
    }
    const target = this.getUserById(targetUserId);
    if (!target || target.accountDeleted) {
      throw new AuthError('User not found.', 404);
    }

    const existingContact = this.getContact(fromUserId, targetUserId);
    if (existingContact) {
      const chat = this.getOrCreateDirectChat(fromUserId, targetUserId);
      return { status: 'already_contact', contact: existingContact, chat };
    }

    // Check if the other user already sent a pending request -> auto-accept mutually!
    const reverseReq = this.db
      .prepare("SELECT * FROM contact_requests WHERE from_user_id = ? AND to_user_id = ? AND status = 'pending' LIMIT 1")
      .get(targetUserId, fromUserId);
    if (reverseReq) {
      const result = this.respondContactRequest(String(reverseReq.id), fromUserId, 'accept');
      return {
        status: 'accepted',
        request: result.request,
        contact: result.contactForResponder,
        chat: result.chat,
      };
    }

    // Check if already sent pending request
    const existingReq = this.db
      .prepare("SELECT * FROM contact_requests WHERE from_user_id = ? AND to_user_id = ? AND status = 'pending' LIMIT 1")
      .get(fromUserId, targetUserId);
    if (existingReq) {
      return { status: 'requested', request: this.mapContactRequest(existingReq) };
    }

    const id = genId('creq');
    const now = new Date().toISOString();
    this.db
      .prepare(`
        INSERT INTO contact_requests (id, from_user_id, to_user_id, status, message, created_at, updated_at)
        VALUES (?, ?, ?, 'pending', ?, ?, ?)
      `)
      .run(id, fromUserId, targetUserId, message?.trim() || null, now, now);

    const row = this.db.prepare('SELECT * FROM contact_requests WHERE id = ?').get(id)!;
    return { status: 'requested', request: this.mapContactRequest(row) };
  }

  addContactDirect(ownerId: string, targetUserId: string): { contact: Contact; chat: Chat } {
    if (ownerId === targetUserId) throw new AuthError('You cannot add yourself.', 400);
    const target = this.getUserById(targetUserId);
    if (!target || target.accountDeleted) throw new AuthError('User not found.', 404);
    this.ensureMutualContacts(ownerId, targetUserId);
    const now = new Date().toISOString();
    this.db
      .prepare(`
        UPDATE contact_requests
        SET status = 'accepted', updated_at = ?
        WHERE status = 'pending'
          AND ((from_user_id = ? AND to_user_id = ?) OR (from_user_id = ? AND to_user_id = ?))
      `)
      .run(now, ownerId, targetUserId, targetUserId, ownerId);
    const chat = this.getOrCreateDirectChat(ownerId, targetUserId);
    return { contact: this.getContact(ownerId, targetUserId)!, chat };
  }

  listContactRequests(userId: string): { incoming: ContactRequest[]; outgoing: ContactRequest[] } {
    const incomingRows = this.db
      .prepare("SELECT * FROM contact_requests WHERE to_user_id = ? AND status = 'pending' ORDER BY created_at DESC")
      .all(userId);
    const outgoingRows = this.db
      .prepare("SELECT * FROM contact_requests WHERE from_user_id = ? AND status = 'pending' ORDER BY created_at DESC")
      .all(userId);
    return {
      incoming: incomingRows.map((r) => this.mapContactRequest(r)),
      outgoing: outgoingRows.map((r) => this.mapContactRequest(r)),
    };
  }

  respondContactRequest(requestId: string, responderUserId: string, action: 'accept' | 'decline'): {
    request: ContactRequest;
    contactForResponder?: Contact;
    contactForRequester?: Contact;
    chat?: Chat;
  } {
    const row = this.db.prepare('SELECT * FROM contact_requests WHERE id = ?').get(requestId);
    if (!row) throw new AuthError('Contact request not found.', 404);
    if (String(row.to_user_id) !== responderUserId) {
      throw new AuthError('You are not authorized to respond to this request.', 403);
    }
    const nextStatus = action === 'accept' ? 'accepted' : 'declined';
    const now = new Date().toISOString();
    this.db.prepare('UPDATE contact_requests SET status = ?, updated_at = ? WHERE id = ?').run(nextStatus, now, requestId);

    const updatedRow = this.db.prepare('SELECT * FROM contact_requests WHERE id = ?').get(requestId)!;
    const request = this.mapContactRequest(updatedRow);
    if (action !== 'accept') {
      return { request };
    }

    const fromId = String(row.from_user_id);
    this.ensureMutualContacts(fromId, responderUserId);
    const chat = this.getOrCreateDirectChat(fromId, responderUserId);
    return {
      request,
      contactForResponder: this.getContact(responderUserId, fromId),
      contactForRequester: this.getContact(fromId, responderUserId),
      chat,
    };
  }

  updateContact(
    ownerId: string,
    contactUserId: string,
    patch: Partial<Pick<Contact, 'pinned' | 'blocked' | 'favorite' | 'nickname' | 'note' | 'tags'>>,
  ): Contact | undefined {
    const existing = this.getContact(ownerId, contactUserId);
    if (!existing) return undefined;
    this.db
      .prepare(`
        UPDATE contacts
        SET pinned = ?, blocked = ?, favorite = ?, nickname = ?, note = ?, tags_json = ?
        WHERE owner_id = ? AND contact_user_id = ?
      `)
      .run(
        (patch.pinned ?? existing.pinned) ? 1 : 0,
        (patch.blocked ?? existing.blocked) ? 1 : 0,
        (patch.favorite ?? existing.favorite) ? 1 : 0,
        patch.nickname ?? existing.nickname ?? null,
        patch.note ?? existing.note ?? null,
        JSON.stringify(patch.tags ?? existing.tags),
        ownerId,
        contactUserId,
      );
    return this.getContact(ownerId, contactUserId);
  }

  deleteContact(ownerId: string, contactUserId: string): boolean {
    const res = this.db
      .prepare('DELETE FROM contacts WHERE owner_id = ? AND contact_user_id = ?')
      .run(ownerId, contactUserId);
    return Number(res.changes) > 0;
  }

  // ---------- Chats & Membership (STRICT Authorization!) ----------

  isChatMember(chatId: string, userId: string): boolean {
    const row = this.db
      .prepare('SELECT 1 FROM chat_members WHERE chat_id = ? AND user_id = ?')
      .get(chatId, userId);
    return Boolean(row);
  }

  getChatMemberIds(chatId: string): string[] {
    return this.db
      .prepare('SELECT user_id FROM chat_members WHERE chat_id = ?')
      .all(chatId)
      .map((r) => String(r.user_id));
  }

  getUserChatIds(userId: string): string[] {
    return this.db
      .prepare('SELECT chat_id FROM chat_members WHERE user_id = ?')
      .all(userId)
      .map((r) => String(r.chat_id));
  }

  private hydrateChatForUser(row: Record<string, unknown>, viewerUserId: string): Chat {
    const chatId = String(row.id);
    const members = this.db
      .prepare('SELECT user_id, role FROM chat_members WHERE chat_id = ?')
      .all(chatId);
    const memberIds = members.map((m) => String(m.user_id));
    const adminIds = members
      .filter((m) => m.role === 'owner' || m.role === 'admin')
      .map((m) => String(m.user_id));

    const type = String(row.type) as Chat['type'];
    let title = String(row.title);
    let avatarUrl = String(row.avatar_url);

    // For 1:1 direct chats, render the OTHER participant's live name & avatar
    if (type === 'direct') {
      const peerId = memberIds.find((id) => id !== viewerUserId);
      if (peerId) {
        const peer = this.getUserById(peerId);
        if (peer) {
          title = peer.displayName;
          avatarUrl = peer.avatarUrl;
        }
      }
    }

    return {
      id: chatId,
      type,
      title,
      avatarUrl,
      description: row.description ? String(row.description) : undefined,
      memberIds,
      adminIds,
      pinned: Boolean(row.m_pinned ?? 0),
      muted: Boolean(row.m_muted ?? 0),
      archived: Boolean(row.m_archived ?? 0),
      favorite: Boolean(row.m_favorite ?? 0),
      unreadCount: Number(row.m_unread_count ?? 0),
      unreadReminderAt: row.m_unread_reminder_at ? String(row.m_unread_reminder_at) : undefined,
      disappearingSeconds: Number(row.disappearing_seconds ?? 0),
      communityId: row.community_id ? String(row.community_id) : undefined,
      announcements: parseJson<GroupAnnouncement[]>(row.announcements_json, []),
      inviteCode: row.invite_code ? String(row.invite_code) : undefined,
      shareHistory: row.share_history === undefined ? true : Boolean(row.share_history),
      labels: parseJson<string[]>(row.m_labels_json, []),
      customListIds: parseJson<string[]>(row.m_custom_list_ids_json, []),
      wallpaperId: row.m_wallpaper ? String(row.m_wallpaper) : undefined,
      themeId: row.theme_id ? String(row.theme_id) : undefined,
      draft: row.m_draft ? String(row.m_draft) : undefined,
      lastMessagePreview: row.last_message_preview ? String(row.last_message_preview) : undefined,
      lastMessageAt: row.last_message_at ? String(row.last_message_at) : undefined,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  listChatsForUser(userId: string): Chat[] {
    const rows = this.db
      .prepare(`
        SELECT c.*,
               m.pinned as m_pinned, m.archived as m_archived, m.muted as m_muted,
               m.favorite as m_favorite, m.unread_count as m_unread_count,
               m.unread_reminder_at as m_unread_reminder_at, m.labels_json as m_labels_json,
               m.custom_list_ids_json as m_custom_list_ids_json, m.draft as m_draft,
               m.wallpaper as m_wallpaper
        FROM chats c
        JOIN chat_members m ON m.chat_id = c.id
        WHERE m.user_id = ?
        ORDER BY m.pinned DESC, COALESCE(c.last_message_at, c.updated_at) DESC
      `)
      .all(userId);
    return rows.map((r) => this.hydrateChatForUser(r, userId));
  }

  getChatForUser(chatId: string, userId: string): Chat | undefined {
    const row = this.db
      .prepare(`
        SELECT c.*,
               m.pinned as m_pinned, m.archived as m_archived, m.muted as m_muted,
               m.favorite as m_favorite, m.unread_count as m_unread_count,
               m.unread_reminder_at as m_unread_reminder_at, m.labels_json as m_labels_json,
               m.custom_list_ids_json as m_custom_list_ids_json, m.draft as m_draft,
               m.wallpaper as m_wallpaper
        FROM chats c
        JOIN chat_members m ON m.chat_id = c.id
        WHERE c.id = ? AND m.user_id = ?
      `)
      .get(chatId, userId);
    return row ? this.hydrateChatForUser(row, userId) : undefined;
  }

  chatExists(chatId: string): boolean {
    return Boolean(this.db.prepare('SELECT 1 FROM chats WHERE id = ?').get(chatId));
  }

  getOrCreateDirectChat(userA: string, userB: string): Chat {
    if (userA === userB) {
      throw new AuthError('Cannot start a direct chat with yourself.', 400);
    }
    const target = this.getUserById(userB);
    if (!target || target.accountDeleted) {
      throw new AuthError('Target user not found.', 404);
    }

    const existing = this.db
      .prepare(`
        SELECT c.id
        FROM chats c
        JOIN chat_members m1 ON m1.chat_id = c.id AND m1.user_id = ?
        JOIN chat_members m2 ON m2.chat_id = c.id AND m2.user_id = ?
        WHERE c.type = 'direct'
        LIMIT 1
      `)
      .get(userA, userB);

    if (existing) {
      return this.getChatForUser(String(existing.id), userA)!;
    }

    const id = genId('c');
    const now = new Date().toISOString();
    this.db
      .prepare(`
        INSERT INTO chats (id, type, title, avatar_url, created_at, updated_at)
        VALUES (?, 'direct', ?, ?, ?, ?)
      `)
      .run(id, target.displayName, target.avatarUrl, now, now);

    const insMem = this.db.prepare(`
      INSERT INTO chat_members (chat_id, user_id, role, joined_at)
      VALUES (?, ?, 'member', ?)
    `);
    insMem.run(id, userA, now);
    insMem.run(id, userB, now);

    return this.getChatForUser(id, userA)!;
  }

  createGroupChat(
    ownerId: string,
    input: {
      title: string;
      memberIds: string[];
      description?: string;
      avatarUrl?: string;
      type?: Chat['type'];
      disappearingSeconds?: number;
      shareHistory?: boolean;
    },
  ): Chat {
    const title = input.title.trim();
    if (!title) throw new AuthError('Group title is required.', 400);
    const id = genId('c');
    const now = new Date().toISOString();
    const avatarUrl = input.avatarUrl || buildInitialsAvatar(title, '#0F766E');
    const type: Chat['type'] = input.type === 'community' || input.type === 'broadcast' ? input.type : 'group';
    const inviteCode = `VELA-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    this.db
      .prepare(`
        INSERT INTO chats (
          id, type, title, avatar_url, description, disappearing_seconds,
          invite_code, share_history, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        id,
        type,
        title,
        avatarUrl,
        input.description ?? null,
        input.disappearingSeconds ?? 0,
        inviteCode,
        input.shareHistory === false ? 0 : 1,
        now,
        now,
      );

    const uniqueMembers = Array.from(new Set([ownerId, ...input.memberIds])).filter((uid) =>
      Boolean(this.getUserById(uid)),
    );
    const insMem = this.db.prepare(`
      INSERT INTO chat_members (chat_id, user_id, role, joined_at)
      VALUES (?, ?, ?, ?)
    `);
    for (const uid of uniqueMembers) {
      insMem.run(id, uid, uid === ownerId ? 'owner' : 'member', now);
    }

    return this.getChatForUser(id, ownerId)!;
  }

  updateChatForUser(
    chatId: string,
    userId: string,
    patch: Partial<
      Pick<
        Chat,
        | 'title'
        | 'description'
        | 'pinned'
        | 'muted'
        | 'archived'
        | 'favorite'
        | 'unreadCount'
        | 'unreadReminderAt'
        | 'disappearingSeconds'
        | 'shareHistory'
        | 'labels'
        | 'customListIds'
        | 'wallpaperId'
        | 'themeId'
        | 'draft'
      >
    >,
  ): Chat | undefined {
    const existing = this.getChatForUser(chatId, userId);
    if (!existing) return undefined;
    const now = new Date().toISOString();

    // Update per-member preferences
    this.db
      .prepare(`
        UPDATE chat_members
        SET pinned = ?, muted = ?, archived = ?, favorite = ?, unread_count = ?,
            unread_reminder_at = ?, labels_json = ?, custom_list_ids_json = ?, draft = ?, wallpaper = ?
        WHERE chat_id = ? AND user_id = ?
      `)
      .run(
        (patch.pinned ?? existing.pinned) ? 1 : 0,
        (patch.muted ?? existing.muted) ? 1 : 0,
        (patch.archived ?? existing.archived) ? 1 : 0,
        (patch.favorite ?? existing.favorite) ? 1 : 0,
        patch.unreadCount ?? existing.unreadCount,
        patch.unreadReminderAt ?? existing.unreadReminderAt ?? null,
        JSON.stringify(patch.labels ?? existing.labels ?? []),
        JSON.stringify(patch.customListIds ?? existing.customListIds ?? []),
        patch.draft ?? existing.draft ?? null,
        patch.wallpaperId ?? existing.wallpaperId ?? null,
        chatId,
        userId,
      );

    // Update shared chat metadata
    if (
      patch.title !== undefined ||
      patch.description !== undefined ||
      patch.disappearingSeconds !== undefined ||
      patch.shareHistory !== undefined ||
      patch.themeId !== undefined
    ) {
      this.db
        .prepare(`
          UPDATE chats
          SET title = ?, description = ?, disappearing_seconds = ?, share_history = ?, theme_id = ?, updated_at = ?
          WHERE id = ?
        `)
        .run(
          patch.title ?? existing.title,
          patch.description ?? existing.description ?? null,
          patch.disappearingSeconds ?? existing.disappearingSeconds,
          (patch.shareHistory ?? existing.shareHistory ?? true) ? 1 : 0,
          patch.themeId ?? existing.themeId ?? null,
          now,
          chatId,
        );
    }

    return this.getChatForUser(chatId, userId);
  }

  addGroupAnnouncement(chatId: string, authorId: string, body: string): Chat | undefined {
    const existing = this.getChatForUser(chatId, authorId);
    if (!existing) return undefined;
    const next: GroupAnnouncement[] = [
      { id: genId('ann'), authorId, body: body.trim(), pinned: true, createdAt: new Date().toISOString() },
      ...(existing.announcements ?? []),
    ];
    this.db
      .prepare('UPDATE chats SET announcements_json = ?, updated_at = ? WHERE id = ?')
      .run(JSON.stringify(next), new Date().toISOString(), chatId);
    return this.getChatForUser(chatId, authorId);
  }

  deleteChatForUser(chatId: string, userId: string): boolean {
    if (!this.isChatMember(chatId, userId)) return false;
    const res = this.db.prepare('DELETE FROM chat_members WHERE chat_id = ? AND user_id = ?').run(chatId, userId);
    const remaining = Number(this.db.prepare('SELECT COUNT(*) as c FROM chat_members WHERE chat_id = ?').get(chatId)?.c ?? 0);
    if (remaining === 0) {
      this.db.prepare('DELETE FROM chats WHERE id = ?').run(chatId);
    }
    return Number(res.changes) > 0;
  }

  // ---------- Messages ----------

  private mapMessage(row: Record<string, unknown>, viewerUserId?: string): Message {
    const recalledAt = row.recalled_at ? String(row.recalled_at) : undefined;
    const editedAt = row.edited_at ? String(row.edited_at) : undefined;
    const starredBy = parseJson<string[]>(row.starred_by_json, []);
    const deletedFor = parseJson<string[]>(row.deleted_for_json, []);
    const deliveredTo = parseJson<string[]>(row.delivered_to_json, []);
    const readBy = parseJson<string[]>(row.read_by_json, []);
    return {
      id: String(row.id),
      chatId: String(row.chat_id),
      senderId: String(row.sender_id),
      type: String(row.type) as MessageType,
      attachmentType: row.attachment_type ? (String(row.attachment_type) as AttachmentType) : undefined,
      body: String(row.body),
      replyToId: row.reply_to_id ? String(row.reply_to_id) : undefined,
      replyPrivately: Boolean(row.reply_privately),
      formatting: row.formatting ? (String(row.formatting) as Message['formatting']) : undefined,
      reactions: parseJson<Reaction[]>(row.reactions_json, []),
      deliveredTo,
      readBy,
      edited: Boolean(editedAt),
      editedAt,
      deleted: viewerUserId ? deletedFor.includes(viewerUserId) : false,
      deletedFor,
      pinned: Boolean(row.pinned),
      starred: viewerUserId ? starredBy.includes(viewerUserId) : starredBy.length > 0,
      starredBy,
      forwarded: Boolean(row.forwarded),
      viewOnce: Boolean(row.view_once),
      viewOnceOpened: Boolean(row.view_once_opened),
      scheduledFor: row.scheduled_for ? String(row.scheduled_for) : undefined,
      recalled: Boolean(recalledAt),
      recalledAt,
      expiresAt: row.expires_at ? String(row.expires_at) : undefined,
      location: row.location_json ? parseJson<LocationData | undefined>(row.location_json, undefined) : undefined,
      contactCard: row.contact_card_json ? parseJson<ContactCardData | undefined>(row.contact_card_json, undefined) : undefined,
      spamWarning: row.spam_warning_json ? parseJson<SpamWarningData | undefined>(row.spam_warning_json, undefined) : undefined,
      language: row.language ? String(row.language) : undefined,
      metadata: row.metadata_json ? parseJson<MessageMetadata>(row.metadata_json, {}) : undefined,
      createdAt: String(row.created_at),
    };
  }

  listMessages(chatId: string, viewerUserId: string): Message[] {
    const rows = this.db
      .prepare('SELECT * FROM messages WHERE chat_id = ? ORDER BY created_at ASC')
      .all(chatId);
    return rows
      .map((r) => this.mapMessage(r, viewerUserId))
      .filter((m) => !(m.deletedFor ?? []).includes(viewerUserId));
  }

  getMessage(messageId: string, viewerUserId?: string): Message | undefined {
    const row = this.db.prepare('SELECT * FROM messages WHERE id = ?').get(messageId);
    return row ? this.mapMessage(row, viewerUserId) : undefined;
  }

  createMessage(input: {
    chatId: string;
    senderId: string;
    type?: MessageType;
    attachmentType?: AttachmentType;
    body: string;
    replyToId?: string;
    replyPrivately?: boolean;
    formatting?: 'plain' | 'markdown';
    viewOnce?: boolean;
    scheduledFor?: string;
    forwarded?: boolean;
    location?: LocationData;
    contactCard?: ContactCardData;
    language?: string;
    metadata?: MessageMetadata;
  }): Message {
    const chatRow = this.db.prepare('SELECT disappearing_seconds FROM chats WHERE id = ?').get(input.chatId);
    if (!chatRow) throw new AuthError('Chat not found.', 404);
    const disappearingSeconds = Number(chatRow.disappearing_seconds ?? 0);

    const id = genId('m');
    const now = new Date().toISOString();
    const expiresAt =
      disappearingSeconds > 0
        ? new Date(Date.now() + disappearingSeconds * 1000).toISOString()
        : null;
    const type: MessageType = input.type ?? input.attachmentType ?? 'text';
    const attachmentType: AttachmentType = input.attachmentType ?? (type === 'system' ? 'text' : type);
    const spamWarning = detectSpamWarning(input.body);
    const language = input.language ?? (type === 'text' ? detectSimpleLanguage(input.body).language : undefined);

    this.db
      .prepare(`
        INSERT INTO messages (
          id, chat_id, sender_id, type, attachment_type, body, reply_to_id, reply_privately,
          formatting, metadata_json, reactions_json, delivered_to_json, read_by_json,
          edited_at, recalled_at, deleted_for_json, pinned, starred_by_json,
          forwarded, view_once, view_once_opened, scheduled_for, expires_at,
          location_json, contact_card_json, spam_warning_json, language, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, NULL, NULL, '[]', 0, '[]', ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        id,
        input.chatId,
        input.senderId,
        type,
        attachmentType,
        input.body,
        input.replyToId ?? null,
        input.replyPrivately ? 1 : 0,
        input.formatting ?? 'plain',
        input.metadata ? JSON.stringify(input.metadata) : null,
        JSON.stringify([input.senderId]),
        JSON.stringify([input.senderId]),
        input.forwarded ? 1 : 0,
        input.viewOnce ? 1 : 0,
        input.scheduledFor ?? null,
        expiresAt,
        input.location ? JSON.stringify(input.location) : null,
        input.contactCard ? JSON.stringify(input.contactCard) : null,
        spamWarning ? JSON.stringify(spamWarning) : null,
        language ?? null,
        now,
      );

    const preview =
      type === 'voice'
        ? `🎤 ${input.body}`
        : type === 'image'
          ? `📷 ${input.body}`
          : type === 'video'
            ? `🎬 ${input.body}`
            : type === 'file'
              ? `📎 ${input.body}`
              : type === 'location' || type === 'live_location'
                ? `📍 ${input.body}`
                : type === 'sticker' || type === 'gif'
                  ? `✨ ${input.body}`
                  : input.body;

    this.db
      .prepare('UPDATE chats SET last_message_preview = ?, last_message_at = ?, updated_at = ? WHERE id = ?')
      .run(preview.slice(0, 120), now, now, input.chatId);

    this.db
      .prepare('UPDATE chat_members SET unread_count = unread_count + 1 WHERE chat_id = ? AND user_id != ?')
      .run(input.chatId, input.senderId);

    return this.getMessage(id, input.senderId)!;
  }

  editMessage(messageId: string, actorUserId: string, body: string): Message | undefined {
    const existing = this.getMessage(messageId, actorUserId);
    if (!existing) return undefined;
    if (existing.senderId !== actorUserId) throw new AuthError('Only the sender can edit this message.', 403);
    const now = new Date().toISOString();
    this.db.prepare('UPDATE messages SET body = ?, edited_at = ? WHERE id = ?').run(body, now, messageId);
    return this.getMessage(messageId, actorUserId);
  }

  patchMessageFlags(
    messageId: string,
    actorUserId: string,
    patch: Partial<Pick<Message, 'pinned' | 'starred' | 'viewOnceOpened' | 'language'>>,
  ): Message | undefined {
    const existing = this.getMessage(messageId, actorUserId);
    if (!existing) return undefined;
    const starredBy = new Set(existing.starredBy ?? []);
    if (patch.starred === true) starredBy.add(actorUserId);
    if (patch.starred === false) starredBy.delete(actorUserId);
    this.db
      .prepare('UPDATE messages SET pinned = ?, starred_by_json = ?, view_once_opened = ?, language = ? WHERE id = ?')
      .run(
        (patch.pinned ?? existing.pinned) ? 1 : 0,
        JSON.stringify(Array.from(starredBy)),
        (patch.viewOnceOpened ?? existing.viewOnceOpened) ? 1 : 0,
        patch.language ?? existing.language ?? null,
        messageId,
      );
    return this.getMessage(messageId, actorUserId);
  }

  recallMessage(messageId: string, actorUserId: string): Message | undefined {
    const existing = this.getMessage(messageId, actorUserId);
    if (!existing) return undefined;
    if (existing.senderId !== actorUserId) throw new AuthError('Only the sender can recall this message.', 403);
    const now = new Date().toISOString();
    this.db
      .prepare("UPDATE messages SET recalled_at = ?, body = 'Message recalled' WHERE id = ?")
      .run(now, messageId);
    return this.getMessage(messageId, actorUserId);
  }

  deleteMessageForUser(messageId: string, userId: string, forEveryone = false): { ok: boolean; recalled?: Message } {
    const existing = this.getMessage(messageId, userId);
    if (!existing) return { ok: false };
    if (forEveryone && existing.senderId === userId) {
      const recalled = this.recallMessage(messageId, userId);
      return { ok: true, recalled };
    }
    const deletedFor = new Set(existing.deletedFor ?? []);
    deletedFor.add(userId);
    this.db
      .prepare('UPDATE messages SET deleted_for_json = ? WHERE id = ?')
      .run(JSON.stringify(Array.from(deletedFor)), messageId);
    return { ok: true };
  }

  toggleReaction(messageId: string, emoji: string, userId: string): Message | undefined {
    const msg = this.getMessage(messageId, userId);
    if (!msg) return undefined;
    const reactions = [...msg.reactions];
    const idx = reactions.findIndex((r) => r.emoji === emoji);
    if (idx === -1) {
      reactions.push({ emoji, userIds: [userId] });
    } else {
      const has = reactions[idx].userIds.includes(userId);
      const nextUsers = has ? reactions[idx].userIds.filter((id) => id !== userId) : [...reactions[idx].userIds, userId];
      if (nextUsers.length === 0) reactions.splice(idx, 1);
      else reactions[idx] = { emoji, userIds: nextUsers };
    }
    this.db.prepare('UPDATE messages SET reactions_json = ? WHERE id = ?').run(JSON.stringify(reactions), messageId);
    return this.getMessage(messageId, userId);
  }

  markMessagesDelivered(chatId: string, messageIds: string[], userId: string): string[] {
    const stmt = this.db.prepare('SELECT id, delivered_to_json FROM messages WHERE id = ? AND chat_id = ?');
    const upd = this.db.prepare('UPDATE messages SET delivered_to_json = ? WHERE id = ?');
    const updated: string[] = [];
    for (const id of messageIds) {
      const row = stmt.get(id, chatId);
      if (!row) continue;
      const delivered = parseJson<string[]>(row.delivered_to_json, []);
      if (!delivered.includes(userId)) {
        delivered.push(userId);
        upd.run(JSON.stringify(delivered), id);
        updated.push(id);
      }
    }
    return updated;
  }

  markMessagesRead(chatId: string, messageIds: string[], userId: string): string[] {
    const stmt = this.db.prepare('SELECT id, delivered_to_json, read_by_json FROM messages WHERE id = ? AND chat_id = ?');
    const upd = this.db.prepare('UPDATE messages SET delivered_to_json = ?, read_by_json = ? WHERE id = ?');
    const updated: string[] = [];
    for (const id of messageIds) {
      const row = stmt.get(id, chatId);
      if (!row) continue;
      const delivered = parseJson<string[]>(row.delivered_to_json, []);
      const readBy = parseJson<string[]>(row.read_by_json, []);
      let changed = false;
      if (!delivered.includes(userId)) {
        delivered.push(userId);
        changed = true;
      }
      if (!readBy.includes(userId)) {
        readBy.push(userId);
        changed = true;
        updated.push(id);
      }
      if (changed) {
        upd.run(JSON.stringify(delivered), JSON.stringify(readBy), id);
      }
    }
    this.db
      .prepare('UPDATE chat_members SET unread_count = 0, last_read_at = ? WHERE chat_id = ? AND user_id = ?')
      .run(new Date().toISOString(), chatId, userId);
    return updated;
  }

  votePoll(messageId: string, optionId: string, userId: string): Message | undefined {
    const msg = this.getMessage(messageId, userId);
    if (!msg || !msg.metadata?.poll) return undefined;
    const poll = structuredClone(msg.metadata.poll);
    for (const opt of poll.options) {
      if (!poll.multipleChoice && opt.id !== optionId) {
        opt.voterIds = opt.voterIds.filter((id) => id !== userId);
      }
      if (opt.id === optionId) {
        if (opt.voterIds.includes(userId)) opt.voterIds = opt.voterIds.filter((id) => id !== userId);
        else opt.voterIds.push(userId);
      }
    }
    const nextMeta: MessageMetadata = { ...msg.metadata, poll };
    this.db.prepare('UPDATE messages SET metadata_json = ? WHERE id = ?').run(JSON.stringify(nextMeta), messageId);
    return this.getMessage(messageId, userId);
  }

  // ---------- Statuses (24h TTL, visible to self + contacts) ----------

  listStatusesForUser(userId: string): StatusItem[] {
    const now = new Date().toISOString();
    const visibleIds = Array.from(new Set([userId, ...this.getContactUserIds(userId)]));
    const placeholders = visibleIds.map(() => '?').join(',');
    const rows = this.db
      .prepare(`SELECT * FROM statuses WHERE expires_at > ? AND user_id IN (${placeholders}) ORDER BY created_at DESC`)
      .all(now, ...visibleIds);
    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      type: String(r.type) as StatusItem['type'],
      caption: String(r.caption),
      mediaUrl: r.media_url ? String(r.media_url) : undefined,
      bgColor: r.bg_color ? String(r.bg_color) : undefined,
      audience: String(r.audience ?? 'contacts') as PrivacyVisibility,
      viewedBy: parseJson<string[]>(r.viewed_by_json, []),
      reactions: parseJson<Reaction[]>(r.reactions_json, []),
      expiresAt: String(r.expires_at),
      createdAt: String(r.created_at),
    }));
  }

  createStatus(
    userId: string,
    input: { type?: StatusItem['type']; caption: string; mediaUrl?: string; bgColor?: string; audience?: PrivacyVisibility },
  ): StatusItem {
    const id = genId('st');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
    this.db
      .prepare(`
        INSERT INTO statuses (id, user_id, type, caption, media_url, bg_color, audience, viewed_by_json, reactions_json, expires_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?)
      `)
      .run(
        id,
        userId,
        input.type ?? 'text',
        input.caption,
        input.mediaUrl ?? null,
        input.bgColor ?? 'linear-gradient(135deg, #1E3A8A, #14B8A6)',
        input.audience ?? 'contacts',
        JSON.stringify([userId]),
        expiresAt,
        now.toISOString(),
      );
    return this.listStatusesForUser(userId).find((s) => s.id === id)!;
  }

  markStatusViewed(statusId: string, userId: string): StatusItem | undefined {
    const row = this.db.prepare('SELECT * FROM statuses WHERE id = ?').get(statusId);
    if (!row) return undefined;
    const viewedBy = parseJson<string[]>(row.viewed_by_json, []);
    if (!viewedBy.includes(userId)) {
      viewedBy.push(userId);
      this.db.prepare('UPDATE statuses SET viewed_by_json = ? WHERE id = ?').run(JSON.stringify(viewedBy), statusId);
    }
    return this.listStatusesForUser(userId).find((s) => s.id === statusId);
  }

  // ---------- Moments ----------

  listMoments(): MomentPost[] {
    const rows = this.db.prepare('SELECT * FROM moments ORDER BY created_at DESC').all();
    const commentStmt = this.db.prepare('SELECT * FROM moment_comments WHERE moment_id = ? ORDER BY created_at ASC');
    return rows.map((r) => {
      const id = String(r.id);
      const commentRows = commentStmt.all(id);
      const comments: MomentComment[] = commentRows.map((c) => ({
        id: String(c.id),
        momentId: String(c.moment_id),
        userId: String(c.user_id),
        body: String(c.body),
        replyToUserId: c.reply_to_user_id ? String(c.reply_to_user_id) : undefined,
        createdAt: String(c.created_at),
      }));
      return {
        id,
        authorId: String(r.author_id),
        body: String(r.body),
        mediaUrls: parseJson<string[]>(r.media_urls_json, []),
        locationLabel: r.location_label ? String(r.location_label) : undefined,
        hashtags: parseJson<string[]>(r.hashtags_json, []),
        likedBy: parseJson<string[]>(r.liked_by_json, []),
        reactions: parseJson<Reaction[]>(r.reactions_json, []),
        reposts: Number(r.reposts ?? 0),
        comments,
        visibility: String(r.visibility) as MomentPost['visibility'],
        createdAt: String(r.created_at),
      };
    });
  }

  createMoment(
    authorId: string,
    input: { body: string; mediaUrls?: string[]; locationLabel?: string; hashtags?: string[]; visibility?: MomentPost['visibility'] },
  ): MomentPost {
    const id = genId('mom');
    const now = new Date().toISOString();
    this.db
      .prepare(`
        INSERT INTO moments (id, author_id, body, media_urls_json, location_label, hashtags_json, liked_by_json, reactions_json, reposts, visibility, created_at)
        VALUES (?, ?, ?, ?, ?, ?, '[]', '[]', 0, ?, ?)
      `)
      .run(id, authorId, input.body, JSON.stringify(input.mediaUrls ?? []), input.locationLabel ?? null, JSON.stringify(input.hashtags ?? []), input.visibility ?? 'everyone', now);
    return this.listMoments().find((m) => m.id === id)!;
  }

  toggleMomentLike(momentId: string, userId: string): MomentPost | undefined {
    const row = this.db.prepare('SELECT liked_by_json FROM moments WHERE id = ?').get(momentId);
    if (!row) return undefined;
    const likedBy = parseJson<string[]>(row.liked_by_json, []);
    const next = likedBy.includes(userId) ? likedBy.filter((id) => id !== userId) : [...likedBy, userId];
    this.db.prepare('UPDATE moments SET liked_by_json = ? WHERE id = ?').run(JSON.stringify(next), momentId);
    return this.listMoments().find((m) => m.id === momentId);
  }

  addMomentComment(momentId: string, userId: string, body: string, replyToUserId?: string): MomentPost | undefined {
    const exists = this.db.prepare('SELECT id FROM moments WHERE id = ?').get(momentId);
    if (!exists) return undefined;
    this.db
      .prepare('INSERT INTO moment_comments (id, moment_id, user_id, body, reply_to_user_id, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(genId('mc'), momentId, userId, body, replyToUserId ?? null, new Date().toISOString());
    return this.listMoments().find((m) => m.id === momentId);
  }

  // ---------- Calls & Call Links ----------

  listCallsForUser(userId: string): CallRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM calls WHERE caller_id = ? OR callee_id = ? ORDER BY started_at DESC LIMIT 100')
      .all(userId, userId);
    return rows.map((r) => {
      const callerId = String(r.caller_id);
      const calleeId = r.callee_id ? String(r.callee_id) : '';
      const isOutgoing = callerId === userId;
      const rawStatus = String(r.status);
      const status: CallRecord['status'] =
        rawStatus === 'ended' || rawStatus === 'answered' || rawStatus === 'completed'
          ? 'completed'
          : rawStatus === 'missed'
            ? 'missed'
            : rawStatus === 'rejected'
              ? 'rejected'
              : 'ongoing';
      return {
        id: String(r.id),
        chatId: r.chat_id ? String(r.chat_id) : undefined,
        peerId: isOutgoing ? calleeId : callerId,
        type: String(r.type) as CallRecord['type'],
        direction: isOutgoing ? 'outgoing' : 'incoming',
        status,
        durationSec: Number(r.duration_sec ?? 0),
        isGroup: Boolean(r.is_group),
        participantIds: parseJson<string[]>(r.participant_ids_json, []),
        quality: String(r.quality ?? 'auto') as CallRecord['quality'],
        startedAt: String(r.started_at),
        endedAt: r.ended_at ? String(r.ended_at) : undefined,
      };
    });
  }

  createOrUpdateCall(input: {
    id?: string;
    chatId?: string;
    callerId: string;
    calleeId?: string;
    type: CallRecord['type'];
    status: 'ringing' | 'answered' | 'missed' | 'rejected' | 'ended';
    durationSec?: number;
    isGroup?: boolean;
    participantIds?: string[];
    quality?: CallRecord['quality'];
  }): string {
    const id = input.id || genId('call');
    const existing = this.db.prepare('SELECT * FROM calls WHERE id = ?').get(id);
    const now = new Date().toISOString();
    if (!existing) {
      this.db
        .prepare(`
          INSERT INTO calls (id, chat_id, caller_id, callee_id, type, status, duration_sec, is_group, participant_ids_json, quality, started_at, ended_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          id,
          input.chatId ?? null,
          input.callerId,
          input.calleeId ?? null,
          input.type,
          input.status,
          input.durationSec ?? 0,
          input.isGroup ? 1 : 0,
          JSON.stringify(input.participantIds ?? []),
          input.quality ?? 'auto',
          now,
          input.status === 'ended' || input.status === 'rejected' || input.status === 'missed' ? now : null,
        );
    } else {
      const endedAt =
        input.status === 'ended' || input.status === 'rejected' || input.status === 'missed' ? now : (existing.ended_at as string | null);
      const startedMs = Date.parse(String(existing.started_at));
      const computedDuration =
        input.durationSec !== undefined
          ? input.durationSec
          : endedAt && !Number.isNaN(startedMs) && String(existing.status) === 'answered'
            ? Math.max(0, Math.round((Date.parse(endedAt) - startedMs) / 1000))
            : Number(existing.duration_sec ?? 0);
      this.db
        .prepare('UPDATE calls SET status = ?, duration_sec = ?, ended_at = ? WHERE id = ?')
        .run(input.status, computedDuration, endedAt, id);
    }
    return id;
  }

  listCallLinks(userId?: string): CallLink[] {
    const rows = userId
      ? this.db.prepare('SELECT * FROM call_links WHERE created_by = ? ORDER BY created_at DESC').all(userId)
      : this.db.prepare('SELECT * FROM call_links ORDER BY created_at DESC').all();
    return rows.map((r) => ({
      id: String(r.id),
      code: String(r.code),
      url: String(r.url),
      title: String(r.title),
      isVideo: Boolean(r.is_video),
      createdBy: String(r.created_by),
      active: Boolean(r.active),
      expiresAt: r.expires_at ? String(r.expires_at) : undefined,
      createdAt: String(r.created_at),
    }));
  }

  createCallLink(userId: string, input: { title?: string; isVideo?: boolean }): CallLink {
    const id = genId('clink');
    const code = `vela-${crypto.randomBytes(3).toString('hex')}`;
    const url = `https://vela.app/call/${code}`;
    const now = new Date().toISOString();
    this.db
      .prepare('INSERT INTO call_links (id, code, url, title, is_video, created_by, active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)')
      .run(id, code, url, input.title?.trim() || 'Instant Vela Call', input.isVideo === false ? 0 : 1, userId, now);
    return this.listCallLinks(userId).find((l) => l.id === id)!;
  }

  // ---------- Communities ----------

  listCommunitiesForUser(userId: string): Community[] {
    const rows = this.db.prepare('SELECT * FROM communities ORDER BY created_at DESC').all();
    return rows
      .map((r) => ({
        id: String(r.id),
        name: String(r.name),
        description: String(r.description),
        avatarUrl: String(r.avatar_url),
        bannerUrl: r.banner_url ? String(r.banner_url) : undefined,
        ownerId: String(r.owner_id),
        memberIds: parseJson<string[]>(r.member_ids_json, []),
        chatIds: parseJson<string[]>(r.chat_ids_json, []),
        verified: Boolean(r.verified),
        createdAt: String(r.created_at),
      }))
      .filter((c) => c.ownerId === userId || c.memberIds.includes(userId));
  }

  // ---------- User Settings & Export ----------

  getUserSecuritySettings(userId: string): SecuritySettings {
    const row = this.db.prepare('SELECT security_json FROM users WHERE id = ?').get(userId);
    return { ...seedSecuritySettings, ...parseJson<Partial<SecuritySettings>>(row?.security_json, {}) };
  }

  updateUserSecuritySettings(userId: string, patch: Partial<SecuritySettings>): SecuritySettings {
    const next = { ...this.getUserSecuritySettings(userId), ...patch };
    this.db.prepare('UPDATE users SET security_json = ? WHERE id = ?').run(JSON.stringify(next), userId);
    return next;
  }

  getUserNotificationSettings(userId: string): NotificationSettings {
    const row = this.db.prepare('SELECT notification_json FROM users WHERE id = ?').get(userId);
    const saved = parseJson<Partial<NotificationSettings>>(row?.notification_json, {});
    return {
      ...seedNotificationSettings,
      ...saved,
      types: { ...seedNotificationSettings.types, ...(saved.types ?? {}) },
    };
  }

  updateUserNotificationSettings(userId: string, patch: Partial<NotificationSettings>): NotificationSettings {
    const cur = this.getUserNotificationSettings(userId);
    const next: NotificationSettings = {
      ...cur,
      ...patch,
      types: { ...cur.types, ...(patch.types ?? {}) },
    };
    this.db.prepare('UPDATE users SET notification_json = ? WHERE id = ?').run(JSON.stringify(next), userId);
    return next;
  }

  exportBackupForUser(userId: string): BackupPayload {
    const chats = this.listChatsForUser(userId);
    const messages = chats.flatMap((c) => this.listMessages(c.id, userId));
    return {
      version: '3.0.0',
      exportedAt: new Date().toISOString(),
      user: this.getUserById(userId)!,
      contacts: this.listContacts(userId),
      chats,
      messages,
      communities: this.listCommunitiesForUser(userId),
      statuses: this.listStatusesForUser(userId),
      moments: this.listMoments(),
      shortVideos: this.listShortVideos(),
      calls: this.listCallsForUser(userId),
      callLinks: this.listCallLinks(userId),
      reports: this.listReports(userId),
      businessProfiles: this.listBusinessProfiles(),
      products: this.listProducts(),
      coupons: this.listCoupons(),
      appointments: this.listAppointments(),
      quickReplies: this.listQuickReplies(),
      securitySettings: this.getUserSecuritySettings(userId),
      notificationSettings: this.getUserNotificationSettings(userId),
    };
  }

  // ---------- Non-user Catalog Endpoints ----------

  listCreators(): CreatorProfile[] {
    return this.db.prepare('SELECT * FROM creators ORDER BY live DESC, followers DESC').all().map((r) => ({
      id: String(r.id),
      userId: r.user_id ? String(r.user_id) : undefined,
      handle: String(r.handle),
      displayName: String(r.display_name),
      avatarUrl: String(r.avatar_url),
      bio: String(r.bio),
      category: String(r.category),
      followers: Number(r.followers),
      following: Boolean(r.following),
      verified: Boolean(r.verified),
      live: Boolean(r.live),
      totalViews: Number(r.total_views),
    }));
  }

  toggleFollowCreator(creatorId: string): CreatorProfile | undefined {
    const row = this.db.prepare('SELECT * FROM creators WHERE id = ?').get(creatorId);
    if (!row) return undefined;
    const next = !Boolean(row.following);
    const followers = Math.max(0, Number(row.followers) + (next ? 1 : -1));
    this.db.prepare('UPDATE creators SET following = ?, followers = ? WHERE id = ?').run(next ? 1 : 0, followers, creatorId);
    return this.listCreators().find((c) => c.id === creatorId);
  }

  listShortVideos(): ShortVideo[] {
    const rows = this.db.prepare('SELECT * FROM short_videos ORDER BY created_at DESC').all();
    const cStmt = this.db.prepare('SELECT * FROM short_video_comments WHERE video_id = ? ORDER BY created_at ASC');
    return rows.map((r) => {
      const id = String(r.id);
      const comments: ShortVideoComment[] = cStmt.all(id).map((c) => ({
        id: String(c.id),
        videoId: String(c.video_id),
        userId: String(c.user_id),
        body: String(c.body),
        createdAt: String(c.created_at),
      }));
      return {
        id,
        creatorId: String(r.creator_id),
        title: String(r.title),
        caption: String(r.caption),
        coverUrl: String(r.cover_url),
        videoUrl: r.video_url ? String(r.video_url) : undefined,
        durationSec: Number(r.duration_sec),
        hashtags: parseJson<string[]>(r.hashtags_json, []),
        likedBy: parseJson<string[]>(r.liked_by_json, []),
        comments,
        views: Number(r.views),
        reposts: Number(r.reposts),
        createdAt: String(r.created_at),
      };
    });
  }

  toggleShortVideoLike(videoId: string, userId: string): ShortVideo | undefined {
    const row = this.db.prepare('SELECT liked_by_json FROM short_videos WHERE id = ?').get(videoId);
    if (!row) return undefined;
    const liked = parseJson<string[]>(row.liked_by_json, []);
    const next = liked.includes(userId) ? liked.filter((id) => id !== userId) : [...liked, userId];
    this.db.prepare('UPDATE short_videos SET liked_by_json = ? WHERE id = ?').run(JSON.stringify(next), videoId);
    return this.listShortVideos().find((v) => v.id === videoId);
  }

  addShortVideoComment(videoId: string, userId: string, body: string): ShortVideo | undefined {
    if (!this.db.prepare('SELECT id FROM short_videos WHERE id = ?').get(videoId)) return undefined;
    this.db
      .prepare('INSERT INTO short_video_comments (id, video_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(genId('svc'), videoId, userId, body.trim(), new Date().toISOString());
    return this.listShortVideos().find((v) => v.id === videoId);
  }

  listLiveStreams(): LiveStream[] {
    return this.db.prepare('SELECT * FROM live_streams ORDER BY active DESC, viewers DESC').all().map((r) => ({
      id: String(r.id),
      creatorId: String(r.creator_id),
      title: String(r.title),
      category: String(r.category),
      coverUrl: String(r.cover_url),
      active: Boolean(r.active),
      viewers: Number(r.viewers),
      tags: parseJson<string[]>(r.tags_json, []),
      startedAt: String(r.started_at),
    }));
  }

  listReports(reporterId?: string): ContentReport[] {
    const rows = reporterId
      ? this.db.prepare('SELECT * FROM reports WHERE reporter_id = ? ORDER BY created_at DESC').all(reporterId)
      : this.db.prepare('SELECT * FROM reports ORDER BY created_at DESC').all();
    return rows.map((r) => ({
      id: String(r.id),
      targetType: String(r.target_type) as ReportTargetType,
      targetId: String(r.target_id),
      reason: String(r.reason),
      details: r.details ? String(r.details) : undefined,
      reporterId: String(r.reporter_id),
      status: String(r.status) as ContentReport['status'],
      createdAt: String(r.created_at),
    }));
  }

  createReport(reporterId: string, input: { targetType: ReportTargetType; targetId: string; reason: string; details?: string }): ContentReport {
    const id = genId('rep');
    const now = new Date().toISOString();
    this.db
      .prepare('INSERT INTO reports (id, target_type, target_id, reason, details, reporter_id, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, input.targetType, input.targetId, input.reason.trim(), input.details ?? null, reporterId, 'submitted', now);
    return this.listReports(reporterId).find((r) => r.id === id)!;
  }

  listStickerPacks(): StickerPack[] {
    return this.db.prepare('SELECT * FROM sticker_packs ORDER BY favorite DESC, installed DESC').all().map((r) => ({
      id: String(r.id),
      name: String(r.name),
      description: String(r.description),
      author: String(r.author),
      icon: String(r.icon),
      isAnimated: Boolean(r.is_animated),
      installed: Boolean(r.installed),
      favorite: Boolean(r.favorite),
      stickers: parseJson<StickerPack['stickers']>(r.stickers_json, []),
    }));
  }

  listGifs(query = ''): GifItem[] {
    const q = query.trim().toLowerCase();
    return this.db.prepare('SELECT * FROM gifs').all()
      .map((r) => ({
        id: String(r.id),
        title: String(r.title),
        category: String(r.category),
        tags: parseJson<string[]>(r.tags_json, []),
        previewUrl: String(r.preview_url),
      }))
      .filter((g) => !q || g.title.toLowerCase().includes(q) || g.category.toLowerCase().includes(q) || g.tags.some((t) => t.toLowerCase().includes(q)));
  }

  listWallpapers(): WallpaperOption[] {
    return this.db.prepare('SELECT * FROM wallpapers').all().map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      previewCss: String(r.preview_css),
      isDark: Boolean(r.is_dark),
    }));
  }

  listThemes(): ThemeOption[] {
    return this.db.prepare('SELECT * FROM themes').all().map((r) => ({
      id: String(r.id),
      name: String(r.name),
      mode: String(r.mode) as ThemeOption['mode'],
      primaryHex: String(r.primary_hex),
      accentHex: String(r.accent_hex),
      surfaceCss: String(r.surface_css),
    }));
  }

  listOfficialAccounts(): OfficialAccount[] {
    return this.db.prepare('SELECT * FROM official_accounts ORDER BY following DESC, follower_count DESC').all().map((r) => ({
      id: String(r.id),
      name: String(r.name),
      handle: String(r.handle),
      category: String(r.category),
      description: String(r.description),
      avatarUrl: String(r.avatar_url),
      bannerUrl: r.banner_url ? String(r.banner_url) : undefined,
      verified: Boolean(r.verified),
      followerCount: Number(r.follower_count),
      following: Boolean(r.following),
      notificationsEnabled: Boolean(r.notifications_enabled),
      latestPosts: parseJson<OfficialAccount['latestPosts']>(r.latest_posts_json, []),
    }));
  }

  toggleFollowOfficialAccount(id: string): OfficialAccount | undefined {
    const row = this.db.prepare('SELECT * FROM official_accounts WHERE id = ?').get(id);
    if (!row) return undefined;
    const nextFollowing = !Boolean(row.following);
    const nextCount = Number(row.follower_count) + (nextFollowing ? 1 : -1);
    this.db.prepare('UPDATE official_accounts SET following = ?, follower_count = ? WHERE id = ?').run(nextFollowing ? 1 : 0, Math.max(0, nextCount), id);
    return this.listOfficialAccounts().find((o) => o.id === id);
  }

  listMiniPrograms(): MiniProgramMeta[] {
    return this.db.prepare('SELECT * FROM mini_programs ORDER BY pinned DESC, rating DESC').all().map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      description: String(r.description),
      icon: String(r.icon),
      accentColor: String(r.accent_color),
      url: String(r.url),
      pinned: Boolean(r.pinned),
      rating: Number(r.rating),
      activeUsersLabel: String(r.active_users_label),
    }));
  }

  listMiniGames(): MiniGameMeta[] {
    return this.db.prepare('SELECT * FROM mini_games ORDER BY rating DESC').all().map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      description: String(r.description),
      icon: String(r.icon),
      accentColor: String(r.accent_color),
      rating: Number(r.rating),
      playersLabel: String(r.players_label),
      playableKey: String(r.playable_key) as MiniGameMeta['playableKey'],
    }));
  }

  listBusinessProfiles(): BusinessProfile[] {
    return this.db.prepare('SELECT * FROM business_profiles').all().map((r) => ({
      id: String(r.id),
      name: String(r.name),
      handle: String(r.handle),
      category: String(r.category),
      description: String(r.description),
      address: String(r.address),
      phone: String(r.phone),
      email: String(r.email),
      website: r.website ? String(r.website) : undefined,
      hours: String(r.hours),
      avatarUrl: String(r.avatar_url),
      verified: Boolean(r.verified),
      autoGreeting: parseJson(r.auto_greeting_json, { enabled: false, message: '' }),
      awayMessage: parseJson(r.away_message_json, { enabled: false, message: '' }),
      customerLabels: parseJson(r.customer_labels_json, []),
    }));
  }

  updateBusinessProfile(id: string, patch: Partial<BusinessProfile>): BusinessProfile | undefined {
    const existing = this.listBusinessProfiles().find((b) => b.id === id);
    if (!existing) return undefined;
    this.db
      .prepare(`
        UPDATE business_profiles
        SET name = ?, category = ?, description = ?, address = ?, phone = ?, email = ?, website = ?, hours = ?,
            auto_greeting_json = ?, away_message_json = ?, customer_labels_json = ?
        WHERE id = ?
      `)
      .run(
        patch.name ?? existing.name,
        patch.category ?? existing.category,
        patch.description ?? existing.description,
        patch.address ?? existing.address,
        patch.phone ?? existing.phone,
        patch.email ?? existing.email,
        patch.website ?? existing.website ?? null,
        patch.hours ?? existing.hours,
        JSON.stringify(patch.autoGreeting ?? existing.autoGreeting),
        JSON.stringify(patch.awayMessage ?? existing.awayMessage),
        JSON.stringify(patch.customerLabels ?? existing.customerLabels),
        id,
      );
    return this.listBusinessProfiles().find((b) => b.id === id);
  }

  listProducts(): ProductItem[] {
    return this.db.prepare('SELECT * FROM products').all().map((r) => ({
      id: String(r.id),
      businessId: String(r.business_id),
      name: String(r.name),
      sku: r.sku ? String(r.sku) : undefined,
      description: String(r.description),
      priceLabel: String(r.price_label),
      category: String(r.category),
      imageUrl: String(r.image_url),
      inStock: Boolean(r.in_stock),
      inquiryCount: Number(r.inquiry_count),
      tags: parseJson<string[]>(r.tags_json, []),
    }));
  }

  createProduct(input: Omit<ProductItem, 'id' | 'inquiryCount'>): ProductItem {
    const id = genId('prod');
    this.db
      .prepare(`
        INSERT INTO products (id, business_id, name, sku, description, price_label, category, image_url, in_stock, inquiry_count, tags_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
      `)
      .run(id, input.businessId, input.name, input.sku ?? null, input.description, input.priceLabel || 'Catalog Inquiry', input.category, input.imageUrl, input.inStock ? 1 : 0, JSON.stringify(input.tags ?? []));
    return this.listProducts().find((p) => p.id === id)!;
  }

  deleteProduct(id: string): boolean {
    return Number(this.db.prepare('DELETE FROM products WHERE id = ?').run(id).changes) > 0;
  }

  listCoupons(): Coupon[] {
    return this.db.prepare('SELECT * FROM coupons').all().map((r) => ({
      id: String(r.id),
      code: String(r.code),
      title: String(r.title),
      description: String(r.description),
      businessName: String(r.business_name),
      discountLabel: String(r.discount_label),
      expiresAt: String(r.expires_at),
      claimed: Boolean(r.claimed),
      redeemed: Boolean(r.redeemed),
    }));
  }

  claimCoupon(id: string): Coupon | undefined {
    const res = this.db.prepare('UPDATE coupons SET claimed = 1 WHERE id = ?').run(id);
    if (Number(res.changes) === 0) return undefined;
    return this.listCoupons().find((c) => c.id === id);
  }

  listAppointments(): Appointment[] {
    return this.db.prepare('SELECT * FROM appointments ORDER BY created_at DESC').all().map((r) => ({
      id: String(r.id),
      serviceName: String(r.service_name),
      providerName: String(r.provider_name),
      category: String(r.category),
      date: String(r.date),
      timeSlot: String(r.time_slot),
      notes: r.notes ? String(r.notes) : undefined,
      status: String(r.status) as Appointment['status'],
      createdAt: String(r.created_at),
    }));
  }

  createAppointment(input: Omit<Appointment, 'id' | 'status' | 'createdAt'>): Appointment {
    const id = genId('appt');
    const now = new Date().toISOString();
    this.db
      .prepare('INSERT INTO appointments (id, service_name, provider_name, category, date, time_slot, notes, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, input.serviceName, input.providerName, input.category, input.date, input.timeSlot, input.notes ?? null, 'confirmed', now);
    return this.listAppointments().find((a) => a.id === id)!;
  }

  listTravelServices(): TravelService[] {
    return this.db.prepare('SELECT * FROM travel_services').all().map((r) => ({
      id: String(r.id),
      type: String(r.type) as TravelService['type'],
      title: String(r.title),
      provider: String(r.provider),
      subtitle: String(r.subtitle),
      statusLabel: String(r.status_label),
      priceHint: String(r.price_hint),
      icon: String(r.icon),
      url: String(r.url),
    }));
  }

  listPublicServices(): PublicService[] {
    return this.db.prepare('SELECT * FROM public_services').all().map((r) => ({
      id: String(r.id),
      category: String(r.category) as PublicService['category'],
      title: String(r.title),
      description: String(r.description),
      statusLabel: String(r.status_label),
      linkUrl: String(r.link_url),
      updatedAt: String(r.updated_at),
    }));
  }

  listQuickReplies(): QuickReply[] {
    return this.db.prepare('SELECT * FROM quick_replies ORDER BY shortcut ASC').all().map((r) => ({
      id: String(r.id),
      shortcut: String(r.shortcut),
      title: String(r.title),
      body: String(r.body),
      category: String(r.category),
    }));
  }

  createQuickReply(input: Omit<QuickReply, 'id'>): QuickReply {
    const id = genId('qr');
    this.db
      .prepare('INSERT INTO quick_replies (id, shortcut, title, body, category) VALUES (?, ?, ?, ?, ?)')
      .run(id, input.shortcut.startsWith('/') ? input.shortcut : `/${input.shortcut}`, input.title, input.body, input.category);
    return this.listQuickReplies().find((q) => q.id === id)!;
  }

  integratedSearchForUser(userId: string, rawQuery: string): IntegratedSearchResult {
    const q = rawQuery.trim().toLowerCase();
    const match = (val?: string | null) => Boolean(val && (!q || val.toLowerCase().includes(q)));

    const userChats = this.listChatsForUser(userId);
    const userChatIds = new Set(userChats.map((c) => c.id));
    const userMessages = userChatIds.size
      ? this.db
          .prepare(`SELECT * FROM messages WHERE chat_id IN (${Array.from(userChatIds).map(() => '?').join(',')}) ORDER BY created_at DESC LIMIT 200`)
          .all(...Array.from(userChatIds))
          .map((r) => this.mapMessage(r, userId))
          .filter((m) => !(m.deletedFor ?? []).includes(userId) && match(m.body))
          .slice(0, 20)
      : [];

    return {
      query: rawQuery,
      chats: userChats.filter((c) => match(c.title) || match(c.lastMessagePreview) || (c.labels ?? []).some((l) => match(l))),
      messages: userMessages,
      contacts: this.listContacts(userId).filter((c) => match(c.displayName) || match(c.handle) || match(c.bio)),
      moments: this.listMoments().filter((m) => match(m.body) || (m.hashtags ?? []).some((h) => match(h))),
      shortVideos: this.listShortVideos().filter((v) => match(v.title) || match(v.caption) || v.hashtags.some((h) => match(h))),
      officialAccounts: this.listOfficialAccounts().filter((o) => match(o.name) || match(o.description) || match(o.category)),
      miniPrograms: this.listMiniPrograms().filter((m) => match(m.name) || match(m.description) || match(m.category)),
      miniGames: this.listMiniGames().filter((g) => match(g.name) || match(g.description) || match(g.category)),
      businesses: this.listBusinessProfiles().filter((b) => match(b.name) || match(b.description) || match(b.category)),
      products: this.listProducts().filter((p) => match(p.name) || match(p.description) || match(p.category)),
      services: this.listPublicServices().filter((s) => match(s.title) || match(s.description) || match(s.category)),
      travelServices: this.listTravelServices().filter((t) => match(t.title) || match(t.subtitle) || match(t.provider)),
    };
  }
}

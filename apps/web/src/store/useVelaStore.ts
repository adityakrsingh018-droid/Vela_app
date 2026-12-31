import { create } from 'zustand';
import {
  ActiveCall,
  AiChatMessage,
  AppointmentItem,
  BackupStatus,
  BroadcastList,
  BusinessProduct,
  BusinessProfile,
  CallQualityMode,
  CallRecord,
  Chat,
  ChatFolder,
  ChatListGroup,
  Contact,
  CouponItem,
  CreatorProfile,
  CustomerLabel,
  CustomerRecord,
  INITIAL_APPOINTMENTS,
  INITIAL_BACKUP_STATUS,
  INITIAL_BROADCASTS,
  INITIAL_BUSINESS_PRODUCTS,
  INITIAL_BUSINESS_PROFILE,
  INITIAL_COUPONS,
  INITIAL_CREATORS,
  INITIAL_CUSTOMERS,
  INITIAL_LIVE_ROOMS,
  INITIAL_MINI_GAMES,
  INITIAL_MINI_PROGRAMS,
  INITIAL_NOTIFICATIONS,
  INITIAL_OFFICIAL_ACCOUNTS,
  INITIAL_PUBLIC_SERVICES,
  INITIAL_QUICK_REPLIES,
  INITIAL_REPORTS,
  INITIAL_SHORT_VIDEOS,
  INITIAL_STICKER_PACKS,
  INITIAL_TRAVEL,
  INITIAL_UTILITIES,
  LiveStreamRoom,
  Message,
  MessagePoll,
  MiniGame,
  MiniProgram,
  MomentPost,
  MomentPrivacy,
  NavTab,
  NotificationSettings,
  OfficialAccount,
  PublicServiceItem,
  QuickReply,
  ScheduledMessage,
  SecurityReport,
  ShortVideo,
  StatusItem,
  STICKER_PACK,
  StickerItem,
  StickerPack,
  TravelItem,
  UserProfile,
  UtilitySettings,
} from '../lib/demoData';
import {
  api,
  type AuthUserDto,
  type ContactRequestDto,
  getAuthToken,
  setAuthToken,
} from '../lib/api';
import { disconnectSocket, getSocket } from '../lib/socket';

export * from '../lib/demoData';

const uid = (prefix = 'id') => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const SUSPICIOUS_URL_REGEX = /(bit\.ly|tinyurl\.com|free-gift|login-verify|claim-prize|http:\/\/\d+\.\d+)/i;

// --- Empty Profile Template (never leaks demo identity) ---
function createEmptyProfile(): UserProfile {
  return {
    id: '',
    name: '',
    handle: '',
    avatarColor: '#1E3A8A',
    bio: '',
    mood: '',
    coverColor: 'from-[#1E3A8A] via-[#172554] to-[#0D9488]',
    qrCode: '',
    online: true,
    privacy: {
      lastSeen: 'contacts',
      onlineStatus: 'contacts',
      profilePhoto: 'everyone',
      statusUpdates: 'contacts',
      groupInvites: 'contacts',
      readReceipts: true,
      viewOnceDefault: false,
      privacyNotifications: true,
      spamDetection: true,
      suspiciousLinkWarnings: true,
      contactDiscovery: true,
      twoFactorEnabled: false,
      appLockEnabled: false,
      biometricEnabled: false,
      backupEncryption: true,
      recoveryEmail: '',
      recoveryPhraseSet: false,
      blockedIds: [],
    },
    linkedDevices: [],
  };
}

// --- DTO Mappers (Backend <-> Frontend Store Shapes) ---
function mapUserToProfile(u: AuthUserDto, prev?: UserProfile): UserProfile {
  const base = prev?.id === u.id ? prev : createEmptyProfile();
  return {
    ...base,
    id: u.id,
    name: u.displayName || u.handle || 'Vela User',
    handle: u.handle.startsWith('@') ? u.handle : `@${u.handle}`,
    avatar: u.avatarUrl || undefined,
    avatarColor: u.avatarColor || base.avatarColor || '#1E3A8A',
    bio: u.bio ?? base.bio ?? '',
    mood: u.statusMessage ?? base.mood ?? '',
    qrCode: u.qrCode || `VELA:USER:${u.id}`,
    online: u.online ?? true,
    privacy: {
      ...base.privacy,
      twoFactorEnabled: u.twoStepEnabled ?? base.privacy.twoFactorEnabled,
      recoveryEmail: u.email ?? base.privacy.recoveryEmail,
    },
  };
}

function formatLastSeen(iso?: string, online?: boolean): string {
  if (online) return 'Online';
  if (!iso) return 'Offline';
  const diffMs = Date.now() - Date.parse(iso);
  if (Number.isNaN(diffMs) || diffMs < 60_000) return 'Just now';
  if (diffMs < 3600_000) return `${Math.floor(diffMs / 60_000)}m ago`;
  if (diffMs < 86400_000) return `${Math.floor(diffMs / 3600_000)}h ago`;
  return new Date(iso).toLocaleDateString();
}

export function mapContactDto(raw: Record<string, unknown>): Contact {
  const id = String(raw.contactUserId || raw.id || '');
  const handleRaw = String(raw.handle || '');
  const online = Boolean(raw.online ?? raw.status === 'online');
  return {
    id,
    name: String(raw.nickname || raw.displayName || raw.name || handleRaw || 'User'),
    handle: handleRaw.startsWith('@') ? handleRaw : handleRaw ? `@${handleRaw}` : '',
    avatar: typeof raw.avatarUrl === 'string' && raw.avatarUrl ? raw.avatarUrl : undefined,
    avatarColor: String(raw.avatarColor || '#0D9488'),
    bio: String(raw.bio || ''),
    mood: typeof raw.statusMessage === 'string' ? raw.statusMessage : undefined,
    phone: typeof raw.phone === 'string' ? raw.phone : undefined,
    online,
    lastSeen: formatLastSeen(typeof raw.lastSeenAt === 'string' ? raw.lastSeenAt : undefined, online),
    isAI: Boolean(raw.isAi || raw.isAI),
    isFavorite: Boolean(raw.favorite ?? raw.isFavorite),
    tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
    qrCode: String(raw.qrCode || `VELA:USER:${id}`),
    isBlocked: Boolean(raw.blocked ?? raw.isBlocked),
  };
}

function pickAvatarColor(seed: string): string {
  const palette = ['#1E3A8A', '#0D9488', '#0284C7', '#4F46E5', '#EC4899', '#F59E0B', '#10B981', '#8B5CF6'];
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return palette[h % palette.length];
}

export function mapChatDto(raw: Record<string, unknown>): Chat {
  const id = String(raw.id || '');
  const memberIds = Array.isArray(raw.memberIds)
    ? raw.memberIds.map(String)
    : Array.isArray(raw.participants)
      ? raw.participants.map(String)
      : [];
  const rawType = String(raw.type || 'direct');
  const chatType: Chat['type'] =
    rawType === 'group' || rawType === 'community' || rawType === 'ai'
      ? rawType
      : rawType === 'support'
        ? 'business'
        : 'direct';
  const announcements = Array.isArray(raw.announcements) ? (raw.announcements as { body?: string }[]) : [];
  const lastAnn = announcements.length > 0 ? announcements[announcements.length - 1]?.body : undefined;
  const disappearingSec = Number(raw.disappearingSeconds ?? raw.disappearingTimer ?? 0);

  return {
    id,
    type: chatType,
    name: String(raw.title || raw.name || 'Conversation'),
    avatar: typeof raw.avatarUrl === 'string' && raw.avatarUrl ? raw.avatarUrl : undefined,
    avatarColor: String(raw.avatarColor || pickAvatarColor(id || String(raw.title || 'vela'))),
    participants: memberIds,
    admins: Array.isArray(raw.adminIds) ? raw.adminIds.map(String) : undefined,
    pinned: Boolean(raw.pinned),
    archived: Boolean(raw.archived),
    muted: Boolean(raw.muted),
    favorite: Boolean(raw.favorite),
    labels: Array.isArray(raw.labels) ? raw.labels.map(String) : [],
    customLists: Array.isArray(raw.customListIds) ? raw.customListIds.map(String) : [],
    unreadCount: Number(raw.unreadCount ?? 0),
    unreadReminderAt: typeof raw.unreadReminderAt === 'string' ? raw.unreadReminderAt : null,
    disappearingTimer: disappearingSec > 0 ? disappearingSec : null,
    shareHistoryWithNewMembers: raw.shareHistory !== undefined ? Boolean(raw.shareHistory) : true,
    wallpaper: typeof raw.wallpaperId === 'string' ? raw.wallpaperId : undefined,
    announcement: lastAnn || (typeof raw.announcement === 'string' ? raw.announcement : undefined),
    inviteLink:
      typeof raw.inviteCode === 'string' && raw.inviteCode
        ? `${window.location.origin}/?join=${raw.inviteCode}`
        : typeof raw.inviteLink === 'string'
          ? raw.inviteLink
          : undefined,
    lastMessage: String(raw.lastMessagePreview || raw.lastMessage || ''),
    lastMessageTime: String(raw.lastMessageAt || raw.lastMessageTime || raw.updatedAt || raw.createdAt || new Date().toISOString()),
    draft: typeof raw.draft === 'string' ? raw.draft : '',
    description: typeof raw.description === 'string' ? raw.description : undefined,
  };
}

function reactionsArrayToMap(raw: unknown): Record<string, string[]> {
  if (!raw) return {};
  if (Array.isArray(raw)) {
    const out: Record<string, string[]> = {};
    for (const item of raw) {
      if (item && typeof item === 'object' && 'emoji' in item) {
        const e = String((item as { emoji: unknown }).emoji);
        const uids = Array.isArray((item as { userIds?: unknown[] }).userIds)
          ? (item as { userIds: unknown[] }).userIds.map(String)
          : [];
        if (uids.length > 0) out[e] = uids;
      }
    }
    return out;
  }
  if (typeof raw === 'object') {
    return raw as Record<string, string[]>;
  }
  return {};
}

export function mapMessageDto(
  raw: Record<string, unknown>,
  me: UserProfile,
  contacts: Contact[]
): Message {
  const senderId = String(raw.senderId || '');
  const isMe = senderId === me.id;
  const senderContact = contacts.find((c) => c.id === senderId);
  const metadata = (raw.metadata && typeof raw.metadata === 'object'
    ? (raw.metadata as Record<string, unknown>)
    : {}) as Record<string, unknown>;

  const rawType = String(raw.type || raw.attachmentType || 'text');
  const typeMap: Record<string, Message['type']> = {
    text: 'text',
    voice: 'voice',
    video_note: 'video_note',
    image: 'image',
    video: 'video',
    file: 'document',
    document: 'document',
    location: 'location',
    live_location: 'live_location',
    poll: 'poll',
    contact: 'contact',
    sticker: 'sticker',
    gif: 'gif',
    product: 'product_inquiry',
    product_inquiry: 'product_inquiry',
    system: 'system',
  };
  const msgType = typeMap[rawType] || 'text';

  const readBy = Array.isArray(raw.readBy) ? raw.readBy.map(String) : [];
  const deliveredTo = Array.isArray(raw.deliveredTo) ? raw.deliveredTo.map(String) : [];
  const otherReaders = readBy.filter((id) => id !== senderId);
  const otherDelivered = deliveredTo.filter((id) => id !== senderId);
  const computedStatus: Message['status'] =
    otherReaders.length > 0 ? 'read' : otherDelivered.length > 0 ? 'delivered' : 'sent';

  const rawPoll = metadata.poll as
    | { question?: string; multipleChoice?: boolean; options?: { id: string; text: string; voterIds?: string[]; votes?: string[] }[] }
    | undefined;
  const mappedPoll: MessagePoll | undefined = rawPoll?.question
    ? {
        question: rawPoll.question,
        multiple: Boolean(rawPoll.multipleChoice),
        options: (rawPoll.options || []).map((o) => ({
          id: o.id,
          text: o.text,
          votes: Array.isArray(o.voterIds) ? o.voterIds.map(String) : Array.isArray(o.votes) ? o.votes.map(String) : [],
        })),
      }
    : undefined;

  const rawAttachment = metadata.attachment as
    | { url?: string; name?: string; mimeType?: string; sizeBytes?: number }
    | undefined;
  const rawVoice = metadata.voice as
    | { durationSec?: number; audioUrl?: string; transcript?: string; summary?: string }
    | undefined;
  const rawLocation = (raw.location || metadata.location) as
    | { label?: string; address?: string; lat?: number; lng?: number; expiresAt?: string }
    | undefined;
  const rawContact = (raw.contactCard || metadata.contactCard) as
    | { userId?: string; displayName?: string; handle?: string; avatarColor?: string }
    | undefined;
  const rawReply = metadata.replyTo as
    | { id: string; senderName: string; text: string; isPrivate?: boolean }
    | undefined;

  const rawSticker = metadata.sticker as Message['sticker'] | undefined;
  const rawGif = metadata.gif as Message['gif'] | undefined;
  const textBody = String(raw.body ?? raw.text ?? '');

  return {
    id: String(raw.id || uid('msg')),
    chatId: String(raw.chatId || ''),
    senderId,
    senderName: String(
      raw.senderName ||
        (isMe ? me.name : senderContact?.name || metadata.senderName || 'User')
    ),
    senderAvatarColor:
      typeof raw.senderAvatarColor === 'string'
        ? raw.senderAvatarColor
        : isMe
          ? me.avatarColor
          : senderContact?.avatarColor || pickAvatarColor(senderId),
    type: msgType,
    text: textBody,
    timestamp: String(raw.createdAt || raw.timestamp || new Date().toISOString()),
    status: computedStatus,
    reactions: reactionsArrayToMap(raw.reactions),
    replyTo: rawReply,
    forwardedFrom: typeof metadata.forwardedFrom === 'string' ? metadata.forwardedFrom : undefined,
    edited: Boolean(raw.edited),
    editedAt: typeof raw.editedAt === 'string' ? raw.editedAt : undefined,
    deletedForMe: Boolean(raw.deleted),
    recalled: Boolean(raw.recalled),
    pinned: Boolean(raw.pinned),
    starred: Boolean(raw.starred),
    viewOnce: Boolean(raw.viewOnce),
    viewOnceOpened: Boolean(raw.viewOnceOpened),
    suspiciousLink:
      Boolean((raw.spamWarning as { flagged?: boolean } | undefined)?.flagged) ||
      SUSPICIOUS_URL_REGEX.test(textBody),
    translatedText: typeof metadata.translatedText === 'string' ? metadata.translatedText : undefined,
    mediaUrl:
      rawAttachment?.url ||
      rawVoice?.audioUrl ||
      (typeof metadata.mediaUrl === 'string' ? metadata.mediaUrl : undefined),
    mediaGradient: typeof metadata.mediaGradient === 'string' ? metadata.mediaGradient : undefined,
    document: rawAttachment?.name
      ? {
          name: rawAttachment.name,
          size: rawAttachment.sizeBytes
            ? `${Math.max(1, Math.round(rawAttachment.sizeBytes / 1024))} KB`
            : 'File',
          mimeType: rawAttachment.mimeType || 'application/octet-stream',
        }
      : undefined,
    location: rawLocation?.label
      ? {
          label: rawLocation.label,
          address: rawLocation.address || '',
          lat: rawLocation.lat ?? 0,
          lng: rawLocation.lng ?? 0,
          expiresAt: rawLocation.expiresAt,
        }
      : undefined,
    poll: mappedPoll,
    contactCard: rawContact?.displayName
      ? {
          contactId: rawContact.userId || '',
          name: rawContact.displayName,
          handle: rawContact.handle || '',
          avatarColor: rawContact.avatarColor || '#0D9488',
        }
      : undefined,
    voiceMeta: rawVoice
      ? {
          duration: rawVoice.durationSec ?? 0,
          transcript: rawVoice.transcript,
          summary: rawVoice.summary,
        }
      : undefined,
    sticker: rawSticker,
    gif: rawGif,
    // Keep extra realtime fields accessible for ChatWindow read/delivery ticks
    ...(readBy.length > 0 ? { readBy } : {}),
    ...(deliveredTo.length > 0 ? { deliveredTo } : {}),
  } as Message;
}

function mapStatusDto(
  raw: Record<string, unknown>,
  me: UserProfile,
  contacts: Contact[]
): StatusItem {
  const userId = String(raw.userId || '');
  const isMe = userId === me.id;
  const contact = contacts.find((c) => c.id === userId);
  const viewedBy = Array.isArray(raw.viewedBy) ? raw.viewedBy.map(String) : [];
  const rawType = String(raw.type || 'text');
  const aud = String(raw.audience || 'friends');
  const privacy: MomentPrivacy =
    aud === 'public' || aud === 'everyone'
      ? 'public'
      : aud === 'close_friends' || aud === 'close'
        ? 'close'
        : aud === 'only_me'
          ? 'only_me'
          : 'friends';
  return {
    id: String(raw.id || uid('st')),
    userId,
    userName: isMe ? me.name : contact?.name || 'Contact',
    userHandle: isMe ? me.handle : contact?.handle || '',
    avatarColor: isMe ? me.avatarColor : contact?.avatarColor || pickAvatarColor(userId),
    text: String(raw.caption || raw.text || ''),
    mediaType: rawType === 'image' ? 'photo' : rawType === 'video' ? 'video' : 'text',
    bgGradient: String(raw.bgColor || 'from-[#1E3A8A] via-[#1D4ED8] to-[#14B8A6]'),
    privacy,
    reactions: {},
    timestamp: String(raw.createdAt || new Date().toISOString()),
    expiresAt: String(raw.expiresAt || new Date(Date.now() + 24 * 3600_000).toISOString()),
    viewed: isMe || viewedBy.includes(me.id),
    replies: [],
  };
}

function mapMomentDto(
  raw: Record<string, unknown>,
  me: UserProfile,
  contacts: Contact[]
): MomentPost {
  const authorId = String(raw.authorId || '');
  const isMe = authorId === me.id;
  const contact = contacts.find((c) => c.id === authorId);
  const mediaUrls = Array.isArray(raw.mediaUrls) ? raw.mediaUrls.map(String) : [];
  const likedBy = Array.isArray(raw.likedBy) ? raw.likedBy.map(String) : [];
  const rawComments = Array.isArray(raw.comments) ? (raw.comments as Record<string, unknown>[]) : [];
  const vis = String(raw.visibility || 'public');
  const privacy: MomentPrivacy =
    vis === 'friends' || vis === 'contacts'
      ? 'friends'
      : vis === 'close_friends' || vis === 'close'
        ? 'close'
        : vis === 'only_me'
          ? 'only_me'
          : 'public';

  return {
    id: String(raw.id || uid('mom')),
    authorId,
    authorName: isMe ? me.name : contact?.name || String(raw.authorName || 'Vela Member'),
    authorHandle: isMe ? me.handle : contact?.handle || String(raw.authorHandle || ''),
    avatarColor: isMe ? me.avatarColor : contact?.avatarColor || pickAvatarColor(authorId),
    text: String(raw.body || raw.text || ''),
    mediaType: mediaUrls.length > 0 ? 'photo' : 'text',
    imageUrl: mediaUrls[0] || undefined,
    location: typeof raw.locationLabel === 'string' ? raw.locationLabel : undefined,
    hashtags: Array.isArray(raw.hashtags) ? raw.hashtags.map(String) : [],
    category: 'General',
    privacy,
    timestamp: String(raw.createdAt || new Date().toISOString()),
    likes: likedBy,
    reactions: {},
    reposts: Number(raw.reposts ?? 0),
    shares: 0,
    comments: rawComments.map((c) => {
      const cuId = String(c.userId || '');
      const cc = cuId === me.id ? me : contacts.find((x) => x.id === cuId);
      return {
        id: String(c.id || uid('mc')),
        authorName: String(c.authorName || cc?.name || 'Member'),
        text: String(c.body || c.text || ''),
        timestamp: String(c.createdAt || new Date().toISOString()),
      };
    }),
  };
}

function mapCallDto(
  raw: Record<string, unknown>,
  me: UserProfile,
  contacts: Contact[]
): CallRecord {
  const peerId = String(raw.peerId || raw.calleeId || '');
  const contact = contacts.find((c) => c.id === peerId);
  const rawStatus = String(raw.status || 'completed');
  const rawDir = String(raw.direction || 'outgoing');
  const direction: CallRecord['direction'] =
    rawStatus === 'missed' || rawStatus === 'rejected'
      ? 'missed'
      : rawDir === 'incoming'
        ? 'incoming'
        : 'outgoing';
  return {
    id: String(raw.id || uid('call')),
    contactId: peerId,
    contactName: contact?.name || (peerId === me.id ? me.name : 'Vela User'),
    avatarColor: contact?.avatarColor || pickAvatarColor(peerId),
    type: raw.type === 'video' ? 'video' : 'audio',
    direction,
    isGroup: Boolean(raw.isGroup),
    duration: Number(raw.durationSec ?? raw.duration ?? 0),
    timestamp: String(raw.startedAt || raw.timestamp || new Date().toISOString()),
  };
}

function mapSessionDto(raw: Record<string, unknown>) {
  return {
    id: String(raw.id || raw.token || uid('dev')),
    name: String(raw.deviceLabel || raw.deviceName || 'Vela Web'),
    platform: String(raw.platform || 'Web Browser'),
    location: String(raw.location || 'Active Session'),
    lastActive: raw.current
      ? 'Active now'
      : formatLastSeen(typeof raw.lastActiveAt === 'string' ? raw.lastActiveAt : undefined, false),
    current: Boolean(raw.current),
    trusted: true,
  };
}

function playNotificationBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.24);
  } catch {
    // ignore autoplay restriction
  }
}

function maybeNotifyBackgroundMessage(msg: Message, muted: boolean, soundEnabled: boolean) {
  const docHidden = typeof document !== 'undefined' && document.hidden;
  if (!muted && soundEnabled) {
    playNotificationBeep();
  }
  if (!muted && docHidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(msg.senderName || 'New Vela message', {
        body: msg.text.slice(0, 120),
        tag: msg.chatId,
      });
    } catch {
      // ignore Notification errors
    }
  }
}

export interface SendMessagePayload {
  text: string;
  type?: Message['type'];
  voiceMeta?: Message['voiceMeta'];
  videoNoteMeta?: Message['videoNoteMeta'];
  mediaUrl?: string;
  mediaGradient?: string;
  document?: Message['document'];
  location?: Message['location'];
  poll?: MessagePoll;
  contactCard?: Message['contactCard'];
  sticker?: Message['sticker'];
  gif?: Message['gif'];
  productInquiry?: Message['productInquiry'];
  viewOnce?: boolean;
  isPrivateReply?: boolean;
  replyToOverride?: Message['replyTo'];
}

export interface IncomingCallMeta {
  callId: string;
  fromUserId: string;
  fromUserName: string;
  fromAvatarColor: string;
  type: 'audio' | 'video';
  sdp?: RTCSessionDescriptionInit | unknown;
  chatId?: string;
}

export interface VelaState {
  // Real Auth State
  authToken: string | null;
  authUser: AuthUserDto | null;
  authReady: boolean;
  isAuthenticated: boolean;
  authError: string | null;
  hydrating: boolean;
  setAuthReady: (ready: boolean) => void;
  setAuthError: (err: string | null) => void;
  setSession: (token: string, user: AuthUserDto) => void;
  hydrateApp: () => Promise<void>;
  logout: () => Promise<void>;

  // Contact Requests (Real Multi-User)
  contactRequests: { incoming: ContactRequestDto[]; outgoing: ContactRequestDto[] };
  fetchContactRequests: () => Promise<void>;
  sendContactRequest: (target: { targetUserId?: string; identifier?: string; handle?: string; qrCode?: string; message?: string }) => Promise<{ ok: boolean; status?: string; error?: string }>;
  respondContactRequest: (requestId: string, action: 'accept' | 'decline') => Promise<{ ok: boolean; chatId?: string; error?: string }>;
  addContactDirect: (target: { targetUserId?: string; identifier?: string; qrCode?: string }) => Promise<{ ok: boolean; chatId?: string; error?: string }>;
  removeContact: (contactUserId: string) => Promise<void>;

  // Navigation & UI
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  setTheme: (theme: 'dark' | 'light') => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  activeFolder: ChatFolder;
  setActiveFolder: (folder: ChatFolder) => void;
  activeListFilter: string | null;
  setActiveListFilter: (listId: string | null) => void;
  activeLabelFilter: string | null;
  setActiveLabelFilter: (label: string | null) => void;
  selectedChatId: string | null;
  selectChat: (chatId: string | null) => void;
  showArchived: boolean;
  setShowArchived: (show: boolean) => void;
  typingChats: Record<string, string | null>;
  setTyping: (chatId: string, who: string | null) => void;
  aiDemoMode: boolean;
  setAiDemoMode: (val: boolean) => void;
  toast: string | null;
  showToast: (msg: string) => void;
  serverConnected: boolean;
  setServerConnected: (v: boolean) => void;
  stickerStudioOpen: boolean;
  setStickerStudioOpen: (open: boolean) => void;
  globalWallpaper: string;
  setGlobalWallpaper: (wp: string) => void;
  appLocked: boolean;
  setAppLocked: (locked: boolean) => void;

  // Profile, Privacy & Security
  me: UserProfile;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updatePrivacy: (patch: Partial<UserProfile['privacy']>) => void;
  toggleBlockContact: (contactId: string) => void;
  revokeDevice: (deviceId: string) => void;
  revokeAllOtherDevices: () => void;
  reports: SecurityReport[];
  submitReport: (report: Omit<SecurityReport, 'id' | 'status' | 'createdAt'>) => void;

  // Notifications, Utilities, Devices & Backup
  notifications: NotificationSettings;
  updateNotifications: (patch: Partial<NotificationSettings>) => void;
  utilities: UtilitySettings;
  updateUtilities: (patch: Partial<UtilitySettings>) => void;
  backupStatus: BackupStatus;
  runBackup: (includeMedia?: boolean) => Promise<void>;
  restoreBackup: () => void;
  exportAllDataJson: () => string;

  // Contacts
  contacts: Contact[];
  addContact: (contact: Omit<Contact, 'id' | 'qrCode'> & { qrCode?: string }) => void;
  toggleFavoriteContact: (contactId: string) => void;
  updateContactTags: (contactId: string, tags: string[]) => void;
  updatePresence: (payload: { userId: string; online?: boolean; status?: string; statusMessage?: string; lastSeenAt?: string }) => void;
  openDirectChat: (contactId: string) => void;

  // Chats & Organization
  chats: Chat[];
  chatListGroups: ChatListGroup[];
  upsertChat: (chatRaw: Record<string, unknown>) => Chat;
  createChatListGroup: (name: string) => void;
  toggleChatInList: (listId: string, chatId: string) => void;
  addChatLabel: (chatId: string, label: string) => void;
  removeChatLabel: (chatId: string, label: string) => void;
  toggleFavoriteChat: (chatId: string) => void;
  setUnreadReminder: (chatId: string, remindAt: string | null) => void;
  setChatWallpaper: (chatId: string, wallpaper: string) => void;
  updateGroupInfo: (chatId: string, patch: Partial<Pick<Chat, 'name' | 'description' | 'announcement' | 'shareHistoryWithNewMembers' | 'inviteLink'>>) => void;
  markChatRead: (chatId: string) => void;
  clearChatHistory: (chatId: string) => void;
  deleteChat: (chatId: string) => void;
  bulkUpdateChats: (chatIds: string[], action: 'archive' | 'unarchive' | 'mute' | 'unmute' | 'read' | 'delete') => void;
  createGroupChat: (name: string, participantIds: string[]) => string;

  // Messages
  messages: Record<string, Message[]>;
  scheduledMessages: ScheduledMessage[];
  replyToMessage: Message | null;
  setReplyToMessage: (msg: Message | null) => void;
  updateDraft: (chatId: string, draft: string) => void;
  togglePinChat: (chatId: string) => void;
  toggleArchiveChat: (chatId: string) => void;
  toggleMuteChat: (chatId: string) => void;
  setDisappearingTimer: (chatId: string, seconds: number | null) => void;
  sendMessage: (chatId: string, payload: SendMessagePayload) => Message;
  scheduleMessage: (chatId: string, text: string, sendAt: string) => void;
  cancelScheduledMessage: (id: string) => void;
  editMessage: (chatId: string, messageId: string, newText: string) => void;
  deleteMessage: (chatId: string, messageId: string, forEveryone?: boolean) => void;
  forwardMessage: (sourceMsg: Message, targetChatId: string) => void;
  togglePinMessage: (chatId: string, messageId: string) => void;
  toggleStarMessage: (chatId: string, messageId: string) => void;
  openViewOnceMessage: (chatId: string, messageId: string) => void;
  receiveIncomingMessage: (msg: Message | Record<string, unknown>) => void;
  applyMessageEdit: (payload: { chatId: string; messageId: string; body: string; editedAt?: string }) => void;
  applyMessageReact: (payload: { chatId: string; messageId: string; emoji?: string; userId?: string; message?: Record<string, unknown> }) => void;
  applyMessageRecall: (payload: { chatId: string; messageId: string }) => void;
  applyMessageDelivered: (payload: { chatId: string; messageIds: string[]; userId: string }) => void;
  applyMessageRead: (payload: { chatId: string; messageIds: string[]; userId: string }) => void;
  toggleReaction: (chatId: string, messageId: string, emoji: string) => void;
  recallMessage: (chatId: string, messageId: string) => void;
  votePoll: (chatId: string, messageId: string, optionId: string) => void;
  translateMessage: (chatId: string, messageId: string, targetLang?: string) => Promise<void>;
  transcribeVoiceMessage: (chatId: string, messageId: string) => Promise<void>;
  loadChatMessages: (chatId: string) => Promise<void>;

  // Status / Stories
  statuses: StatusItem[];
  addStatus: (text: string, bgGradient: string, mediaType?: StatusItem['mediaType'], privacy?: MomentPrivacy) => void;
  addIncomingStatus: (raw: Record<string, unknown>) => void;
  markStatusViewed: (statusId: string) => void;
  reactStatus: (statusId: string, emoji: string) => void;
  replyStatus: (statusId: string, text: string) => void;

  // Moments, Short Videos, Live & Creators
  moments: MomentPost[];
  addMoment: (post: {
    text: string;
    mediaType?: MomentPost['mediaType'];
    imageGradient?: string;
    imageUrl?: string;
    location?: string;
    hashtags?: string[];
    category?: string;
    privacy: MomentPost['privacy'];
    aiCaptionUsed?: boolean;
  }) => void;
  addIncomingMoment: (raw: Record<string, unknown>) => void;
  toggleLikeMoment: (momentId: string) => void;
  reactMoment: (momentId: string, emoji: string) => void;
  repostMoment: (momentId: string) => void;
  shareMoment: (momentId: string) => void;
  addMomentComment: (momentId: string, text: string) => void;

  shortVideos: ShortVideo[];
  toggleLikeShortVideo: (videoId: string) => void;
  addShortVideoComment: (videoId: string, text: string) => void;
  shareShortVideo: (videoId: string) => void;
  repostShortVideo: (videoId: string) => void;

  liveRooms: LiveStreamRoom[];
  creators: CreatorProfile[];
  toggleFollowCreator: (creatorId: string) => void;

  // Stickers & Personalization
  stickerPacks: StickerPack[];
  stickers: StickerItem[];
  favoriteStickerIds: string[];
  toggleInstallStickerPack: (packId: string) => void;
  toggleFavoriteSticker: (stickerId: string) => void;
  addCustomSticker: (sticker: Omit<StickerItem, 'id'>) => StickerItem;

  // Discover Ecosystem (non-payment)
  officialAccounts: OfficialAccount[];
  toggleSubscribeAccount: (accountId: string) => void;
  toggleAccountNotifications: (accountId: string) => void;
  miniPrograms: MiniProgram[];
  miniGames: MiniGame[];
  coupons: CouponItem[];
  claimCoupon: (couponId: string) => void;
  appointments: AppointmentItem[];
  addAppointment: (apt: Omit<AppointmentItem, 'id' | 'status'>) => void;
  cancelAppointment: (id: string) => void;
  travelItems: TravelItem[];
  publicServices: PublicServiceItem[];

  // Business Suite (non-payment)
  businessProfile: BusinessProfile;
  updateBusinessProfile: (patch: Partial<BusinessProfile>) => void;
  businessProducts: BusinessProduct[];
  addBusinessProduct: (prod: Omit<BusinessProduct, 'id'>) => void;
  updateBusinessProduct: (id: string, patch: Partial<BusinessProduct>) => void;
  deleteBusinessProduct: (id: string) => void;
  quickReplies: QuickReply[];
  addQuickReply: (shortcut: string, message: string) => void;
  deleteQuickReply: (id: string) => void;
  customers: CustomerRecord[];
  updateCustomerLabel: (customerId: string, label: CustomerLabel) => void;
  addCustomerNote: (customerId: string, notes: string) => void;
  sendProductInquiry: (product: BusinessProduct) => void;

  // Broadcasts
  broadcasts: BroadcastList[];
  createBroadcast: (name: string, recipientIds: string[]) => void;
  sendBroadcastMessage: (recipientIds: string[], text: string) => void;

  // Calls (Real WebRTC Signaling via Socket.IO)
  callHistory: CallRecord[];
  activeCall: ActiveCall | null;
  incomingCallSignal: IncomingCallMeta | null;
  startCall: (contactId: string, type: 'audio' | 'video', isGroup?: boolean) => void;
  receiveIncomingCall: (contactId: string, type: 'audio' | 'video', signalMeta?: IncomingCallMeta) => void;
  setActiveCallConnected: () => void;
  acceptCall: () => void;
  endCall: () => void;
  endCallSilent: () => void;
  toggleCallMute: () => void;
  toggleCallCamera: () => void;
  toggleCallFacingMode: () => void;
  toggleCallSpeaker: () => void;
  toggleCallScreenShare: () => void;
  toggleCallMinimize: () => void;
  setCallQualityMode: (mode: CallQualityMode) => void;
  transferCallToDevice: (deviceName: string) => void;
  toggleParticipantMute: (participantId: string) => void;
  toggleParticipantPin: (participantId: string) => void;
  inviteCallParticipant: (contactId: string) => void;
  addCallTranscriptNote: (note: string) => void;
  clearCallHistory: () => void;

  // Gemini Assistant Panel
  aiMessages: AiChatMessage[];
  sendAiPrompt: (prompt: string, feature?: AiChatMessage['feature']) => Promise<void>;
  clearAiMessages: () => void;
}

const initialAiWelcome = (demoMode = true): AiChatMessage => ({
  id: 'aim-welcome',
  role: 'assistant',
  text: demoMode
    ? 'Welcome to Vela AI! Add GEMINI_API_KEY on the server to enable live Gemini replies, smart summaries, translations, voice transcription, and image generation.'
    : 'Hi! I’m Vela AI, powered by Gemini. Ask me to summarize chats, translate messages, rewrite drafts, or generate stickers.',
  timestamp: new Date().toISOString(),
  demoMode,
  feature: 'chat',
});

export const useVelaStore = create<VelaState>((set, get) => ({
  // ---------- Real Auth ----------
  authToken: getAuthToken(),
  authUser: null,
  authReady: false,
  isAuthenticated: false,
  authError: null,
  hydrating: false,
  setAuthReady: (ready) => set({ authReady: ready }),
  setAuthError: (err) => set({ authError: err }),

  setSession: (token, user) => {
    setAuthToken(token);
    set((s) => ({
      authToken: token,
      authUser: user,
      isAuthenticated: true,
      authReady: true,
      authError: null,
      me: mapUserToProfile(user, s.me),
    }));
  },

  hydrateApp: async () => {
    if (!get().authToken) return;
    set({ hydrating: true });
    try {
      const [
        meRes,
        contactsRes,
        requestsRes,
        chatsRes,
        statusesRes,
        momentsRes,
        callsRes,
        sessionsRes,
        healthRes,
      ] = await Promise.all([
        api.getMe(),
        api.getContacts(),
        api.getContactRequests(),
        api.getChats(),
        api.getStatuses(),
        api.getMoments(),
        api.getCalls(),
        api.getSessions(),
        api.health(),
      ]);

      const nextMe = meRes ? mapUserToProfile(meRes, get().me) : get().me;
      if (Array.isArray(sessionsRes)) {
        nextMe.linkedDevices = sessionsRes.map(mapSessionDto);
      }

      const nextContacts = Array.isArray(contactsRes) ? contactsRes.map(mapContactDto) : [];
      const nextRequests = requestsRes || { incoming: [], outgoing: [] };
      const nextChats = Array.isArray(chatsRes) ? chatsRes.map(mapChatDto) : [];
      const nextStatuses = Array.isArray(statusesRes)
        ? statusesRes.map((st) => mapStatusDto(st, nextMe, nextContacts))
        : [];
      const nextMoments = Array.isArray(momentsRes)
        ? momentsRes.map((m) => mapMomentDto(m, nextMe, nextContacts))
        : [];
      const nextCalls = Array.isArray(callsRes)
        ? callsRes.map((c) => mapCallDto(c, nextMe, nextContacts))
        : [];

      const aiDemo = healthRes?.ai?.demoMode ?? true;

      // Load messages for all chats (up to first 30 chats in parallel for snappy initial sync)
      const messagesMap: Record<string, Message[]> = {};
      await Promise.all(
        nextChats.slice(0, 30).map(async (chat) => {
          const msgs = await api.getMessages(chat.id);
          if (Array.isArray(msgs)) {
            messagesMap[chat.id] = msgs.map((m) => mapMessageDto(m, nextMe, nextContacts));
          } else {
            messagesMap[chat.id] = [];
          }
        })
      );

      const prevSelected = get().selectedChatId;
      const validSelected =
        prevSelected && nextChats.some((c) => c.id === prevSelected)
          ? prevSelected
          : nextChats.length > 0
            ? nextChats[0].id
            : null;

      set({
        me: nextMe,
        authUser: meRes || get().authUser,
        contacts: nextContacts,
        contactRequests: nextRequests,
        chats: nextChats,
        messages: messagesMap,
        statuses: nextStatuses,
        moments: nextMoments,
        callHistory: nextCalls,
        selectedChatId: validSelected,
        aiDemoMode: aiDemo,
        hydrating: false,
        aiMessages:
          get().aiMessages.length <= 1 ? [initialAiWelcome(aiDemo)] : get().aiMessages,
      });

      // Request subtle browser notification permission opportunistically if still default
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        // Don't nag automatically on first paint; user can enable from settings or on interaction.
      }
    } catch {
      set({ hydrating: false });
    }
  },

  logout: async () => {
    const token = get().authToken;
    if (token) {
      await api.logout();
    }
    disconnectSocket();
    setAuthToken(null);
    set({
      authToken: null,
      authUser: null,
      isAuthenticated: false,
      authReady: true,
      authError: null,
      hydrating: false,
      me: createEmptyProfile(),
      contacts: [],
      contactRequests: { incoming: [], outgoing: [] },
      chats: [],
      messages: {},
      selectedChatId: null,
      statuses: [],
      moments: [],
      callHistory: [],
      activeCall: null,
      incomingCallSignal: null,
      typingChats: {},
      replyToMessage: null,
      serverConnected: false,
      activeTab: 'chats',
      aiMessages: [initialAiWelcome(true)],
    });
  },

  // ---------- Contact Requests ----------
  contactRequests: { incoming: [], outgoing: [] },
  fetchContactRequests: async () => {
    const res = await api.getContactRequests();
    if (res) set({ contactRequests: res });
  },
  sendContactRequest: async (target) => {
    try {
      const res = await api.sendContactRequest(target);
      if (res.status === 'accepted' && res.chat) {
        get().upsertChat(res.chat);
        const contactsRes = await api.getContacts();
        if (Array.isArray(contactsRes)) {
          set({ contacts: contactsRes.map(mapContactDto) });
        }
        get().showToast('You are now connected!');
      } else {
        get().showToast('Contact request sent');
      }
      await get().fetchContactRequests();
      return { ok: true, status: res.status };
    } catch (err) {
      const msg = (err as Error).message || 'Could not send contact request';
      get().showToast(msg);
      return { ok: false, error: msg };
    }
  },
  respondContactRequest: async (requestId, action) => {
    try {
      const res = await api.respondContactRequest(requestId, action);
      let chatId: string | undefined;
      if (action === 'accept') {
        if (res.chat) {
          const mappedChat = get().upsertChat(res.chat);
          chatId = mappedChat.id;
        }
        if (res.contact) {
          const mappedContact = mapContactDto(res.contact);
          set((s) => ({
            contacts: s.contacts.some((c) => c.id === mappedContact.id)
              ? s.contacts.map((c) => (c.id === mappedContact.id ? mappedContact : c))
              : [...s.contacts, mappedContact],
          }));
        }
        get().showToast('Contact request accepted!');
      } else {
        get().showToast('Contact request declined');
      }
      await get().fetchContactRequests();
      return { ok: true, chatId };
    } catch (err) {
      const msg = (err as Error).message || 'Failed to respond to request';
      get().showToast(msg);
      return { ok: false, error: msg };
    }
  },
  addContactDirect: async (target) => {
    try {
      const res = await api.addContactDirect(target);
      let chatId: string | undefined;
      if (res.contact) {
        const mappedContact = mapContactDto(res.contact);
        set((s) => ({
          contacts: s.contacts.some((c) => c.id === mappedContact.id)
            ? s.contacts.map((c) => (c.id === mappedContact.id ? mappedContact : c))
            : [...s.contacts, mappedContact],
        }));
      }
      if (res.chat) {
        const mappedChat = get().upsertChat(res.chat);
        chatId = mappedChat.id;
      }
      get().showToast('Contact added!');
      return { ok: true, chatId };
    } catch (err) {
      const msg = (err as Error).message || 'Could not add contact';
      get().showToast(msg);
      return { ok: false, error: msg };
    }
  },
  removeContact: async (contactUserId) => {
    const res = await api.removeContact(contactUserId);
    if (res?.ok) {
      set((s) => ({
        contacts: s.contacts.filter((c) => c.id !== contactUserId),
      }));
      get().showToast('Contact removed');
    }
  },

  // ---------- Navigation & UI ----------
  activeTab: 'chats',
  setActiveTab: (tab) => set({ activeTab: tab }),

  theme: 'dark',
  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', next === 'dark');
    set({ theme: next });
  },
  setTheme: (theme) => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    set({ theme });
  },

  searchQuery: '',
  setSearchQuery: (q) => set({ searchQuery: q }),
  activeFolder: 'all',
  setActiveFolder: (folder) => set({ activeFolder: folder }),
  activeListFilter: null,
  setActiveListFilter: (listId) => set({ activeListFilter: listId }),
  activeLabelFilter: null,
  setActiveLabelFilter: (label) => set({ activeLabelFilter: label }),
  selectedChatId: null,
  selectChat: (chatId) => {
    set((s) => ({
      selectedChatId: chatId,
      replyToMessage: null,
      chats: chatId
        ? s.chats.map((c) => (c.id === chatId ? { ...c, unreadCount: 0 } : c))
        : s.chats,
    }));
    if (chatId) {
      void get().loadChatMessages(chatId);
      void api.markRead(chatId);
    }
  },
  showArchived: false,
  setShowArchived: (show) => set({ showArchived: show }),
  typingChats: {},
  setTyping: (chatId, who) =>
    set((s) => ({ typingChats: { ...s.typingChats, [chatId]: who } })),
  aiDemoMode: true,
  setAiDemoMode: (val) => set({ aiDemoMode: val }),
  toast: null,
  showToast: (msg) => {
    set({ toast: msg });
    setTimeout(() => {
      if (get().toast === msg) set({ toast: null });
    }, 2800);
  },
  serverConnected: false,
  setServerConnected: (v) => set({ serverConnected: v }),
  stickerStudioOpen: false,
  setStickerStudioOpen: (open) => set({ stickerStudioOpen: open }),
  globalWallpaper: '',
  setGlobalWallpaper: (wp) => set({ globalWallpaper: wp }),
  appLocked: false,
  setAppLocked: (locked) => set({ appLocked: locked }),

  // ---------- Profile, Privacy & Security ----------
  me: createEmptyProfile(),
  updateProfile: (patch) => {
    set((s) => ({ me: { ...s.me, ...patch } }));
    const serverPatch: Record<string, unknown> = {};
    if (patch.name !== undefined) serverPatch.displayName = patch.name;
    if (patch.bio !== undefined) serverPatch.bio = patch.bio;
    if (patch.mood !== undefined) serverPatch.statusMessage = patch.mood;
    if (patch.avatar !== undefined) serverPatch.avatarUrl = patch.avatar;
    if (patch.avatarColor !== undefined) serverPatch.avatarColor = patch.avatarColor;
    if (patch.handle !== undefined) serverPatch.handle = patch.handle;
    if (Object.keys(serverPatch).length > 0) {
      void api.updateMe(serverPatch);
    }
  },
  updatePrivacy: (patch) => {
    set((s) => ({ me: { ...s.me, privacy: { ...s.me.privacy, ...patch } } }));
    void api.updateSecuritySettings(patch as Record<string, unknown>);
  },
  toggleBlockContact: (contactId) => {
    const exists = get().me.privacy.blockedIds.includes(contactId);
    const nextBlocked = !exists;
    set((s) => {
      const blockedIds = exists
        ? s.me.privacy.blockedIds.filter((id) => id !== contactId)
        : [...s.me.privacy.blockedIds, contactId];
      return {
        me: { ...s.me, privacy: { ...s.me.privacy, blockedIds } },
        contacts: s.contacts.map((c) =>
          c.id === contactId ? { ...c, isBlocked: nextBlocked } : c
        ),
      };
    });
    void api.updateContact(contactId, { blocked: nextBlocked });
  },
  revokeDevice: (deviceId) => {
    set((s) => ({
      me: {
        ...s.me,
        linkedDevices: s.me.linkedDevices.filter((d) => d.id !== deviceId || d.current),
      },
    }));
    void api.revokeSession(deviceId);
    get().showToast('Device session revoked');
  },
  revokeAllOtherDevices: () => {
    const others = get().me.linkedDevices.filter((d) => !d.current);
    set((s) => ({
      me: {
        ...s.me,
        linkedDevices: s.me.linkedDevices.filter((d) => d.current),
      },
    }));
    others.forEach((d) => {
      void api.revokeSession(d.id);
    });
    get().showToast('All other sessions signed out');
  },
  reports: INITIAL_REPORTS,
  submitReport: (report) => {
    const newReport: SecurityReport = {
      ...report,
      id: uid('rep'),
      status: 'submitted',
      createdAt: new Date().toISOString(),
    };
    set((s) => ({ reports: [newReport, ...s.reports] }));
    get().showToast('Report submitted for review');
    void api.submitReport({
      targetType: report.targetType,
      targetId: report.targetId,
      reason: report.reason,
      details: report.details,
    });
  },

  // ---------- Notifications, Utilities & Backup ----------
  notifications: INITIAL_NOTIFICATIONS,
  updateNotifications: (patch) => {
    set((s) => ({ notifications: { ...s.notifications, ...patch } }));
    void api.updateNotificationSettings(patch as Record<string, unknown>);
  },
  utilities: INITIAL_UTILITIES,
  updateUtilities: (patch) =>
    set((s) => ({ utilities: { ...s.utilities, ...patch } })),
  backupStatus: INITIAL_BACKUP_STATUS,
  runBackup: async (includeMedia = true) => {
    const encrypted = get().me.privacy.backupEncryption;
    set((s) => ({ backupStatus: { ...s.backupStatus, syncStatus: 'syncing' } }));
    await api.triggerBackup(encrypted);
    set((s) => ({
      backupStatus: {
        ...s.backupStatus,
        lastBackupAt: new Date().toISOString(),
        sizeMb: includeMedia ? 12.4 : 2.1,
        includeMedia,
        encrypted,
        syncStatus: 'synced',
      },
    }));
    get().showToast(encrypted ? 'Encrypted backup completed' : 'Backup completed');
  },
  restoreBackup: () => {
    void get().hydrateApp();
    get().showToast('Synced latest state from server');
  },
  exportAllDataJson: () => {
    const s = get();
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        profile: { name: s.me.name, handle: s.me.handle, bio: s.me.bio },
        chats: s.chats,
        messages: s.messages,
        contacts: s.contacts,
        moments: s.moments,
        appointments: s.appointments,
      },
      null,
      2
    );
  },

  // ---------- Contacts ----------
  contacts: [],
  addContact: (contact) => {
    // Route legacy callers through real backend request / direct lookup when handle or qrCode is supplied
    const identifier = contact.qrCode || contact.handle || contact.phone;
    if (identifier) {
      void get().sendContactRequest({ identifier });
    }
  },
  toggleFavoriteContact: (contactId) => {
    const existing = get().contacts.find((c) => c.id === contactId);
    const nextFav = !existing?.isFavorite;
    set((s) => ({
      contacts: s.contacts.map((c) =>
        c.id === contactId ? { ...c, isFavorite: nextFav } : c
      ),
    }));
    void api.updateContact(contactId, { favorite: nextFav });
  },
  updateContactTags: (contactId, tags) => {
    set((s) => ({
      contacts: s.contacts.map((c) => (c.id === contactId ? { ...c, tags } : c)),
    }));
    void api.updateContact(contactId, { tags });
  },
  updatePresence: (payload) => {
    const isOnline = payload.online ?? payload.status === 'online';
    set((s) => ({
      contacts: s.contacts.map((c) =>
        c.id === payload.userId
          ? {
              ...c,
              online: isOnline,
              lastSeen: formatLastSeen(payload.lastSeenAt, isOnline),
              mood: payload.statusMessage ?? c.mood,
            }
          : c
      ),
    }));
  },
  openDirectChat: (contactId) => {
    const state = get();
    const existing = state.chats.find(
      (c) => c.type === 'direct' && c.participants.includes(contactId)
    );
    if (existing) {
      set({ activeTab: 'chats', selectedChatId: existing.id });
      void get().loadChatMessages(existing.id);
      return;
    }
    void api
      .createDirectChat(contactId)
      .then((chatRaw) => {
        const chat = get().upsertChat(chatRaw);
        set({ activeTab: 'chats', selectedChatId: chat.id });
        void get().loadChatMessages(chat.id);
      })
      .catch((err) => {
        get().showToast((err as Error).message || 'Could not open direct chat');
      });
  },

  // ---------- Chats & Organization ----------
  chats: [],
  chatListGroups: [],
  upsertChat: (chatRaw) => {
    const mapped = mapChatDto(chatRaw);
    set((s) => {
      const exists = s.chats.some((c) => c.id === mapped.id);
      return {
        chats: exists
          ? s.chats.map((c) => (c.id === mapped.id ? { ...c, ...mapped } : c))
          : [mapped, ...s.chats],
        messages: s.messages[mapped.id] ? s.messages : { ...s.messages, [mapped.id]: [] },
      };
    });
    return mapped;
  },
  createChatListGroup: (name) =>
    set((s) => ({
      chatListGroups: [...s.chatListGroups, { id: uid('list'), name, chatIds: [] }],
    })),
  toggleChatInList: (listId, chatId) =>
    set((s) => ({
      chatListGroups: s.chatListGroups.map((lg) =>
        lg.id === listId
          ? {
              ...lg,
              chatIds: lg.chatIds.includes(chatId)
                ? lg.chatIds.filter((id) => id !== chatId)
                : [...lg.chatIds, chatId],
            }
          : lg
      ),
    })),
  addChatLabel: (chatId, label) => {
    let nextLabels: string[] = [];
    set((s) => ({
      chats: s.chats.map((c) => {
        if (c.id !== chatId) return c;
        const labels = c.labels || [];
        nextLabels = labels.includes(label) ? labels : [...labels, label];
        return { ...c, labels: nextLabels };
      }),
    }));
    void api.updateChat(chatId, { labels: nextLabels });
  },
  removeChatLabel: (chatId, label) => {
    let nextLabels: string[] = [];
    set((s) => ({
      chats: s.chats.map((c) => {
        if (c.id !== chatId) return c;
        nextLabels = (c.labels || []).filter((l) => l !== label);
        return { ...c, labels: nextLabels };
      }),
    }));
    void api.updateChat(chatId, { labels: nextLabels });
  },
  toggleFavoriteChat: (chatId) => {
    const nextVal = !get().chats.find((c) => c.id === chatId)?.favorite;
    set((s) => ({
      chats: s.chats.map((c) => (c.id === chatId ? { ...c, favorite: nextVal } : c)),
    }));
    void api.updateChat(chatId, { favorite: nextVal });
  },
  setUnreadReminder: (chatId, remindAt) => {
    set((s) => ({
      chats: s.chats.map((c) => (c.id === chatId ? { ...c, unreadReminderAt: remindAt } : c)),
    }));
    get().showToast(remindAt ? 'Reminder set for chat' : 'Reminder cleared');
  },
  setChatWallpaper: (chatId, wallpaper) => {
    set((s) => ({
      chats: s.chats.map((c) => (c.id === chatId ? { ...c, wallpaper } : c)),
    }));
    void api.updateChat(chatId, { wallpaperId: wallpaper });
  },
  updateGroupInfo: (chatId, patch) => {
    set((s) => ({
      chats: s.chats.map((c) => (c.id === chatId ? { ...c, ...patch } : c)),
    }));
    const serverPatch: Record<string, unknown> = {};
    if (patch.name !== undefined) serverPatch.title = patch.name;
    if (patch.description !== undefined) serverPatch.description = patch.description;
    if (patch.shareHistoryWithNewMembers !== undefined) serverPatch.shareHistory = patch.shareHistoryWithNewMembers;
    if (Object.keys(serverPatch).length > 0) {
      void api.updateChat(chatId, serverPatch);
    }
  },
  markChatRead: (chatId) => {
    set((s) => ({
      chats: s.chats.map((c) => (c.id === chatId ? { ...c, unreadCount: 0 } : c)),
    }));
    const msgs = get().messages[chatId] || [];
    const unreadIds = msgs
      .filter((m) => m.senderId !== get().me.id && m.status !== 'read')
      .map((m) => m.id);
    if (unreadIds.length > 0) {
      getSocket()?.emit('message:read', { chatId, messageIds: unreadIds, userId: get().me.id });
    }
    void api.markRead(chatId, unreadIds.length > 0 ? unreadIds : undefined);
  },
  clearChatHistory: (chatId) => {
    set((s) => ({
      messages: { ...s.messages, [chatId]: [] },
      chats: s.chats.map((c) =>
        c.id === chatId ? { ...c, lastMessage: 'History cleared' } : c
      ),
    }));
    get().showToast('Chat history cleared');
  },
  deleteChat: (chatId) => {
    set((s) => {
      const nextMessages = { ...s.messages };
      delete nextMessages[chatId];
      return {
        chats: s.chats.filter((c) => c.id !== chatId),
        messages: nextMessages,
        selectedChatId: s.selectedChatId === chatId ? null : s.selectedChatId,
      };
    });
    void api.deleteChat(chatId);
    get().showToast('Chat deleted');
  },
  bulkUpdateChats: (chatIds, action) => {
    set((s) => {
      if (action === 'delete') {
        const nextMessages = { ...s.messages };
        chatIds.forEach((id) => delete nextMessages[id]);
        return {
          chats: s.chats.filter((c) => !chatIds.includes(c.id)),
          messages: nextMessages,
          selectedChatId: s.selectedChatId && chatIds.includes(s.selectedChatId) ? null : s.selectedChatId,
        };
      }
      return {
        chats: s.chats.map((c) => {
          if (!chatIds.includes(c.id)) return c;
          if (action === 'archive') return { ...c, archived: true };
          if (action === 'unarchive') return { ...c, archived: false };
          if (action === 'mute') return { ...c, muted: true };
          if (action === 'unmute') return { ...c, muted: false };
          if (action === 'read') return { ...c, unreadCount: 0 };
          return c;
        }),
      };
    });
    chatIds.forEach((id) => {
      if (action === 'delete') void api.deleteChat(id);
      if (action === 'archive') void api.updateChat(id, { archived: true });
      if (action === 'unarchive') void api.updateChat(id, { archived: false });
      if (action === 'mute') void api.updateChat(id, { muted: true });
      if (action === 'unmute') void api.updateChat(id, { muted: false });
      if (action === 'read') void api.markRead(id);
    });
    get().showToast(`Updated ${chatIds.length} chat(s)`);
  },
  createGroupChat: (name, participantIds) => {
    const tempId = uid('grp-pending');
    const tempChat: Chat = {
      id: tempId,
      type: 'group',
      name,
      avatarColor: '#1E3A8A',
      participants: Array.from(new Set([get().me.id, ...participantIds])),
      admins: [get().me.id],
      pinned: false,
      archived: false,
      muted: false,
      unreadCount: 0,
      disappearingTimer: null,
      shareHistoryWithNewMembers: true,
      lastMessage: 'Creating group...',
      lastMessageTime: new Date().toISOString(),
      draft: '',
    };
    set((s) => ({
      chats: [tempChat, ...s.chats],
      messages: { ...s.messages, [tempId]: [] },
      activeTab: 'chats',
      selectedChatId: tempId,
    }));

    void api
      .createGroupChat({ title: name, memberIds: participantIds })
      .then((serverChatRaw) => {
        const serverChat = mapChatDto(serverChatRaw);
        set((s) => {
          const nextMsgs = { ...s.messages };
          delete nextMsgs[tempId];
          nextMsgs[serverChat.id] = nextMsgs[serverChat.id] || [];
          return {
            chats: [serverChat, ...s.chats.filter((c) => c.id !== tempId && c.id !== serverChat.id)],
            messages: nextMsgs,
            selectedChatId: s.selectedChatId === tempId ? serverChat.id : s.selectedChatId,
          };
        });
        get().showToast(`Created group "${name}"`);
      })
      .catch((err) => {
        set((s) => ({
          chats: s.chats.filter((c) => c.id !== tempId),
          selectedChatId: s.selectedChatId === tempId ? null : s.selectedChatId,
        }));
        get().showToast((err as Error).message || 'Failed to create group');
      });

    return tempId;
  },

  // ---------- Messages ----------
  messages: {},
  scheduledMessages: [],
  replyToMessage: null,
  setReplyToMessage: (msg) => set({ replyToMessage: msg }),
  updateDraft: (chatId, draft) =>
    set((s) => ({
      chats: s.chats.map((c) => (c.id === chatId ? { ...c, draft } : c)),
    })),
  togglePinChat: (chatId) => {
    const nextVal = !get().chats.find((c) => c.id === chatId)?.pinned;
    set((s) => ({
      chats: s.chats.map((c) => (c.id === chatId ? { ...c, pinned: nextVal } : c)),
    }));
    void api.updateChat(chatId, { pinned: nextVal });
  },
  toggleArchiveChat: (chatId) => {
    const nextVal = !get().chats.find((c) => c.id === chatId)?.archived;
    set((s) => ({
      chats: s.chats.map((c) => (c.id === chatId ? { ...c, archived: nextVal } : c)),
    }));
    void api.updateChat(chatId, { archived: nextVal });
  },
  toggleMuteChat: (chatId) => {
    const nextVal = !get().chats.find((c) => c.id === chatId)?.muted;
    set((s) => ({
      chats: s.chats.map((c) => (c.id === chatId ? { ...c, muted: nextVal } : c)),
    }));
    void api.updateChat(chatId, { muted: nextVal });
  },
  setDisappearingTimer: (chatId, seconds) => {
    set((s) => ({
      chats: s.chats.map((c) => (c.id === chatId ? { ...c, disappearingTimer: seconds } : c)),
    }));
    void api.updateChat(chatId, { disappearingSeconds: seconds ?? 0 });
  },

  loadChatMessages: async (chatId) => {
    const msgs = await api.getMessages(chatId);
    if (!Array.isArray(msgs)) return;
    const { me, contacts } = get();
    set((s) => ({
      messages: {
        ...s.messages,
        [chatId]: msgs.map((m) => mapMessageDto(m, me, contacts)),
      },
    }));
  },

  sendMessage: (chatId, payload) => {
    const state = get();
    const chat = state.chats.find((c) => c.id === chatId);
    const suspicious = SUSPICIOUS_URL_REGEX.test(payload.text || '');
    const replyTo =
      payload.replyToOverride ||
      (state.replyToMessage
        ? {
            id: state.replyToMessage.id,
            senderName: state.replyToMessage.senderName,
            text: state.replyToMessage.text,
            isPrivate: payload.isPrivateReply,
          }
        : undefined);

    const tempId = uid('msg-tmp');
    const msg: Message = {
      id: tempId,
      chatId,
      senderId: state.me.id,
      senderName: state.me.name,
      senderAvatarColor: state.me.avatarColor,
      type: payload.type || 'text',
      text: payload.text,
      timestamp: new Date().toISOString(),
      status: 'sending',
      reactions: {},
      replyTo,
      disappearingTimer: chat?.disappearingTimer ?? null,
      viewOnce: payload.viewOnce ?? state.me.privacy.viewOnceDefault,
      suspiciousLink: suspicious,
      voiceMeta: payload.voiceMeta,
      videoNoteMeta: payload.videoNoteMeta,
      mediaUrl: payload.mediaUrl,
      mediaGradient: payload.mediaGradient,
      document: payload.document,
      location: payload.location,
      poll: payload.poll,
      contactCard: payload.contactCard,
      sticker: payload.sticker,
      gif: payload.gif,
      productInquiry: payload.productInquiry,
    };

    const preview =
      payload.type === 'voice'
        ? `🎤 Voice note (${payload.voiceMeta?.duration || 0}s)`
        : payload.type === 'video_note'
          ? '🎥 Video message'
          : payload.type === 'poll'
            ? `📊 Poll: ${payload.poll?.question || payload.text}`
            : payload.type === 'location' || payload.type === 'live_location'
              ? `📍 ${payload.location?.label || 'Location shared'}`
              : payload.type === 'document'
                ? `📄 ${payload.document?.name || payload.text}`
                : payload.type === 'sticker'
                  ? `${payload.sticker?.emoji || '✨'} Sticker`
                  : payload.type === 'gif'
                    ? `GIF: ${payload.gif?.title || payload.text}`
                    : payload.type === 'product_inquiry'
                      ? `🛍️ Inquiry: ${payload.productInquiry?.productName || payload.text}`
                      : payload.text;

    set((s) => ({
      replyToMessage: null,
      messages: {
        ...s.messages,
        [chatId]: [...(s.messages[chatId] || []), msg],
      },
      chats: s.chats.map((c) =>
        c.id === chatId
          ? {
              ...c,
              lastMessage: preview,
              lastMessageTime: msg.timestamp,
              draft: '',
            }
          : c
      ),
    }));

    const serverType =
      payload.type === 'document'
        ? 'file'
        : payload.type === 'product_inquiry'
          ? 'product'
          : payload.type || 'text';

    const metadata: Record<string, unknown> = {};
    if (replyTo) metadata.replyTo = replyTo;
    if (payload.mediaUrl) {
      metadata.mediaUrl = payload.mediaUrl;
      metadata.attachment = {
        url: payload.mediaUrl,
        name: payload.document?.name || payload.text || 'attachment',
        mimeType: payload.document?.mimeType || (payload.type === 'image' ? 'image/png' : 'application/octet-stream'),
        sizeBytes: 0,
      };
    }
    if (payload.voiceMeta) {
      metadata.voice = {
        durationSec: payload.voiceMeta.duration,
        audioUrl: payload.mediaUrl,
        transcript: payload.voiceMeta.transcript,
        summary: payload.voiceMeta.summary,
      };
    }
    if (payload.poll) {
      metadata.poll = {
        question: payload.poll.question,
        multipleChoice: Boolean(payload.poll.multiple),
        options: payload.poll.options.map((o) => ({
          id: o.id,
          text: o.text,
          voterIds: o.votes || [],
        })),
      };
    }
    if (payload.sticker) metadata.sticker = payload.sticker;
    if (payload.gif) metadata.gif = payload.gif;
    if (payload.mediaGradient) metadata.mediaGradient = payload.mediaGradient;

    void api
      .sendMessage(chatId, {
        type: serverType,
        attachmentType: serverType,
        body: payload.text || preview,
        replyToId: replyTo?.id,
        replyPrivately: payload.isPrivateReply,
        viewOnce: payload.viewOnce,
        location: payload.location,
        contactCard: payload.contactCard
          ? {
              userId: payload.contactCard.contactId,
              displayName: payload.contactCard.name,
              handle: payload.contactCard.handle,
              avatarUrl: '',
            }
          : undefined,
        metadata,
      })
      .then((serverRaw) => {
        if (!serverRaw) return;
        const serverMsg = mapMessageDto(serverRaw, get().me, get().contacts);
        set((s) => {
          const list = s.messages[chatId] || [];
          const withoutTemp = list.filter((m) => m.id !== tempId);
          const alreadyHas = withoutTemp.some((m) => m.id === serverMsg.id);
          return {
            messages: {
              ...s.messages,
              [chatId]: alreadyHas
                ? withoutTemp.map((m) => (m.id === serverMsg.id ? serverMsg : m))
                : [...withoutTemp, serverMsg],
            },
          };
        });
      });

    return msg;
  },

  scheduleMessage: (chatId, text, sendAt) => {
    set((s) => ({
      scheduledMessages: [...s.scheduledMessages, { id: uid('sched'), chatId, text, sendAt }],
    }));
    get().showToast(
      `Message scheduled for ${new Date(sendAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    );
  },
  cancelScheduledMessage: (id) =>
    set((s) => ({
      scheduledMessages: s.scheduledMessages.filter((sm) => sm.id !== id),
    })),

  editMessage: (chatId, messageId, newText) => {
    set((s) => ({
      messages: {
        ...s.messages,
        [chatId]: (s.messages[chatId] || []).map((m) =>
          m.id === messageId
            ? { ...m, text: newText, edited: true, editedAt: new Date().toISOString() }
            : m
        ),
      },
    }));
    void api.editMessage(messageId, newText);
  },

  deleteMessage: (chatId, messageId, forEveryone = false) => {
    set((s) => ({
      messages: {
        ...s.messages,
        [chatId]: forEveryone
          ? (s.messages[chatId] || []).map((m) =>
              m.id === messageId ? { ...m, recalled: true, text: 'This message was deleted' } : m
            )
          : (s.messages[chatId] || []).filter((m) => m.id !== messageId),
      },
    }));
    get().showToast(forEveryone ? 'Deleted for everyone' : 'Deleted for you');
    void api.deleteMessage(messageId, forEveryone);
  },

  forwardMessage: (sourceMsg, targetChatId) => {
    get().sendMessage(targetChatId, {
      type: sourceMsg.type,
      text: sourceMsg.text,
      mediaUrl: sourceMsg.mediaUrl,
      document: sourceMsg.document,
      location: sourceMsg.location,
      sticker: sourceMsg.sticker,
      gif: sourceMsg.gif,
    });
    get().showToast('Message forwarded');
  },

  togglePinMessage: (chatId, messageId) => {
    const target = (get().messages[chatId] || []).find((m) => m.id === messageId);
    const nextPinned = !target?.pinned;
    set((s) => ({
      messages: {
        ...s.messages,
        [chatId]: (s.messages[chatId] || []).map((m) =>
          m.id === messageId ? { ...m, pinned: nextPinned } : m
        ),
      },
    }));
    void api.pinMessage(messageId, nextPinned);
  },

  toggleStarMessage: (chatId, messageId) => {
    const target = (get().messages[chatId] || []).find((m) => m.id === messageId);
    const nextStarred = !target?.starred;
    set((s) => ({
      messages: {
        ...s.messages,
        [chatId]: (s.messages[chatId] || []).map((m) =>
          m.id === messageId ? { ...m, starred: nextStarred } : m
        ),
      },
    }));
    void api.starMessage(messageId, nextStarred);
  },

  openViewOnceMessage: (chatId, messageId) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [chatId]: (s.messages[chatId] || []).map((m) =>
          m.id === messageId ? { ...m, viewOnceOpened: true } : m
        ),
      },
    })),

  receiveIncomingMessage: (raw) => {
    const state = get();
    const msg =
      'body' in raw && !('text' in raw)
        ? mapMessageDto(raw as Record<string, unknown>, state.me, state.contacts)
        : (raw as Message);

    const chatExists = state.chats.some((c) => c.id === msg.chatId);
    const existingList = state.messages[msg.chatId] || [];
    const alreadyExists = existingList.some((m) => m.id === msg.id);
    const isActive =
      state.selectedChatId === msg.chatId &&
      state.activeTab === 'chats' &&
      !(typeof document !== 'undefined' && document.hidden);
    const isFromMe = msg.senderId === state.me.id;

    set((s) => ({
      messages: {
        ...s.messages,
        [msg.chatId]: alreadyExists
          ? existingList.map((m) => (m.id === msg.id ? msg : m))
          : [...existingList, msg],
      },
      chats: s.chats.map((c) =>
        c.id === msg.chatId
          ? {
              ...c,
              lastMessage: msg.text,
              lastMessageTime: msg.timestamp,
              unreadCount: isActive || isFromMe ? 0 : c.unreadCount + (alreadyExists ? 0 : 1),
            }
          : c
      ),
    }));

    // If a new chat arrived we didn't have in memory yet, refresh chat list
    if (!chatExists && msg.chatId) {
      void api.getChats().then((res) => {
        if (Array.isArray(res)) {
          set({ chats: res.map(mapChatDto) });
        }
      });
    }

    if (!isFromMe && !alreadyExists) {
      const sock = getSocket();
      sock?.emit('message:delivered', {
        chatId: msg.chatId,
        messageIds: [msg.id],
        userId: state.me.id,
      });

      if (isActive) {
        sock?.emit('message:read', {
          chatId: msg.chatId,
          messageIds: [msg.id],
          userId: state.me.id,
        });
        void api.markRead(msg.chatId, [msg.id]);
      } else {
        const chat = state.chats.find((c) => c.id === msg.chatId);
        maybeNotifyBackgroundMessage(
          msg,
          Boolean(chat?.muted || state.notifications.muteAll),
          state.notifications.sound !== 'silent'
        );
      }
    }
  },

  applyMessageEdit: ({ chatId, messageId, body, editedAt }) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [chatId]: (s.messages[chatId] || []).map((m) =>
          m.id === messageId
            ? { ...m, text: body, edited: true, editedAt: editedAt || new Date().toISOString() }
            : m
        ),
      },
    })),

  applyMessageReact: ({ chatId, messageId, message }) => {
    if (!message) return;
    const reactions = reactionsArrayToMap(message.reactions);
    set((s) => ({
      messages: {
        ...s.messages,
        [chatId]: (s.messages[chatId] || []).map((m) =>
          m.id === messageId ? { ...m, reactions } : m
        ),
      },
    }));
  },

  applyMessageRecall: ({ chatId, messageId }) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [chatId]: (s.messages[chatId] || []).map((m) =>
          m.id === messageId ? { ...m, recalled: true, text: 'This message was recalled' } : m
        ),
      },
    })),

  applyMessageDelivered: ({ chatId, messageIds }) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [chatId]: (s.messages[chatId] || []).map((m) =>
          messageIds.includes(m.id) && m.status !== 'read' ? { ...m, status: 'delivered' } : m
        ),
      },
    })),

  applyMessageRead: ({ chatId, messageIds }) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [chatId]: (s.messages[chatId] || []).map((m) =>
          messageIds.includes(m.id) ? { ...m, status: 'read' } : m
        ),
      },
    })),

  toggleReaction: (chatId, messageId, emoji) => {
    const userId = get().me.id;
    set((s) => ({
      messages: {
        ...s.messages,
        [chatId]: (s.messages[chatId] || []).map((m) => {
          if (m.id !== messageId) return m;
          const prev = m.reactions[emoji] || [];
          const next = prev.includes(userId)
            ? prev.filter((id) => id !== userId)
            : [...prev, userId];
          const reactions = { ...m.reactions };
          if (next.length === 0) delete reactions[emoji];
          else reactions[emoji] = next;
          return { ...m, reactions };
        }),
      },
    }));
    void api.reactMessage(messageId, emoji, userId);
  },

  recallMessage: (chatId, messageId) => {
    set((s) => ({
      messages: {
        ...s.messages,
        [chatId]: (s.messages[chatId] || []).map((m) =>
          m.id === messageId ? { ...m, recalled: true, text: 'This message was recalled' } : m
        ),
      },
    }));
    get().showToast('Message recalled');
    void api.recallMessage(messageId);
  },

  votePoll: (chatId, messageId, optionId) => {
    const userId = get().me.id;
    set((s) => ({
      messages: {
        ...s.messages,
        [chatId]: (s.messages[chatId] || []).map((m) => {
          if (m.id !== messageId || !m.poll) return m;
          const options = m.poll.options.map((opt) => {
            const cleaned = opt.votes.filter((id) => id !== userId);
            if (opt.id === optionId && !opt.votes.includes(userId)) {
              return { ...opt, votes: [...cleaned, userId] };
            }
            return { ...opt, votes: cleaned };
          });
          return { ...m, poll: { ...m.poll, options } };
        }),
      },
    }));
    void api.votePoll(messageId, optionId, userId);
  },

  translateMessage: async (chatId, messageId, targetLang = 'English') => {
    const msg = (get().messages[chatId] || []).find((m) => m.id === messageId);
    if (!msg) return;
    if (msg.translatedText) {
      set((s) => ({
        messages: {
          ...s.messages,
          [chatId]: (s.messages[chatId] || []).map((m) =>
            m.id === messageId ? { ...m, translatedText: undefined } : m
          ),
        },
      }));
      return;
    }
    set((s) => ({
      messages: {
        ...s.messages,
        [chatId]: (s.messages[chatId] || []).map((m) =>
          m.id === messageId ? { ...m, isTranslating: true } : m
        ),
      },
    }));
    const res = await api.translateMessage(msg.text, targetLang);
    set((s) => ({
      aiDemoMode: res.demoMode,
      messages: {
        ...s.messages,
        [chatId]: (s.messages[chatId] || []).map((m) =>
          m.id === messageId
            ? { ...m, isTranslating: false, translatedText: res.data, demoMode: res.demoMode }
            : m
        ),
      },
    }));
  },

  transcribeVoiceMessage: async (chatId, messageId) => {
    const msg = (get().messages[chatId] || []).find((m) => m.id === messageId);
    if (!msg) return;
    const res = await api.transcribeVoice(msg.voiceMeta?.duration || 12);
    set((s) => ({
      aiDemoMode: res.demoMode,
      messages: {
        ...s.messages,
        [chatId]: (s.messages[chatId] || []).map((m) =>
          m.id === messageId
            ? {
                ...m,
                voiceMeta: {
                  duration: m.voiceMeta?.duration || 12,
                  transcript: res.data.transcript,
                  summary: res.data.summary,
                  demoMode: res.demoMode,
                },
              }
            : m
        ),
      },
    }));
  },

  // ---------- Status (24h TTL, real server synced) ----------
  statuses: [],
  addStatus: (text, bgGradient, mediaType = 'text', privacy = 'friends') => {
    const me = get().me;
    const tempId = uid('st');
    const localItem: StatusItem = {
      id: tempId,
      userId: me.id,
      userName: me.name,
      userHandle: me.handle,
      avatarColor: me.avatarColor,
      text,
      mediaType,
      bgGradient,
      privacy,
      reactions: {},
      timestamp: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 24 * 3600_000).toISOString(),
      viewed: true,
      replies: [],
    };
    set((s) => ({ statuses: [localItem, ...s.statuses] }));
    void api
      .createStatus({
        type: mediaType === 'photo' ? 'image' : mediaType === 'video' ? 'video' : 'text',
        caption: text,
        bgColor: bgGradient,
        audience: privacy === 'friends' ? 'contacts' : privacy === 'close' ? 'close_friends' : privacy === 'only_me' ? 'nobody' : 'everyone',
      })
      .then((serverRaw) => {
        if (!serverRaw) return;
        const mapped = mapStatusDto(serverRaw, get().me, get().contacts);
        set((s) => ({
          statuses: s.statuses.map((st) => (st.id === tempId ? mapped : st)),
        }));
      });
  },
  addIncomingStatus: (raw) => {
    const mapped = mapStatusDto(raw, get().me, get().contacts);
    set((s) => {
      if (s.statuses.some((st) => st.id === mapped.id)) return s;
      return { statuses: [mapped, ...s.statuses] };
    });
  },
  markStatusViewed: (statusId) => {
    set((s) => ({
      statuses: s.statuses.map((st) => (st.id === statusId ? { ...st, viewed: true } : st)),
    }));
    void api.markStatusViewed(statusId);
  },
  reactStatus: (statusId, emoji) =>
    set((s) => ({
      statuses: s.statuses.map((st) => {
        if (st.id !== statusId) return st;
        const reactions = { ...(st.reactions || {}) };
        reactions[emoji] = (reactions[emoji] || 0) + 1;
        return { ...st, reactions };
      }),
    })),
  replyStatus: (statusId, text) => {
    set((s) => ({
      statuses: s.statuses.map((st) =>
        st.id === statusId
          ? {
              ...st,
              replies: [
                ...st.replies,
                { id: uid('sr'), senderName: s.me.name, text, timestamp: new Date().toISOString() },
              ],
            }
          : st
      ),
    }));
    void api.replyStatus(statusId, text);
  },

  // ---------- Moments (real server synced) ----------
  moments: [],
  addMoment: (post) => {
    const me = get().me;
    const tempId = uid('mom');
    const newPost: MomentPost = {
      id: tempId,
      authorId: me.id,
      authorName: me.name,
      authorHandle: me.handle,
      avatarColor: me.avatarColor,
      text: post.text,
      mediaType: post.mediaType || (post.imageGradient || post.imageUrl ? 'photo' : 'text'),
      imageGradient: post.imageGradient,
      imageUrl: post.imageUrl,
      location: post.location,
      hashtags: post.hashtags || [],
      category: post.category || 'General',
      privacy: post.privacy,
      timestamp: new Date().toISOString(),
      likes: [],
      reactions: {},
      reposts: 0,
      shares: 0,
      comments: [],
      aiCaptionUsed: post.aiCaptionUsed,
    };
    set((s) => ({ moments: [newPost, ...s.moments] }));
    void api
      .createMoment({
        body: post.text,
        mediaUrls: post.imageUrl ? [post.imageUrl] : [],
        locationLabel: post.location,
        hashtags: post.hashtags || [],
        visibility: post.privacy === 'friends' ? 'contacts' : post.privacy === 'close' ? 'close_friends' : post.privacy === 'only_me' ? 'nobody' : 'everyone',
      })
      .then((serverRaw) => {
        if (!serverRaw) return;
        const mapped = mapMomentDto(serverRaw, get().me, get().contacts);
        set((s) => ({
          moments: s.moments.map((m) => (m.id === tempId ? { ...mapped, imageGradient: post.imageGradient } : m)),
        }));
      });
  },
  addIncomingMoment: (raw) => {
    const mapped = mapMomentDto(raw, get().me, get().contacts);
    set((s) => {
      if (s.moments.some((m) => m.id === mapped.id)) return s;
      return { moments: [mapped, ...s.moments] };
    });
  },
  toggleLikeMoment: (momentId) => {
    const meId = get().me.id;
    set((s) => ({
      moments: s.moments.map((m) => {
        if (m.id !== momentId) return m;
        const liked = m.likes.includes(meId);
        return {
          ...m,
          likes: liked ? m.likes.filter((id) => id !== meId) : [...m.likes, meId],
        };
      }),
    }));
    void api.likeMoment(momentId, meId);
  },
  reactMoment: (momentId, emoji) =>
    set((s) => ({
      moments: s.moments.map((m) => {
        if (m.id !== momentId) return m;
        const reactions = { ...(m.reactions || {}) };
        reactions[emoji] = (reactions[emoji] || 0) + 1;
        return { ...m, reactions };
      }),
    })),
  repostMoment: (momentId) => {
    set((s) => ({
      moments: s.moments.map((m) =>
        m.id === momentId ? { ...m, reposts: (m.reposts || 0) + 1 } : m
      ),
    }));
    get().showToast('Reposted to your feed');
  },
  shareMoment: (momentId) => {
    set((s) => ({
      moments: s.moments.map((m) =>
        m.id === momentId ? { ...m, shares: (m.shares || 0) + 1 } : m
      ),
    }));
    get().showToast('Link copied to share');
  },
  addMomentComment: (momentId, text) => {
    const authorName = get().me.name;
    set((s) => ({
      moments: s.moments.map((m) =>
        m.id === momentId
          ? {
              ...m,
              comments: [
                ...m.comments,
                { id: uid('mc'), authorName, text, timestamp: new Date().toISOString() },
              ],
            }
          : m
      ),
    }));
    void api.commentMoment(momentId, text);
  },

  // ---------- Ecosystem Catalog ----------
  shortVideos: INITIAL_SHORT_VIDEOS,
  toggleLikeShortVideo: (videoId) => {
    const meId = get().me.id;
    set((s) => ({
      shortVideos: s.shortVideos.map((v) => {
        if (v.id !== videoId) return v;
        const liked = v.likes.includes(meId);
        return { ...v, likes: liked ? v.likes.filter((id) => id !== meId) : [...v.likes, meId] };
      }),
    }));
  },
  addShortVideoComment: (videoId, text) => {
    const authorName = get().me.name;
    set((s) => ({
      shortVideos: s.shortVideos.map((v) =>
        v.id === videoId
          ? {
              ...v,
              comments: [
                ...v.comments,
                { id: uid('svc'), authorName, text, timestamp: new Date().toISOString() },
              ],
            }
          : v
      ),
    }));
  },
  shareShortVideo: (videoId) => {
    set((s) => ({
      shortVideos: s.shortVideos.map((v) =>
        v.id === videoId ? { ...v, shares: v.shares + 1 } : v
      ),
    }));
    get().showToast('Video link copied');
  },
  repostShortVideo: (videoId) => {
    set((s) => ({
      shortVideos: s.shortVideos.map((v) =>
        v.id === videoId ? { ...v, reposts: v.reposts + 1 } : v
      ),
    }));
    get().showToast('Short video reposted');
  },

  liveRooms: INITIAL_LIVE_ROOMS,
  creators: INITIAL_CREATORS,
  toggleFollowCreator: (creatorId) =>
    set((s) => ({
      creators: s.creators.map((c) =>
        c.id === creatorId
          ? {
              ...c,
              following: !c.following,
              followers: c.following ? c.followers - 1 : c.followers + 1,
            }
          : c
      ),
    })),

  stickerPacks: INITIAL_STICKER_PACKS,
  stickers: STICKER_PACK,
  favoriteStickerIds: ['stk-ship', 'stk-spark'],
  toggleInstallStickerPack: (packId) =>
    set((s) => ({
      stickerPacks: s.stickerPacks.map((p) =>
        p.id === packId ? { ...p, installed: !p.installed } : p
      ),
    })),
  toggleFavoriteSticker: (stickerId) =>
    set((s) => ({
      favoriteStickerIds: s.favoriteStickerIds.includes(stickerId)
        ? s.favoriteStickerIds.filter((id) => id !== stickerId)
        : [...s.favoriteStickerIds, stickerId],
    })),
  addCustomSticker: (sticker) => {
    const item: StickerItem = { ...sticker, id: uid('stk-custom'), isCustom: true };
    set((s) => ({
      stickers: [item, ...s.stickers],
      favoriteStickerIds: [item.id, ...s.favoriteStickerIds],
    }));
    get().showToast('Custom sticker added to pack');
    return item;
  },

  officialAccounts: INITIAL_OFFICIAL_ACCOUNTS,
  toggleSubscribeAccount: (accountId) =>
    set((s) => ({
      officialAccounts: s.officialAccounts.map((a) =>
        a.id === accountId ? { ...a, subscribed: !a.subscribed } : a
      ),
    })),
  toggleAccountNotifications: (accountId) =>
    set((s) => ({
      officialAccounts: s.officialAccounts.map((a) =>
        a.id === accountId ? { ...a, notificationsEnabled: !a.notificationsEnabled } : a
      ),
    })),
  miniPrograms: INITIAL_MINI_PROGRAMS,
  miniGames: INITIAL_MINI_GAMES,
  coupons: INITIAL_COUPONS,
  claimCoupon: (couponId) => {
    set((s) => ({
      coupons: s.coupons.map((c) => (c.id === couponId ? { ...c, claimed: true } : c)),
    }));
    get().showToast('Coupon claimed to your collection');
  },
  appointments: INITIAL_APPOINTMENTS,
  addAppointment: (apt) => {
    set((s) => ({
      appointments: [{ ...apt, id: uid('apt'), status: 'confirmed' }, ...s.appointments],
    }));
    get().showToast('Appointment booked');
  },
  cancelAppointment: (id) => {
    set((s) => ({
      appointments: s.appointments.map((a) => (a.id === id ? { ...a, status: 'cancelled' } : a)),
    }));
    get().showToast('Appointment cancelled');
  },
  travelItems: INITIAL_TRAVEL,
  publicServices: INITIAL_PUBLIC_SERVICES,

  businessProfile: INITIAL_BUSINESS_PROFILE,
  updateBusinessProfile: (patch) =>
    set((s) => ({ businessProfile: { ...s.businessProfile, ...patch } })),
  businessProducts: INITIAL_BUSINESS_PRODUCTS,
  addBusinessProduct: (prod) => {
    set((s) => ({ businessProducts: [{ ...prod, id: uid('prod') }, ...s.businessProducts] }));
    get().showToast('Product added to catalog');
  },
  updateBusinessProduct: (id, patch) =>
    set((s) => ({
      businessProducts: s.businessProducts.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    })),
  deleteBusinessProduct: (id) => {
    set((s) => ({ businessProducts: s.businessProducts.filter((p) => p.id !== id) }));
    get().showToast('Product removed');
  },
  quickReplies: INITIAL_QUICK_REPLIES,
  addQuickReply: (shortcut, message) =>
    set((s) => ({
      quickReplies: [
        ...s.quickReplies,
        { id: uid('qr'), shortcut: shortcut.startsWith('/') ? shortcut : `/${shortcut}`, message },
      ],
    })),
  deleteQuickReply: (id) =>
    set((s) => ({ quickReplies: s.quickReplies.filter((qr) => qr.id !== id) })),
  customers: INITIAL_CUSTOMERS,
  updateCustomerLabel: (customerId, label) =>
    set((s) => ({
      customers: s.customers.map((c) =>
        c.id === customerId ? { ...c, label, updatedAt: new Date().toISOString() } : c
      ),
    })),
  addCustomerNote: (customerId, notes) =>
    set((s) => ({
      customers: s.customers.map((c) =>
        c.id === customerId ? { ...c, notes, updatedAt: new Date().toISOString() } : c
      ),
    })),
  sendProductInquiry: (product) => {
    const state = get();
    const targetChatId = state.selectedChatId || state.chats[0]?.id;
    if (!targetChatId) {
      state.showToast('Add a contact first to send a product inquiry.');
      return;
    }
    state.sendMessage(targetChatId, {
      type: 'product_inquiry',
      text: `Hi! I have a question about "${product.name}".`,
      productInquiry: {
        productId: product.id,
        productName: product.name,
        category: product.category,
        note: product.description,
        svgColor: product.accentColor,
      },
    });
    set({ activeTab: 'chats', selectedChatId: targetChatId });
    get().showToast(`Sent inquiry for ${product.name}`);
  },

  // ---------- Broadcasts (Real Multi-User) ----------
  broadcasts: INITIAL_BROADCASTS,
  createBroadcast: (name, recipientIds) =>
    set((s) => ({
      broadcasts: [
        { id: uid('bc'), name, recipientIds, createdAt: new Date().toISOString() },
        ...s.broadcasts,
      ],
    })),
  sendBroadcastMessage: (recipientIds, text) => {
    if (!recipientIds.length || !text.trim()) return;
    void api
      .sendBroadcast({ recipientIds, body: text })
      .then((res) => {
        get().showToast(`Broadcast sent to ${res.count} contact(s)`);
      })
      .catch(() => {
        get().showToast('Could not send broadcast');
      });
  },

  // ---------- Calls (Real WebRTC Signaling via Socket.IO) ----------
  callHistory: [],
  activeCall: null,
  incomingCallSignal: null,
  startCall: (contactId, type, isGroup = false) => {
    const contact = get().contacts.find((c) => c.id === contactId);
    const chat = get().chats.find((c) => c.id === contactId);
    const callId = uid('call');
    const name = contact?.name || chat?.name || 'Contact';
    const color = contact?.avatarColor || chat?.avatarColor || '#0D9488';
    const participants = isGroup
      ? (chat?.participants || [get().me.id])
          .slice(0, 6)
          .map((pid) => {
            const pc = get().contacts.find((x) => x.id === pid);
            return {
              id: pid,
              name: pid === get().me.id ? get().me.name : pc?.name || 'Member',
              avatarColor: pid === get().me.id ? get().me.avatarColor : pc?.avatarColor || '#14B8A6',
              muted: false,
              cameraOff: type === 'audio',
              isSpeaking: false,
            };
          })
      : [
          {
            id: contactId,
            name,
            avatarColor: color,
            muted: false,
            cameraOff: type === 'audio',
            isSpeaking: false,
          },
        ];

    set({
      incomingCallSignal: null,
      activeCall: {
        contactId,
        contactName: name,
        avatarColor: color,
        type,
        direction: 'outgoing',
        status: 'ringing',
        isGroup,
        participants,
        startedAt: null,
        muted: false,
        cameraOff: type === 'audio',
        facingMode: 'user',
        speakerOn: true,
        screenSharing: false,
        minimized: false,
        callLink: `${window.location.origin}/?call=${callId}`,
        quality: 'excellent',
        qualityMode: get().utilities.lowDataCalls ? 'data_saver' : 'auto',
        transferredDevice: null,
        transcriptNotes: [],
      },
    });
  },
  receiveIncomingCall: (contactId, type, signalMeta) => {
    const contact = get().contacts.find((c) => c.id === contactId);
    set({
      incomingCallSignal: signalMeta || null,
      activeCall: {
        contactId,
        contactName: signalMeta?.fromUserName || contact?.name || 'Incoming Caller',
        avatarColor: signalMeta?.fromAvatarColor || contact?.avatarColor || '#14B8A6',
        type,
        direction: 'incoming',
        status: 'incoming',
        startedAt: null,
        muted: false,
        cameraOff: type === 'audio',
        facingMode: 'user',
        speakerOn: true,
        screenSharing: false,
        minimized: false,
        callLink: signalMeta?.callId ? `${window.location.origin}/?call=${signalMeta.callId}` : undefined,
        quality: 'excellent',
        qualityMode: 'auto',
        transcriptNotes: [],
      },
    });
  },
  setActiveCallConnected: () =>
    set((s) =>
      s.activeCall
        ? { activeCall: { ...s.activeCall, status: 'connected', startedAt: s.activeCall.startedAt ?? Date.now() } }
        : s
    ),
  acceptCall: () =>
    set((s) =>
      s.activeCall
        ? { activeCall: { ...s.activeCall, status: 'connected', startedAt: Date.now() } }
        : s
    ),
  endCall: () => {
    const call = get().activeCall;
    const signal = get().incomingCallSignal;
    if (call) {
      const duration = call.startedAt ? Math.max(1, Math.floor((Date.now() - call.startedAt) / 1000)) : 0;
      if (call.contactId) {
        const sock = getSocket();
        const event = call.status === 'incoming' ? 'call:reject' : 'call:end';
        sock?.emit(event, {
          callId: signal?.callId || uid('call'),
          chatId: signal?.chatId,
          fromUserId: get().me.id,
          toUserId: call.contactId,
          type: call.type === 'video' ? 'video' : 'voice',
        });
      }
      set((s) => ({
        activeCall: null,
        incomingCallSignal: null,
        callHistory: [
          {
            id: uid('call'),
            contactId: call.contactId,
            contactName: call.contactName,
            avatarColor: call.avatarColor,
            type: call.type,
            direction: call.direction === 'incoming' && duration === 0 ? 'missed' : call.direction,
            isGroup: call.isGroup,
            duration,
            timestamp: new Date().toISOString(),
          },
          ...s.callHistory,
        ],
      }));
    } else {
      set({ activeCall: null, incomingCallSignal: null });
    }
  },
  endCallSilent: () => {
    const call = get().activeCall;
    if (call) {
      const duration = call.startedAt ? Math.max(1, Math.floor((Date.now() - call.startedAt) / 1000)) : 0;
      set((s) => ({
        activeCall: null,
        incomingCallSignal: null,
        callHistory: [
          {
            id: uid('call'),
            contactId: call.contactId,
            contactName: call.contactName,
            avatarColor: call.avatarColor,
            type: call.type,
            direction: call.direction === 'incoming' && duration === 0 ? 'missed' : call.direction,
            isGroup: call.isGroup,
            duration,
            timestamp: new Date().toISOString(),
          },
          ...s.callHistory,
        ],
      }));
    } else {
      set({ activeCall: null, incomingCallSignal: null });
    }
  },
  toggleCallMute: () =>
    set((s) => (s.activeCall ? { activeCall: { ...s.activeCall, muted: !s.activeCall.muted } } : s)),
  toggleCallCamera: () =>
    set((s) =>
      s.activeCall ? { activeCall: { ...s.activeCall, cameraOff: !s.activeCall.cameraOff } } : s
    ),
  toggleCallFacingMode: () =>
    set((s) =>
      s.activeCall
        ? {
            activeCall: {
              ...s.activeCall,
              facingMode: s.activeCall.facingMode === 'environment' ? 'user' : 'environment',
            },
          }
        : s
    ),
  toggleCallSpeaker: () =>
    set((s) =>
      s.activeCall ? { activeCall: { ...s.activeCall, speakerOn: !s.activeCall.speakerOn } } : s
    ),
  toggleCallScreenShare: () =>
    set((s) =>
      s.activeCall
        ? { activeCall: { ...s.activeCall, screenSharing: !s.activeCall.screenSharing } }
        : s
    ),
  toggleCallMinimize: () =>
    set((s) =>
      s.activeCall ? { activeCall: { ...s.activeCall, minimized: !s.activeCall.minimized } } : s
    ),
  setCallQualityMode: (mode) =>
    set((s) =>
      s.activeCall ? { activeCall: { ...s.activeCall, qualityMode: mode } } : s
    ),
  transferCallToDevice: (deviceName) => {
    set((s) =>
      s.activeCall
        ? { activeCall: { ...s.activeCall, transferredDevice: deviceName } }
        : s
    );
    get().showToast(`Call transferred to ${deviceName}`);
  },
  toggleParticipantMute: (participantId) =>
    set((s) =>
      s.activeCall
        ? {
            activeCall: {
              ...s.activeCall,
              participants: (s.activeCall.participants || []).map((p) =>
                p.id === participantId ? { ...p, muted: !p.muted } : p
              ),
            },
          }
        : s
    ),
  toggleParticipantPin: (participantId) =>
    set((s) =>
      s.activeCall
        ? {
            activeCall: {
              ...s.activeCall,
              participants: (s.activeCall.participants || []).map((p) =>
                p.id === participantId ? { ...p, pinned: !p.pinned } : p
              ),
            },
          }
        : s
    ),
  inviteCallParticipant: (contactId) => {
    const contact = get().contacts.find((c) => c.id === contactId);
    if (!contact) return;
    set((s) => {
      if (!s.activeCall) return s;
      const existing = s.activeCall.participants || [];
      if (existing.some((p) => p.id === contactId)) return s;
      return {
        activeCall: {
          ...s.activeCall,
          isGroup: true,
          participants: [
            ...existing,
            {
              id: contact.id,
              name: contact.name,
              avatarColor: contact.avatarColor,
              muted: false,
              cameraOff: s.activeCall.type === 'audio',
            },
          ],
        },
      };
    });
    get().showToast(`Invited ${contact.name} to call`);
  },
  addCallTranscriptNote: (note) =>
    set((s) =>
      s.activeCall
        ? {
            activeCall: {
              ...s.activeCall,
              transcriptNotes: [...s.activeCall.transcriptNotes, note],
            },
          }
        : s
    ),
  clearCallHistory: () => {
    set({ callHistory: [] });
    get().showToast('Call history cleared');
  },

  // ---------- Gemini AI Assistant Panel ----------
  aiMessages: [initialAiWelcome(true)],
  sendAiPrompt: async (prompt, feature = 'chat') => {
    const userMsg: AiChatMessage = {
      id: uid('aim-u'),
      role: 'user',
      text: prompt,
      timestamp: new Date().toISOString(),
      feature,
    };
    set((s) => ({ aiMessages: [...s.aiMessages, userMsg] }));
    const res = await api.aiAssistantChat(prompt);
    const botMsg: AiChatMessage = {
      id: uid('aim-a'),
      role: 'assistant',
      text: res.data,
      timestamp: new Date().toISOString(),
      demoMode: res.demoMode,
      feature,
    };
    set((s) => ({ aiDemoMode: res.demoMode, aiMessages: [...s.aiMessages, botMsg] }));
  },
  clearAiMessages: () =>
    set({
      aiMessages: [initialAiWelcome(get().aiDemoMode)],
    }),
}));

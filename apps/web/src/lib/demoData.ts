// Vela v2 Demo Data & Strongly-Typed Models
// Covers all 12 non-payment feature categories. ZERO wallet / payment / Red Packet / split-bill state.

export type NavTab =
  | 'chats'
  | 'calls'
  | 'social'
  | 'discover'
  | 'business'
  | 'contacts'
  | 'ai'
  | 'me';

export type ChatFolder =
  | 'all'
  | 'unread'
  | 'groups'
  | 'favorites'
  | 'archived'
  | 'muted'
  | 'ai';

export type VisibilityScope = 'everyone' | 'contacts' | 'nobody';
export type MomentPrivacy = 'public' | 'friends' | 'close' | 'only_me';
export type CallQualityMode = 'auto' | 'hd' | 'data_saver';
export type FontSizeScale = 'sm' | 'md' | 'lg' | 'xl';
export type VoiceSpeed = 1 | 1.25 | 1.5 | 2;
export type CustomerLabel = 'New' | 'Lead' | 'VIP' | 'Support' | 'Follow-Up';

export interface LinkedDevice {
  id: string;
  name: string;
  platform: string;
  location: string;
  lastActive: string;
  current?: boolean;
  trusted: boolean;
}

export interface PrivacySettings {
  lastSeen: VisibilityScope;
  onlineStatus: VisibilityScope;
  profilePhoto: VisibilityScope;
  statusUpdates: 'contacts' | 'close_friends' | 'everyone';
  groupInvites: VisibilityScope;
  readReceipts: boolean;
  viewOnceDefault: boolean;
  privacyNotifications: boolean;
  spamDetection: boolean;
  suspiciousLinkWarnings: boolean;
  contactDiscovery: boolean;
  twoFactorEnabled: boolean;
  twoFactorPin?: string;
  appLockEnabled: boolean;
  appLockPin?: string;
  biometricEnabled: boolean;
  backupEncryption: boolean;
  recoveryEmail: string;
  recoveryPhraseSet: boolean;
  blockedIds: string[];
}

export interface SecurityReport {
  id: string;
  targetType: 'user' | 'message' | 'moment' | 'video' | 'account';
  targetId: string;
  targetLabel: string;
  reason: string;
  details?: string;
  status: 'submitted' | 'reviewing' | 'resolved';
  createdAt: string;
}

export interface NotificationSettings {
  muteAll: boolean;
  messageNotifications: boolean;
  groupNotifications: boolean;
  callNotifications: boolean;
  missedCallNotifications: boolean;
  mentionNotifications: boolean;
  replyNotifications: boolean;
  reactionNotifications: boolean;
  statusNotifications: boolean;
  channelNotifications: boolean;
  priorityOnly: boolean;
  previewMode: 'full' | 'name_only' | 'hidden';
  sound: 'aurora' | 'chime' | 'pulse' | 'ripple' | 'silent';
  scheduledSummaryEnabled: boolean;
  scheduledSummaryTime: string;
}

export interface MediaDownloadRules {
  wifi: { photos: boolean; audio: boolean; video: boolean; documents: boolean };
  cellular: { photos: boolean; audio: boolean; video: boolean; documents: boolean };
}

export interface UtilitySettings {
  language: string;
  autoTranslateDefault: boolean;
  autoTranslateTarget: string;
  dataSaver: boolean;
  lowDataCalls: boolean;
  mediaDownload: MediaDownloadRules;
  fontSize: FontSizeScale;
  highContrast: boolean;
  reducedMotion: boolean;
  screenReaderHints: boolean;
  voicePlaybackSpeed: VoiceSpeed;
}

export interface BackupStatus {
  lastBackupAt: string;
  sizeMb: number;
  includeMedia: boolean;
  encrypted: boolean;
  syncStatus: 'synced' | 'syncing' | 'offline';
}

export interface UserProfile {
  id: string;
  name: string;
  handle: string;
  avatar?: string;
  avatarColor: string;
  bio: string;
  mood: string;
  coverColor: string;
  qrCode: string;
  online: boolean;
  privacy: PrivacySettings;
  linkedDevices: LinkedDevice[];
}

export interface Contact {
  id: string;
  name: string;
  handle: string;
  avatar?: string;
  avatarColor: string;
  bio: string;
  mood?: string;
  phone?: string;
  online: boolean;
  lastSeen: string;
  isAI?: boolean;
  isFavorite?: boolean;
  tags?: string[];
  qrCode: string;
  isBlocked?: boolean;
}

export type MessageType =
  | 'text'
  | 'voice'
  | 'video_note'
  | 'image'
  | 'video'
  | 'document'
  | 'location'
  | 'live_location'
  | 'poll'
  | 'contact'
  | 'sticker'
  | 'gif'
  | 'product_inquiry'
  | 'system';

export interface PollOption {
  id: string;
  text: string;
  votes: string[];
}

export interface MessagePoll {
  question: string;
  options: PollOption[];
  multiple?: boolean;
}

export interface StickerItem {
  id: string;
  packId: string;
  label: string;
  emoji: string;
  bg: string;
  animated?: boolean;
  svg?: string;
  category?: string;
  isCustom?: boolean;
}

export interface StickerPack {
  id: string;
  name: string;
  author: string;
  previewEmoji: string;
  installed: boolean;
  description: string;
}

export interface LocationPayload {
  label: string;
  address: string;
  lat: number;
  lng: number;
  expiresAt?: string;
}

export interface DocumentPayload {
  name: string;
  size: string;
  mimeType: string;
}

export interface ProductInquiryPayload {
  productId: string;
  productName: string;
  category: string;
  note?: string;
  svgColor: string;
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderAvatarColor?: string;
  type: MessageType;
  text: string;
  timestamp: string;
  status: 'sending' | 'sent' | 'delivered' | 'read';
  reactions: Record<string, string[]>;
  replyTo?: { id: string; senderName: string; text: string; isPrivate?: boolean };
  forwardedFrom?: string;
  edited?: boolean;
  editedAt?: string;
  deletedForMe?: boolean;
  recalled?: boolean;
  pinned?: boolean;
  starred?: boolean;
  viewOnce?: boolean;
  viewOnceOpened?: boolean;
  scheduledFor?: string;
  suspiciousLink?: boolean;
  translatedText?: string;
  detectedLanguage?: string;
  isTranslating?: boolean;
  disappearingTimer?: number | null;
  voiceMeta?: {
    duration: number;
    transcript?: string;
    summary?: string;
    demoMode?: boolean;
  };
  videoNoteMeta?: {
    duration: number;
    thumbnailGradient?: string;
  };
  mediaUrl?: string;
  mediaGradient?: string;
  document?: DocumentPayload;
  location?: LocationPayload;
  poll?: MessagePoll;
  contactCard?: {
    contactId: string;
    name: string;
    handle: string;
    avatarColor: string;
  };
  sticker?: {
    id: string;
    label: string;
    emoji: string;
    bg: string;
    animated?: boolean;
    svg?: string;
  };
  gif?: {
    id: string;
    title: string;
    bg: string;
    emoji: string;
  };
  productInquiry?: ProductInquiryPayload;
  demoMode?: boolean;
}

export interface Chat {
  id: string;
  type: 'direct' | 'group' | 'ai' | 'community' | 'business';
  name: string;
  avatar?: string;
  avatarColor: string;
  participants: string[];
  admins?: string[];
  pinned: boolean;
  archived: boolean;
  muted: boolean;
  favorite?: boolean;
  labels?: string[];
  customLists?: string[];
  unreadCount: number;
  unreadReminderAt?: string | null;
  disappearingTimer: number | null;
  shareHistoryWithNewMembers?: boolean;
  wallpaper?: string;
  announcement?: string;
  inviteLink?: string;
  lastMessage: string;
  lastMessageTime: string;
  draft: string;
  description?: string;
}

export interface ChatListGroup {
  id: string;
  name: string;
  chatIds: string[];
}

export interface ScheduledMessage {
  id: string;
  chatId: string;
  text: string;
  sendAt: string;
}

export interface StatusReply {
  id: string;
  senderName: string;
  text: string;
  timestamp: string;
}

export interface StatusItem {
  id: string;
  userId: string;
  userName: string;
  userHandle: string;
  avatarColor: string;
  text: string;
  mediaType?: 'text' | 'photo' | 'video';
  bgGradient: string;
  privacy?: MomentPrivacy;
  reactions?: Record<string, number>;
  timestamp: string;
  expiresAt: string;
  viewed: boolean;
  replies: StatusReply[];
}

export interface MomentComment {
  id: string;
  authorName: string;
  text: string;
  timestamp: string;
}

export interface MomentPost {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  avatarColor: string;
  text: string;
  mediaType?: 'text' | 'photo' | 'video';
  imageGradient?: string;
  imageUrl?: string;
  location?: string;
  hashtags?: string[];
  category?: string;
  privacy: MomentPrivacy;
  timestamp: string;
  likes: string[];
  reactions?: Record<string, number>;
  reposts?: number;
  shares?: number;
  comments: MomentComment[];
  aiCaptionUsed?: boolean;
}

export interface ShortVideo {
  id: string;
  creatorId: string;
  creatorName: string;
  creatorHandle: string;
  avatarColor: string;
  title: string;
  caption: string;
  hashtags: string[];
  durationSec: number;
  gradient: string;
  likes: string[];
  comments: MomentComment[];
  shares: number;
  reposts: number;
  views: string;
}

export interface LiveStreamRoom {
  id: string;
  hostId: string;
  hostName: string;
  hostHandle: string;
  avatarColor: string;
  title: string;
  category: string;
  viewers: number;
  gradient: string;
  isLive: boolean;
}

export interface CreatorProfile {
  id: string;
  name: string;
  handle: string;
  avatarColor: string;
  category: string;
  followers: number;
  bio: string;
  verified: boolean;
  following: boolean;
}

export interface CallParticipant {
  id: string;
  name: string;
  avatarColor: string;
  muted: boolean;
  cameraOff: boolean;
  pinned?: boolean;
  isSpeaking?: boolean;
}

export interface CallRecord {
  id: string;
  contactId: string;
  contactName: string;
  avatarColor: string;
  type: 'audio' | 'video';
  direction: 'incoming' | 'outgoing' | 'missed';
  isGroup?: boolean;
  duration: number;
  timestamp: string;
}

export interface ActiveCall {
  contactId: string;
  contactName: string;
  avatarColor: string;
  type: 'audio' | 'video';
  direction: 'incoming' | 'outgoing';
  status: 'incoming' | 'ringing' | 'connected' | 'ended';
  isGroup?: boolean;
  participants?: CallParticipant[];
  startedAt: number | null;
  muted: boolean;
  cameraOff: boolean;
  facingMode?: 'user' | 'environment';
  speakerOn?: boolean;
  screenSharing: boolean;
  minimized: boolean;
  callLink?: string;
  quality: 'excellent' | 'good' | 'fair';
  qualityMode?: CallQualityMode;
  transferredDevice?: string | null;
  transcriptNotes: string[];
}

export interface OfficialAccountPost {
  id: string;
  title: string;
  summary: string;
  timestamp: string;
  reads: number;
}

export interface OfficialAccount {
  id: string;
  name: string;
  handle: string;
  category: string;
  avatarColor: string;
  followers: string;
  verified: boolean;
  bio: string;
  subscribed?: boolean;
  notificationsEnabled?: boolean;
  posts: OfficialAccountPost[];
}

export interface MiniProgram {
  id: string;
  name: string;
  description: string;
  category: string;
  color: string;
  builtinKey: 'quick-notes' | 'weather' | 'unit-converter' | 'pomodoro' | 'checklist';
}

export interface MiniGame {
  id: string;
  name: string;
  description: string;
  color: string;
  builtinKey: 'tic-tac-toe' | 'memory-match' | 'reaction-test';
  players: string;
}

export interface CouponItem {
  id: string;
  brand: string;
  title: string;
  code: string;
  expiresAt: string;
  category: string;
  color: string;
  claimed: boolean;
}

export interface AppointmentItem {
  id: string;
  service: string;
  provider: string;
  date: string;
  time: string;
  notes?: string;
  status: 'confirmed' | 'pending' | 'cancelled';
}

export interface TravelItem {
  id: string;
  type: 'flight' | 'hotel' | 'transit';
  title: string;
  subtitle: string;
  meta: string;
  color: string;
}

export interface PublicServiceItem {
  id: string;
  name: string;
  category: string;
  status: string;
  detail: string;
  color: string;
}

export interface BusinessProfile {
  name: string;
  category: string;
  description: string;
  address: string;
  hours: string;
  website: string;
  verified: boolean;
  greetingEnabled: boolean;
  greetingMessage: string;
  awayEnabled: boolean;
  awayMessage: string;
}

export interface BusinessProduct {
  id: string;
  name: string;
  category: string;
  description: string;
  sku: string;
  inStock: boolean;
  accentColor: string;
  labelTag?: string;
}

export interface QuickReply {
  id: string;
  shortcut: string;
  message: string;
}

export interface CustomerRecord {
  id: string;
  name: string;
  handle: string;
  avatarColor: string;
  label: CustomerLabel;
  lastInquiry: string;
  notes: string;
  updatedAt: string;
}

export interface BroadcastList {
  id: string;
  name: string;
  recipientIds: string[];
  createdAt: string;
  lastSentAt?: string;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  demoMode?: boolean;
  feature?: 'chat' | 'summarize' | 'translate' | 'draft' | 'plan' | 'avatar' | 'sticker' | 'search';
}

const now = Date.now();
const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();
const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();

export const INITIAL_USER: UserProfile = {
  id: 'me',
  name: 'Alex Rivera',
  handle: '@alex',
  avatarColor: '#1E3A8A',
  bio: 'Building calm, fast software. Coffee + coastal hikes.',
  mood: 'Shipping Vela v2',
  coverColor: 'from-[#1E3A8A] via-[#172554] to-[#0D9488]',
  qrCode: 'VELA:USER:ALEX-RIVERA-8842',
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
    recoveryEmail: 'alex.rivera@example.com',
    recoveryPhraseSet: true,
    blockedIds: [],
  },
  linkedDevices: [
    {
      id: 'dev-web',
      name: 'Vela Web (Chrome)',
      platform: 'Windows 11',
      location: 'San Francisco, US',
      lastActive: 'Active now',
      current: true,
      trusted: true,
    },
    {
      id: 'dev-desktop',
      name: 'Vela Desktop (Electron)',
      platform: 'Windows PC',
      location: 'San Francisco, US',
      lastActive: '2h ago',
      trusted: true,
    },
    {
      id: 'dev-mobile',
      name: 'Vela Mobile',
      platform: 'iOS / Android',
      location: 'Oakland, US',
      lastActive: 'Yesterday',
      trusted: true,
    },
    {
      id: 'dev-tablet',
      name: 'Vela Tablet',
      platform: 'iPadOS',
      location: 'San Jose, US',
      lastActive: '3d ago',
      trusted: false,
    },
  ],
};

export const INITIAL_NOTIFICATIONS: NotificationSettings = {
  muteAll: false,
  messageNotifications: true,
  groupNotifications: true,
  callNotifications: true,
  missedCallNotifications: true,
  mentionNotifications: true,
  replyNotifications: true,
  reactionNotifications: true,
  statusNotifications: false,
  channelNotifications: true,
  priorityOnly: false,
  previewMode: 'full',
  sound: 'aurora',
  scheduledSummaryEnabled: true,
  scheduledSummaryTime: '20:00',
};

export const INITIAL_UTILITIES: UtilitySettings = {
  language: 'English (US)',
  autoTranslateDefault: false,
  autoTranslateTarget: 'English',
  dataSaver: false,
  lowDataCalls: false,
  mediaDownload: {
    wifi: { photos: true, audio: true, video: true, documents: true },
    cellular: { photos: true, audio: true, video: false, documents: false },
  },
  fontSize: 'md',
  highContrast: false,
  reducedMotion: false,
  screenReaderHints: true,
  voicePlaybackSpeed: 1,
};

export const INITIAL_BACKUP_STATUS: BackupStatus = {
  lastBackupAt: hoursAgo(5),
  sizeMb: 148.6,
  includeMedia: true,
  encrypted: true,
  syncStatus: 'synced',
};

export const INITIAL_REPORTS: SecurityReport[] = [
  {
    id: 'rep-1',
    targetType: 'message',
    targetId: 'm-spam-demo',
    targetLabel: 'Suspicious URL preview',
    reason: 'Phishing / suspicious link',
    details: 'Flagged automatically by local link shield.',
    status: 'resolved',
    createdAt: hoursAgo(30),
  },
];

export const INITIAL_CONTACTS: Contact[] = [
  {
    id: 'vela-ai',
    name: 'Vela AI',
    handle: '@vela.ai',
    avatarColor: '#14B8A6',
    bio: 'Your private Gemini assistant for replies, translation, digests, voice transcripts, and stickers.',
    mood: 'Ready to help',
    online: true,
    lastSeen: 'Always online',
    isAI: true,
    isFavorite: true,
    tags: ['AI', 'Assistant'],
    qrCode: 'VELA:AI:GEMINI-ASSISTANT',
  },
  {
    id: 'maya',
    name: 'Maya Lin',
    handle: '@maya.lin',
    avatarColor: '#0EA5E9',
    bio: 'Product Designer • SF / Tokyo',
    mood: 'Designing mobile flows',
    phone: '+1 (415) 555-0142',
    online: true,
    lastSeen: 'Online',
    isFavorite: true,
    tags: ['Team', 'Design'],
    qrCode: 'VELA:USER:MAYA-LIN-2041',
  },
  {
    id: 'liam',
    name: 'Liam O’Connor',
    handle: '@liam.oc',
    avatarColor: '#6366F1',
    bio: 'Distributed systems & espresso.',
    mood: 'Deep work',
    phone: '+1 (415) 555-0188',
    online: true,
    lastSeen: 'Online',
    tags: ['Team', 'Backend'],
    qrCode: 'VELA:USER:LIAM-OC-7731',
  },
  {
    id: 'sofia',
    name: 'Sofia Navarro',
    handle: '@sofia.n',
    avatarColor: '#EC4899',
    bio: 'Travel photographer & foodie.',
    mood: 'In Kyoto',
    phone: '+1 (415) 555-0194',
    online: false,
    lastSeen: '18m ago',
    isFavorite: true,
    tags: ['Friends', 'Travel'],
    qrCode: 'VELA:USER:SOFIA-N-5120',
  },
  {
    id: 'kenji',
    name: 'Kenji Sato',
    handle: '@kenji.s',
    avatarColor: '#F59E0B',
    bio: 'Frontend craft & synthwave.',
    mood: 'Testing WebRTC',
    phone: '+81 90-5550-0123',
    online: true,
    lastSeen: 'Online',
    tags: ['Team', 'Frontend'],
    qrCode: 'VELA:USER:KENJI-S-9082',
  },
  {
    id: 'amara',
    name: 'Amara Okafor',
    handle: '@amara.ok',
    avatarColor: '#10B981',
    bio: 'Engineering Manager • Trail runner',
    mood: 'Planning Q3',
    phone: '+1 (650) 555-0167',
    online: false,
    lastSeen: '2h ago',
    tags: ['Team', 'Leads'],
    qrCode: 'VELA:USER:AMARA-OK-3349',
  },
  {
    id: 'elena',
    name: 'Elena Costa',
    handle: '@elena.c',
    avatarColor: '#8B5CF6',
    bio: 'Music producer & vinyl collector.',
    mood: 'Studio session',
    phone: '+351 91-555-0175',
    online: false,
    lastSeen: 'Yesterday',
    tags: ['Friends', 'Creative'],
    qrCode: 'VELA:USER:ELENA-C-6612',
  },
];

export const INITIAL_CHATS: Chat[] = [
  {
    id: 'chat-ai',
    type: 'ai',
    name: 'Vela AI',
    avatarColor: '#14B8A6',
    participants: ['me', 'vela-ai'],
    pinned: true,
    archived: false,
    muted: false,
    favorite: true,
    labels: ['AI'],
    customLists: ['Focus'],
    unreadCount: 0,
    disappearingTimer: null,
    lastMessage: 'Ask me to summarize chats, rewrite drafts, or translate.',
    lastMessageTime: minsAgo(2),
    draft: '',
    description: 'Powered by Gemini (demo fallback ready)',
  },
  {
    id: 'chat-launch-team',
    type: 'group',
    name: 'Vela Launch Crew',
    avatarColor: '#1E3A8A',
    participants: ['me', 'maya', 'liam', 'kenji', 'amara'],
    admins: ['me', 'amara'],
    pinned: true,
    archived: false,
    muted: false,
    favorite: true,
    labels: ['Work', 'Launch'],
    customLists: ['Focus', 'Work'],
    unreadCount: 3,
    unreadReminderAt: new Date(now + 2 * 3600_000).toISOString(),
    disappearingTimer: 86400,
    shareHistoryWithNewMembers: true,
    announcement: 'Design review today at 4:00 PM PT. Bring mobile feedback!',
    inviteLink: 'https://vela.app/join/launch-crew-92a',
    lastMessage: 'Maya: Who is free for the design review at 4?',
    lastMessageTime: minsAgo(6),
    draft: '',
    description: 'Core team shipping the Vela super-app.',
  },
  {
    id: 'chat-maya',
    type: 'direct',
    name: 'Maya Lin',
    avatarColor: '#0EA5E9',
    participants: ['me', 'maya'],
    pinned: false,
    archived: false,
    muted: false,
    favorite: true,
    labels: ['Work', 'Design'],
    customLists: ['Work'],
    unreadCount: 1,
    disappearingTimer: null,
    lastMessage: 'Just dropped the Midnight Blue tokens — thoughts?',
    lastMessageTime: minsAgo(14),
    draft: '',
  },
  {
    id: 'chat-sofia',
    type: 'direct',
    name: 'Sofia Navarro',
    avatarColor: '#EC4899',
    participants: ['me', 'sofia'],
    pinned: false,
    archived: false,
    muted: false,
    labels: ['Friends', 'Travel'],
    customLists: ['Personal'],
    unreadCount: 0,
    disappearingTimer: null,
    lastMessage: '¡Hola! Te envío las fotos de Kyoto esta noche.',
    lastMessageTime: minsAgo(48),
    draft: '',
  },
  {
    id: 'chat-community',
    type: 'community',
    name: 'Builders & Makers',
    avatarColor: '#0D9488',
    participants: ['me', 'maya', 'liam', 'sofia', 'kenji', 'elena'],
    admins: ['me', 'kenji'],
    pinned: false,
    archived: false,
    muted: true,
    labels: ['Community'],
    customLists: ['Reading'],
    unreadCount: 2,
    disappearingTimer: null,
    inviteLink: 'https://vela.app/join/builders-makers-44c',
    lastMessage: 'Kenji: Sharing a WebRTC latency note!',
    lastMessageTime: hoursAgo(2),
    draft: '',
    description: 'Community hub for Vela makers, mini-apps & tips.',
  },
  {
    id: 'chat-liam',
    type: 'direct',
    name: 'Liam O’Connor',
    avatarColor: '#6366F1',
    participants: ['me', 'liam'],
    pinned: false,
    archived: true,
    muted: false,
    labels: ['Work'],
    customLists: ['Work'],
    unreadCount: 0,
    disappearingTimer: null,
    lastMessage: 'SQLite local-first mode is super snappy.',
    lastMessageTime: hoursAgo(6),
    draft: '',
  },
];

export const INITIAL_CHAT_LIST_GROUPS: ChatListGroup[] = [
  { id: 'list-focus', name: 'Focus', chatIds: ['chat-ai', 'chat-launch-team'] },
  { id: 'list-work', name: 'Work', chatIds: ['chat-launch-team', 'chat-maya', 'chat-liam'] },
  { id: 'list-personal', name: 'Personal', chatIds: ['chat-sofia'] },
];

export const INITIAL_MESSAGES: Record<string, Message[]> = {
  'chat-ai': [
    {
      id: 'm-ai-1',
      chatId: 'chat-ai',
      senderId: 'vela-ai',
      senderName: 'Vela AI',
      senderAvatarColor: '#14B8A6',
      type: 'text',
      text: 'Welcome to Vela AI! I can help with Smart Replies, tone rewrites, inline translations, unread group digests, voice transcripts, and custom stickers. Try asking anything below.',
      timestamp: minsAgo(15),
      status: 'read',
      reactions: { '✨': ['me'] },
      demoMode: true,
    },
  ],
  'chat-launch-team': [
    {
      id: 'm-lt-1',
      chatId: 'chat-launch-team',
      senderId: 'liam',
      senderName: 'Liam O’Connor',
      senderAvatarColor: '#6366F1',
      type: 'text',
      text: 'Backend API + Socket.IO signaling server are **green**. Local SQLite works with zero external infra.',
      timestamp: minsAgo(35),
      status: 'read',
      pinned: true,
      reactions: { '🚀': ['me', 'maya'] },
    },
    {
      id: 'm-lt-2',
      chatId: 'chat-launch-team',
      senderId: 'kenji',
      senderName: 'Kenji Sato',
      senderAvatarColor: '#F59E0B',
      type: 'voice',
      text: 'Voice note (0:18)',
      timestamp: minsAgo(24),
      status: 'read',
      reactions: {},
      voiceMeta: {
        duration: 18,
        transcript: 'Quick update: the responsive mobile bottom bar feels great on 390px screens, and the PiP call overlay doesn’t clip the header.',
        summary: 'Mobile nav and PiP call layout verified on 390px viewport.',
        demoMode: true,
      },
    },
    {
      id: 'm-lt-3',
      chatId: 'chat-launch-team',
      senderId: 'amara',
      senderName: 'Amara Okafor',
      senderAvatarColor: '#10B981',
      type: 'poll',
      text: 'When should we run the launch demo?',
      timestamp: minsAgo(18),
      status: 'read',
      reactions: {},
      poll: {
        question: 'When should we run the launch demo?',
        options: [
          { id: 'opt-1', text: 'Today 4:00 PM', votes: ['maya', 'kenji'] },
          { id: 'opt-2', text: 'Tomorrow 10:30 AM', votes: ['liam'] },
          { id: 'opt-3', text: 'Friday 2:00 PM', votes: [] },
        ],
      },
    },
    {
      id: 'm-lt-4',
      chatId: 'chat-launch-team',
      senderId: 'maya',
      senderName: 'Maya Lin',
      senderAvatarColor: '#0EA5E9',
      type: 'location',
      text: 'Meetup studio pin',
      timestamp: minsAgo(12),
      status: 'read',
      reactions: { '📍': ['liam'] },
      location: {
        label: 'Vela Design Loft',
        address: '450 Howard St, San Francisco, CA',
        lat: 37.7886,
        lng: -122.3965,
      },
    },
    {
      id: 'm-lt-5',
      chatId: 'chat-launch-team',
      senderId: 'maya',
      senderName: 'Maya Lin',
      senderAvatarColor: '#0EA5E9',
      type: 'text',
      text: 'Who is free for the design review at 4? I’ll walk through the Moments, Short Videos & Business Suite polish.',
      timestamp: minsAgo(6),
      status: 'delivered',
      reactions: {},
    },
  ],
  'chat-maya': [
    {
      id: 'm-my-1',
      chatId: 'chat-maya',
      senderId: 'me',
      senderName: 'Alex Rivera',
      senderAvatarColor: '#1E3A8A',
      type: 'text',
      text: 'Hey Maya, how is the new Midnight Blue + Mint Teal palette feeling in light mode?',
      timestamp: minsAgo(25),
      status: 'read',
      reactions: { '👍': ['maya'] },
    },
    {
      id: 'm-my-2',
      chatId: 'chat-maya',
      senderId: 'maya',
      senderName: 'Maya Lin',
      senderAvatarColor: '#0EA5E9',
      type: 'text',
      text: 'Just dropped the Midnight Blue tokens — thoughts? The contrast ratio on the chat bubbles looks super crisp.',
      timestamp: minsAgo(14),
      status: 'delivered',
      reactions: {},
    },
    {
      id: 'm-my-3',
      chatId: 'chat-maya',
      senderId: 'maya',
      senderName: 'Maya Lin',
      senderAvatarColor: '#0EA5E9',
      type: 'document',
      text: 'Vela-Tokens-v2.json',
      timestamp: minsAgo(10),
      status: 'delivered',
      reactions: {},
      document: {
        name: 'Vela-Tokens-v2.json',
        size: '42 KB',
        mimeType: 'application/json',
      },
    },
  ],
  'chat-sofia': [
    {
      id: 'm-sf-1',
      chatId: 'chat-sofia',
      senderId: 'sofia',
      senderName: 'Sofia Navarro',
      senderAvatarColor: '#EC4899',
      type: 'text',
      text: '¡Hola! Te envío las fotos de Kyoto esta noche. ¿Vamos por ramen la próxima semana?',
      timestamp: minsAgo(48),
      status: 'read',
      detectedLanguage: 'Spanish',
      reactions: { '❤️': ['me'] },
    },
    {
      id: 'm-sf-2',
      chatId: 'chat-sofia',
      senderId: 'me',
      senderName: 'Alex Rivera',
      senderAvatarColor: '#1E3A8A',
      type: 'contact',
      text: 'Shared contact: Kenji Sato',
      timestamp: minsAgo(42),
      status: 'read',
      reactions: {},
      contactCard: {
        contactId: 'kenji',
        name: 'Kenji Sato',
        handle: '@kenji.s',
        avatarColor: '#F59E0B',
      },
    },
  ],
  'chat-community': [
    {
      id: 'm-cm-1',
      chatId: 'chat-community',
      senderId: 'kenji',
      senderName: 'Kenji Sato',
      senderAvatarColor: '#F59E0B',
      type: 'text',
      text: 'Sharing a WebRTC latency note! Adding a fallback simulation when peers are offline makes testing 10x easier.',
      timestamp: hoursAgo(2),
      status: 'read',
      reactions: { '🔥': ['maya', 'liam'] },
    },
    {
      id: 'm-cm-2',
      chatId: 'chat-community',
      senderId: 'elena',
      senderName: 'Elena Costa',
      senderAvatarColor: '#8B5CF6',
      type: 'text',
      text: 'Anyone building a mini-app for studio session checklists and sound checks?',
      timestamp: hoursAgo(1.5),
      status: 'read',
      reactions: {},
    },
  ],
  'chat-liam': [
    {
      id: 'm-lm-1',
      chatId: 'chat-liam',
      senderId: 'liam',
      senderName: 'Liam O’Connor',
      senderAvatarColor: '#6366F1',
      type: 'text',
      text: 'SQLite local-first mode is super snappy. Ready to switch to Postgres whenever needed via env.',
      timestamp: hoursAgo(6),
      status: 'read',
      reactions: { '👏': ['me'] },
    },
  ],
};

export const INITIAL_STATUSES: StatusItem[] = [
  {
    id: 'st-maya',
    userId: 'maya',
    userName: 'Maya Lin',
    userHandle: '@maya.lin',
    avatarColor: '#0EA5E9',
    text: 'Refining the Vela Midnight Blue & Mint Teal tokens ✨',
    mediaType: 'text',
    bgGradient: 'from-[#1E3A8A] via-[#0369A1] to-[#14B8A6]',
    privacy: 'public',
    reactions: { '🔥': 3, '💙': 5 },
    timestamp: minsAgo(32),
    expiresAt: new Date(now + 20 * 3600_000).toISOString(),
    viewed: false,
    replies: [],
  },
  {
    id: 'st-sofia',
    userId: 'sofia',
    userName: 'Sofia Navarro',
    userHandle: '@sofia.n',
    avatarColor: '#EC4899',
    text: 'Golden hour at Fushimi Inari, Kyoto 🌅',
    mediaType: 'photo',
    bgGradient: 'from-[#BE185D] via-[#7C2D12] to-[#F59E0B]',
    privacy: 'friends',
    reactions: { '✨': 8 },
    timestamp: hoursAgo(2),
    expiresAt: new Date(now + 22 * 3600_000).toISOString(),
    viewed: false,
    replies: [{ id: 'sr-1', senderName: 'Alex Rivera', text: 'Unreal colors!', timestamp: hoursAgo(1) }],
  },
  {
    id: 'st-kenji',
    userId: 'kenji',
    userName: 'Kenji Sato',
    userHandle: '@kenji.s',
    avatarColor: '#F59E0B',
    text: 'Late night synth jam + WebRTC signaling tests 🎧',
    mediaType: 'video',
    bgGradient: 'from-[#0F172A] via-[#1E3A8A] to-[#6366F1]',
    privacy: 'public',
    reactions: { '👏': 4 },
    timestamp: hoursAgo(4),
    expiresAt: new Date(now + 19 * 3600_000).toISOString(),
    viewed: true,
    replies: [],
  },
  {
    id: 'st-amara',
    userId: 'amara',
    userName: 'Amara Okafor',
    userHandle: '@amara.ok',
    avatarColor: '#10B981',
    text: '10K morning run complete before standup 🏃‍♀️',
    mediaType: 'photo',
    bgGradient: 'from-[#064E3B] via-[#0D9488] to-[#1E3A8A]',
    privacy: 'close',
    reactions: { '🚀': 6 },
    timestamp: hoursAgo(5),
    expiresAt: new Date(now + 18 * 3600_000).toISOString(),
    viewed: false,
    replies: [],
  },
];

export const INITIAL_MOMENTS: MomentPost[] = [
  {
    id: 'mom-1',
    authorId: 'sofia',
    authorName: 'Sofia Navarro',
    authorHandle: '@sofia.n',
    avatarColor: '#EC4899',
    text: 'Caught the quietest sunrise over Kyoto before the city woke up. Tea, mist, and zero notifications.',
    mediaType: 'photo',
    imageGradient: 'from-[#1E3A8A] via-[#7C3AED] to-[#F59E0B]',
    location: 'Kyoto, Japan',
    hashtags: ['#Kyoto', '#Travel', '#Sunrise'],
    category: 'Travel',
    privacy: 'public',
    timestamp: hoursAgo(2),
    likes: ['maya', 'me'],
    reactions: { '❤️': 14, '✨': 6 },
    reposts: 3,
    shares: 5,
    comments: [
      { id: 'mc-1', authorName: 'Maya Lin', text: 'Save me a postcard!', timestamp: hoursAgo(1.5) },
      { id: 'mc-2', authorName: 'Alex Rivera', text: 'That color palette looks straight out of a film.', timestamp: hoursAgo(1) },
    ],
  },
  {
    id: 'mom-2',
    authorId: 'maya',
    authorName: 'Maya Lin',
    authorHandle: '@maya.lin',
    avatarColor: '#0EA5E9',
    text: 'Shipped our unified Midnight Blue + Mint Teal design system. Calm interfaces make better conversations.',
    mediaType: 'photo',
    imageGradient: 'from-[#0F172A] via-[#1E3A8A] to-[#14B8A6]',
    location: 'San Francisco, CA',
    hashtags: ['#Design', '#Vela', '#UI'],
    category: 'Design',
    privacy: 'friends',
    timestamp: hoursAgo(5),
    likes: ['liam', 'kenji', 'amara', 'me'],
    reactions: { '🚀': 19, '💙': 11 },
    reposts: 4,
    shares: 8,
    comments: [
      { id: 'mc-3', authorName: 'Kenji Sato', text: 'Dark mode looks incredible!', timestamp: hoursAgo(4) },
    ],
    aiCaptionUsed: true,
  },
  {
    id: 'mom-3',
    authorId: 'liam',
    authorName: 'Liam O’Connor',
    authorHandle: '@liam.oc',
    avatarColor: '#6366F1',
    text: 'Saturday pour-over dial-in: Ethiopian natural, 1:16 ratio, 2:45 drawdown. Pure clarity.',
    mediaType: 'text',
    imageGradient: 'from-[#312E81] via-[#1E293B] to-[#0D9488]',
    location: 'Oakland, CA',
    hashtags: ['#Coffee', '#Weekend'],
    category: 'Lifestyle',
    privacy: 'public',
    timestamp: hoursAgo(9),
    likes: ['elena'],
    reactions: { '☕': 9 },
    reposts: 1,
    shares: 2,
    comments: [],
  },
];

export const INITIAL_SHORT_VIDEOS: ShortVideo[] = [
  {
    id: 'sv-1',
    creatorId: 'sofia',
    creatorName: 'Sofia Navarro',
    creatorHandle: '@sofia.n',
    avatarColor: '#EC4899',
    title: '60 Seconds in Kyoto Dawn',
    caption: 'Torii gates before the crowds arrive — peaceful morning walk.',
    hashtags: ['#Kyoto', '#Reels', '#Travel'],
    durationSec: 58,
    gradient: 'from-[#0F172A] via-[#9D174D] to-[#F59E0B]',
    likes: ['me', 'maya'],
    comments: [{ id: 'svc-1', authorName: 'Kenji Sato', text: 'So serene!', timestamp: hoursAgo(1) }],
    shares: 42,
    reposts: 19,
    views: '14.2K',
  },
  {
    id: 'sv-2',
    creatorId: 'kenji',
    creatorName: 'Kenji Sato',
    creatorHandle: '@kenji.s',
    avatarColor: '#F59E0B',
    title: 'Synthwave Live Loop',
    caption: 'Patching warm analog pads while testing adaptive video calls.',
    hashtags: ['#Music', '#Synth', '#Maker'],
    durationSec: 44,
    gradient: 'from-[#0F172A] via-[#1E3A8A] to-[#14B8A6]',
    likes: ['liam'],
    comments: [],
    shares: 27,
    reposts: 9,
    views: '8.7K',
  },
  {
    id: 'sv-3',
    creatorId: 'amara',
    creatorName: 'Amara Okafor',
    creatorHandle: '@amara.ok',
    avatarColor: '#10B981',
    title: 'Coastal Trail Run Timelapse',
    caption: 'Golden bridge fog clearing right at mile 4.',
    hashtags: ['#Running', '#Outdoors', '#SF'],
    durationSec: 36,
    gradient: 'from-[#064E3B] via-[#0D9488] to-[#0EA5E9]',
    likes: ['me', 'elena'],
    comments: [],
    shares: 18,
    reposts: 5,
    views: '5.9K',
  },
];

export const INITIAL_LIVE_ROOMS: LiveStreamRoom[] = [
  {
    id: 'live-1',
    hostId: 'maya',
    hostName: 'Maya Lin',
    hostHandle: '@maya.lin',
    avatarColor: '#0EA5E9',
    title: 'Live Design Critique: Calm Super-Apps',
    category: 'Design',
    viewers: 342,
    gradient: 'from-[#1E3A8A] via-[#0369A1] to-[#14B8A6]',
    isLive: true,
  },
  {
    id: 'live-2',
    hostId: 'elena',
    hostName: 'Elena Costa',
    hostHandle: '@elena.c',
    avatarColor: '#8B5CF6',
    title: 'Late Night Vinyl & Lo-Fi Session',
    category: 'Music',
    viewers: 518,
    gradient: 'from-[#312E81] via-[#6D28D9] to-[#EC4899]',
    isLive: true,
  },
  {
    id: 'live-3',
    hostId: 'liam',
    hostName: 'Liam O’Connor',
    hostHandle: '@liam.oc',
    avatarColor: '#6366F1',
    title: 'Local-First Architecture Q&A',
    category: 'Tech',
    viewers: 189,
    gradient: 'from-[#0F172A] via-[#1E3A8A] to-[#0D9488]',
    isLive: true,
  },
];

export const INITIAL_CREATORS: CreatorProfile[] = [
  {
    id: 'cr-sofia',
    name: 'Sofia Navarro',
    handle: '@sofia.n',
    avatarColor: '#EC4899',
    category: 'Travel',
    followers: 18400,
    bio: 'Slow travel photography, coffee maps, and 60s reels.',
    verified: true,
    following: true,
  },
  {
    id: 'cr-kenji',
    name: 'Kenji Sato',
    handle: '@kenji.s',
    avatarColor: '#F59E0B',
    category: 'Music & Dev',
    followers: 9240,
    bio: 'Frontend craft, shaders, and live modular synth jams.',
    verified: false,
    following: false,
  },
  {
    id: 'cr-maya',
    name: 'Maya Lin',
    handle: '@maya.lin',
    avatarColor: '#0EA5E9',
    category: 'Design',
    followers: 24100,
    bio: 'Calm interfaces, accessibility, and mobile interaction design.',
    verified: true,
    following: true,
  },
];

export const INITIAL_CALL_HISTORY: CallRecord[] = [
  {
    id: 'call-1',
    contactId: 'maya',
    contactName: 'Maya Lin',
    avatarColor: '#0EA5E9',
    type: 'video',
    direction: 'incoming',
    duration: 428,
    timestamp: hoursAgo(3),
  },
  {
    id: 'call-2',
    contactId: 'liam',
    contactName: 'Liam O’Connor',
    avatarColor: '#6366F1',
    type: 'audio',
    direction: 'outgoing',
    duration: 195,
    timestamp: hoursAgo(11),
  },
  {
    id: 'call-3',
    contactId: 'sofia',
    contactName: 'Sofia Navarro',
    avatarColor: '#EC4899',
    type: 'video',
    direction: 'missed',
    duration: 0,
    timestamp: hoursAgo(26),
  },
  {
    id: 'call-4',
    contactId: 'chat-launch-team',
    contactName: 'Vela Launch Crew',
    avatarColor: '#1E3A8A',
    type: 'video',
    direction: 'outgoing',
    isGroup: true,
    duration: 1120,
    timestamp: hoursAgo(42),
  },
];

export const INITIAL_OFFICIAL_ACCOUNTS: OfficialAccount[] = [
  {
    id: 'oa-vela',
    name: 'Vela Official',
    handle: '@vela.official',
    category: 'Product',
    avatarColor: '#1E3A8A',
    followers: '128K',
    verified: true,
    subscribed: true,
    notificationsEnabled: true,
    bio: 'Release notes, privacy updates, and Gemini AI tips straight from the Vela team.',
    posts: [
      {
        id: 'oap-1',
        title: 'Introducing Catch Me Up & Voice Summaries',
        summary: 'Never scroll through 120 unread group messages again. Tap the sparkle icon in any group chat.',
        timestamp: hoursAgo(6),
        reads: 18420,
      },
      {
        id: 'oap-2',
        title: 'Local-First SQLite Storage Explained',
        summary: 'Your chats stay snappy offline and sync seamlessly whenever the server is reachable.',
        timestamp: hoursAgo(48),
        reads: 9310,
      },
    ],
  },
  {
    id: 'oa-design',
    name: 'Calm UI Weekly',
    handle: '@calmui',
    category: 'Design',
    avatarColor: '#14B8A6',
    followers: '54K',
    verified: true,
    subscribed: true,
    notificationsEnabled: false,
    bio: 'Curated typography, accessibility, and motion studies for modern apps.',
    posts: [
      {
        id: 'oap-3',
        title: 'Why Midnight Blue + Mint Teal Reduces Eye Fatigue',
        summary: 'Pairing deep slate surfaces with crisp teal accents keeps long chats effortless to scan.',
        timestamp: hoursAgo(14),
        reads: 6210,
      },
    ],
  },
  {
    id: 'oa-travel',
    name: 'Nomad Dispatch',
    handle: '@nomad.dispatch',
    category: 'Lifestyle',
    avatarColor: '#EC4899',
    followers: '89K',
    verified: false,
    subscribed: false,
    notificationsEnabled: false,
    bio: 'Hidden coffee shops, train routes, and weekend guides around the globe.',
    posts: [
      {
        id: 'oap-4',
        title: '48 Hours in Kyoto: Early Morning Walking Map',
        summary: 'Beat the crowds with these peaceful canal paths, bakeries, and shrine viewpoints.',
        timestamp: hoursAgo(22),
        reads: 11240,
      },
    ],
  },
];

export const INITIAL_MINI_PROGRAMS: MiniProgram[] = [
  {
    id: 'mp-notes',
    name: 'Quick Notes',
    description: 'Jot down checklists and ideas without leaving Vela.',
    category: 'Productivity',
    color: '#1E3A8A',
    builtinKey: 'quick-notes',
  },
  {
    id: 'mp-weather',
    name: 'Weather Pulse',
    description: 'Instant local forecast card for travel and meetups.',
    category: 'Utilities',
    color: '#0EA5E9',
    builtinKey: 'weather',
  },
  {
    id: 'mp-convert',
    name: 'Unit Converter',
    description: 'Fast km/mi, °C/°F, and kg/lb quick math.',
    category: 'Utilities',
    color: '#6366F1',
    builtinKey: 'unit-converter',
  },
  {
    id: 'mp-pomodoro',
    name: 'Focus Timer',
    description: 'Clean 25/5 Pomodoro timer for deep work sprints.',
    category: 'Productivity',
    color: '#14B8A6',
    builtinKey: 'pomodoro',
  },
  {
    id: 'mp-checklist',
    name: 'Trip Checklist',
    description: 'Pack smarter with shareable checklists.',
    category: 'Lifestyle',
    color: '#10B981',
    builtinKey: 'checklist',
  },
];

export const INITIAL_MINI_GAMES: MiniGame[] = [
  {
    id: 'mg-ttt',
    name: 'Tic-Tac-Toe AI',
    description: 'Classic 3×3 match against a smart local bot.',
    color: '#1E3A8A',
    builtinKey: 'tic-tac-toe',
    players: '1P vs AI',
  },
  {
    id: 'mg-mem',
    name: 'Memory Match',
    description: 'Flip pairs and test your visual recall speed.',
    color: '#14B8A6',
    builtinKey: 'memory-match',
    players: 'Solo',
  },
  {
    id: 'mg-react',
    name: 'Reaction Reflex',
    description: 'Tap the instant the beacon turns Mint Teal.',
    color: '#0EA5E9',
    builtinKey: 'reaction-test',
    players: 'Solo',
  },
];

export const INITIAL_COUPONS: CouponItem[] = [
  {
    id: 'cp-1',
    brand: 'Roast & Rail Coffee',
    title: 'Complimentary Pour-Over Upgrade',
    code: 'VELA-BREW',
    expiresAt: '2027-02-28',
    category: 'Food & Drink',
    color: '#F59E0B',
    claimed: false,
  },
  {
    id: 'cp-2',
    brand: 'Harbor Studio',
    title: '2-Hour Meeting Room Pass',
    code: 'CALM-LOFT',
    expiresAt: '2027-03-15',
    category: 'Workspace',
    color: '#1E3A8A',
    claimed: true,
  },
  {
    id: 'cp-3',
    brand: 'Bay Bike Share',
    title: 'First 30 Mins Free Ride',
    code: 'MINT-RIDE',
    expiresAt: '2027-01-31',
    category: 'Transit',
    color: '#14B8A6',
    claimed: false,
  },
];

export const INITIAL_APPOINTMENTS: AppointmentItem[] = [
  {
    id: 'apt-1',
    service: 'Design Portfolio Review',
    provider: 'Maya Studio',
    date: '2027-01-05',
    time: '14:00',
    notes: 'Bring mobile prototype link.',
    status: 'confirmed',
  },
  {
    id: 'apt-2',
    service: 'Wellness Checkup',
    provider: 'Civic Health Clinic',
    date: '2027-01-12',
    time: '09:30',
    status: 'pending',
  },
];

export const INITIAL_TRAVEL: TravelItem[] = [
  {
    id: 'tr-1',
    type: 'flight',
    title: 'SFO → KIX (Kyoto)',
    subtitle: 'Flight NH 7 • Terminal I',
    meta: 'On Time • Gate G9',
    color: '#0EA5E9',
  },
  {
    id: 'tr-2',
    type: 'hotel',
    title: 'Kamo River Machiya',
    subtitle: 'Check-in 3:00 PM • 3 Nights',
    meta: 'Confirmed',
    color: '#14B8A6',
  },
  {
    id: 'tr-3',
    type: 'transit',
    title: 'Haruka Express Pass',
    subtitle: 'Kansai Airport → Kyoto Station',
    meta: 'Active Pass',
    color: '#6366F1',
  },
];

export const INITIAL_PUBLIC_SERVICES: PublicServiceItem[] = [
  {
    id: 'ps-1',
    name: 'Weather Advisory',
    category: 'Alerts',
    status: 'Clear',
    detail: '19°C • Coastal breeze, UV moderate.',
    color: '#0EA5E9',
  },
  {
    id: 'ps-2',
    name: 'City Transit Status',
    category: 'Transit',
    status: 'Normal',
    detail: 'All rail & ferry lines running on schedule.',
    color: '#10B981',
  },
  {
    id: 'ps-3',
    name: 'Civic Directory',
    category: 'Community',
    status: 'Open',
    detail: 'Libraries, recycling centers, and non-emergency lines.',
    color: '#1E3A8A',
  },
];

export const INITIAL_BUSINESS_PROFILE: BusinessProfile = {
  name: 'Vela Studio Goods',
  category: 'Design & Productivity',
  description: 'Thoughtful desk tools, digital templates, and workspace consultations.',
  address: '450 Howard St, Suite 300, San Francisco',
  hours: 'Mon–Fri 9:00 AM – 6:00 PM PT',
  website: 'https://vela.app/studio',
  verified: true,
  greetingEnabled: true,
  greetingMessage: 'Welcome to Vela Studio! Ask us about our catalog or book a quick consultation.',
  awayEnabled: true,
  awayMessage: 'We are currently offline. Leave a note and we’ll reply first thing tomorrow morning!',
};

export const INITIAL_BUSINESS_PRODUCTS: BusinessProduct[] = [
  {
    id: 'prod-1',
    name: 'Midnight Desk Mat',
    category: 'Workspace',
    description: 'Stitched matte wool-felt mat in Vela Midnight Blue.',
    sku: 'VS-MAT-01',
    inStock: true,
    accentColor: '#1E3A8A',
    labelTag: 'Bestseller',
  },
  {
    id: 'prod-2',
    name: 'Calm UI Token Kit',
    category: 'Digital',
    description: 'Accessible dark/light design tokens for web & mobile apps.',
    sku: 'VS-UI-02',
    inStock: true,
    accentColor: '#14B8A6',
    labelTag: 'New',
  },
  {
    id: 'prod-3',
    name: '1:1 Architecture Session',
    category: 'Advisory',
    description: '45-minute local-first app review with our core engineers.',
    sku: 'VS-ADV-03',
    inStock: true,
    accentColor: '#6366F1',
  },
];

export const INITIAL_QUICK_REPLIES: QuickReply[] = [
  { id: 'qr-1', shortcut: '/hours', message: 'We’re open Mon–Fri, 9:00 AM – 6:00 PM PT.' },
  { id: 'qr-2', shortcut: '/location', message: 'Find us at 450 Howard St, Suite 300, San Francisco.' },
  { id: 'qr-3', shortcut: '/catalog', message: 'Tap our Catalog tab to browse products and send an inquiry!' },
];

export const INITIAL_CUSTOMERS: CustomerRecord[] = [
  {
    id: 'cust-1',
    name: 'Maya Lin',
    handle: '@maya.lin',
    avatarColor: '#0EA5E9',
    label: 'VIP',
    lastInquiry: 'Calm UI Token Kit',
    notes: 'Interested in team license.',
    updatedAt: hoursAgo(2),
  },
  {
    id: 'cust-2',
    name: 'Kenji Sato',
    handle: '@kenji.s',
    avatarColor: '#F59E0B',
    label: 'Lead',
    lastInquiry: '1:1 Architecture Session',
    notes: 'Follow up Friday morning.',
    updatedAt: hoursAgo(6),
  },
  {
    id: 'cust-3',
    name: 'Elena Costa',
    handle: '@elena.c',
    avatarColor: '#8B5CF6',
    label: 'Support',
    lastInquiry: 'Midnight Desk Mat',
    notes: 'Requested care instructions.',
    updatedAt: hoursAgo(18),
  },
  {
    id: 'cust-4',
    name: 'Amara Okafor',
    handle: '@amara.ok',
    avatarColor: '#10B981',
    label: 'New',
    lastInquiry: 'Calm UI Token Kit',
    notes: 'First inquiry via Discover.',
    updatedAt: hoursAgo(28),
  },
];

export const INITIAL_BROADCASTS: BroadcastList[] = [
  {
    id: 'bc-1',
    name: 'Launch Crew Updates',
    recipientIds: ['maya', 'liam', 'kenji', 'amara'],
    createdAt: hoursAgo(48),
    lastSentAt: hoursAgo(12),
  },
];

export const INITIAL_STICKER_PACKS: StickerPack[] = [
  {
    id: 'pack-vela-core',
    name: 'Vela Essentials',
    author: 'Vela Studio',
    previewEmoji: '🚀',
    installed: true,
    description: 'Clean everyday reactions in Midnight Blue & Mint Teal.',
  },
  {
    id: 'pack-cozy-dev',
    name: 'Cozy Maker',
    author: 'Kenji Sato',
    previewEmoji: '☕',
    installed: true,
    description: 'Coffee, shipping celebrations, and late-night vibes.',
  },
  {
    id: 'pack-animated',
    name: 'Motion Sparks',
    author: 'Calm UI',
    previewEmoji: '✨',
    installed: true,
    description: 'Subtle CSS-animated stickers that pop in chat.',
  },
];

export const STICKER_PACK: StickerItem[] = [
  { id: 'stk-wave', packId: 'pack-vela-core', label: 'Hey!', emoji: '👋', bg: 'from-[#1E3A8A] to-[#0EA5E9]', category: 'Greetings' },
  { id: 'stk-ship', packId: 'pack-vela-core', label: 'Ship It', emoji: '🚀', bg: 'from-[#0F172A] to-[#14B8A6]', animated: true, category: 'Work' },
  { id: 'stk-coffee', packId: 'pack-cozy-dev', label: 'Coffee', emoji: '☕', bg: 'from-[#78350F] to-[#F59E0B]', category: 'Mood' },
  { id: 'stk-spark', packId: 'pack-animated', label: 'Magic', emoji: '✨', bg: 'from-[#4F46E5] to-[#14B8A6]', animated: true, category: 'Reactions' },
  { id: 'stk-love', packId: 'pack-vela-core', label: 'Love it', emoji: '💙', bg: 'from-[#1E3A8A] to-[#6366F1]', animated: true, category: 'Reactions' },
  { id: 'stk-party', packId: 'pack-cozy-dev', label: 'Woohoo!', emoji: '🎉', bg: 'from-[#BE185D] to-[#F59E0B]', animated: true, category: 'Celebrate' },
  { id: 'stk-mind', packId: 'pack-animated', label: 'Whoa', emoji: '🤯', bg: 'from-[#0F172A] to-[#8B5CF6]', category: 'Reactions' },
  { id: 'stk-ok', packId: 'pack-vela-core', label: 'Got it', emoji: '👌', bg: 'from-[#064E3B] to-[#14B8A6]', category: 'Greetings' },
];

export const GIF_LIBRARY = [
  { id: 'gif-1', title: 'High Five', emoji: '🙌', bg: 'from-[#1E3A8A] to-[#14B8A6]', tag: 'celebrate' },
  { id: 'gif-2', title: 'Mind Blown', emoji: '🤯', bg: 'from-[#4F46E5] to-[#EC4899]', tag: 'reaction' },
  { id: 'gif-3', title: 'Coffee Time', emoji: '☕', bg: 'from-[#78350F] to-[#F59E0B]', tag: 'coffee' },
  { id: 'gif-4', title: 'Launching', emoji: '🚀', bg: 'from-[#0F172A] to-[#0EA5E9]', tag: 'work' },
  { id: 'gif-5', title: 'Thumbs Up', emoji: '👍', bg: 'from-[#065F46] to-[#10B981]', tag: 'ok' },
  { id: 'gif-6', title: 'Sparkles', emoji: '✨', bg: 'from-[#1E3A8A] to-[#8B5CF6]', tag: 'magic' },
];

export const WALLPAPER_PRESETS = [
  { id: 'wp-default', name: 'Slate Calm', css: '' },
  { id: 'wp-midnight', name: 'Midnight Glow', css: 'bg-gradient-to-br from-[#0F172A] via-[#172554] to-[#0D9488]/30' },
  { id: 'wp-ocean', name: 'Ocean Mist', css: 'bg-gradient-to-br from-[#0C4A6E]/30 via-[#0F172A] to-[#14B8A6]/20' },
  { id: 'wp-aurora', name: 'Aurora Dusk', css: 'bg-gradient-to-br from-[#1E1B4B]/40 via-[#0F172A] to-[#0F766E]/25' },
  { id: 'wp-sand', name: 'Warm Sand', css: 'bg-gradient-to-br from-amber-50 via-slate-50 to-teal-50' },
];

export const QUICK_EMOJIS = ['👍', '❤️', '😂', '🔥', '🚀', '✨', '🎉', '👏', '😮', '🙏'];

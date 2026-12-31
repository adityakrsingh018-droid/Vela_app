export const VELA_BRAND = {
  name: 'Vela',
  midnightBlue: '#1E3A8A',
  mintTeal: '#14B8A6',
  defaultServerPort: 4000,
} as const;

export type PresenceStatus = 'online' | 'away' | 'busy' | 'offline';

export type PrivacyVisibility = 'everyone' | 'contacts' | 'close_friends' | 'nobody';

export interface User {
  id: string;
  handle: string;
  displayName: string;
  avatarUrl: string;
  avatarColor?: string;
  coverUrl?: string;
  bio: string;
  phone?: string;
  email?: string;
  online?: boolean;
  status: PresenceStatus;
  statusMessage?: string;
  qrCode: string;
  isAi?: boolean;
  verified?: boolean;
  twoStepEnabled?: boolean;
  accountDeleted?: boolean;
  lastSeenAt: string;
  createdAt: string;
}

export interface AuthSessionInfo {
  id: string;
  token?: string;
  userId: string;
  deviceLabel: string;
  userAgent?: string;
  current?: boolean;
  createdAt: string;
  lastActiveAt: string;
  revokedAt?: string | null;
}

export interface ContactRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: 'pending' | 'accepted' | 'declined';
  message?: string;
  fromUser?: User;
  toUser?: User;
  createdAt: string;
  updatedAt: string;
}

export interface Contact extends User {
  contactUserId?: string;
  nickname?: string;
  pinned: boolean;
  blocked: boolean;
  favorite: boolean;
  note?: string;
  tags: string[];
  relation?: 'none' | 'contact' | 'incoming' | 'outgoing' | 'blocked';
}

export type ChatType = 'direct' | 'group' | 'community' | 'ai' | 'broadcast' | 'support';

export interface GroupAnnouncement {
  id: string;
  authorId: string;
  body: string;
  pinned?: boolean;
  createdAt: string;
}

export interface Chat {
  id: string;
  type: ChatType;
  title: string;
  avatarUrl: string;
  description?: string;
  memberIds: string[];
  adminIds: string[];
  pinned: boolean;
  muted: boolean;
  archived: boolean;
  favorite?: boolean;
  unreadCount: number;
  unreadReminderAt?: string;
  disappearingSeconds: number; // 0 = off, e.g. 86400 = 24h
  communityId?: string;
  announcements?: GroupAnnouncement[];
  inviteCode?: string;
  shareHistory?: boolean;
  labels?: string[];
  customListIds?: string[];
  wallpaperId?: string;
  themeId?: string;
  draft?: string;
  lastMessagePreview?: string;
  lastMessageAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type AttachmentType =
  | 'text'
  | 'image'
  | 'video'
  | 'voice'
  | 'video_note'
  | 'file'
  | 'contact'
  | 'location'
  | 'live_location'
  | 'poll'
  | 'sticker'
  | 'gif'
  | 'product';

export type MessageType = AttachmentType | 'system';

export interface Reaction {
  emoji: string;
  userIds: string[];
}

export interface PollOption {
  id: string;
  text: string;
  voterIds: string[];
}

export interface PollData {
  question: string;
  options: PollOption[];
  multipleChoice: boolean;
  closed?: boolean;
}

export interface VoiceNoteData {
  durationSec: number;
  waveform: number[];
  audioUrl?: string;
  transcript?: string;
  summary?: string;
}

export interface AttachmentData {
  url: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  durationSec?: number;
}

export interface LocationData {
  label: string;
  address?: string;
  lat: number;
  lng: number;
  isLive?: boolean;
  expiresAt?: string;
}

export interface ContactCardData {
  userId: string;
  displayName: string;
  handle: string;
  avatarUrl: string;
  phone?: string;
  bio?: string;
}

export interface SpamWarningData {
  flagged: boolean;
  reason: string;
  suspiciousUrls?: string[];
}

export interface ProductInquiryData {
  productId: string;
  name: string;
  priceLabel: string;
  category: string;
  imageUrl: string;
  businessName?: string;
}

export interface MessageMetadata {
  poll?: PollData;
  voice?: VoiceNoteData;
  attachment?: AttachmentData;
  location?: LocationData;
  contactCard?: ContactCardData;
  product?: ProductInquiryData;
  stickerId?: string;
  stickerUrl?: string;
  gifId?: string;
  gifUrl?: string;
  translatedText?: string;
  translatedLang?: string;
  replyPrivatelyChatId?: string;
  forwardedFrom?: string;
  aiGenerated?: boolean;
  [key: string]: unknown;
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  type: MessageType;
  attachmentType?: AttachmentType;
  body: string;
  replyToId?: string;
  replyPrivately?: boolean;
  formatting?: 'plain' | 'markdown';
  reactions: Reaction[];
  deliveredTo?: string[];
  readBy: string[];
  edited?: boolean;
  editedAt?: string;
  deleted?: boolean;
  deletedFor?: string[];
  pinned?: boolean;
  starred?: boolean;
  starredBy?: string[];
  forwarded?: boolean;
  viewOnce?: boolean;
  viewOnceOpened?: boolean;
  scheduledFor?: string;
  recalled: boolean;
  recalledAt?: string;
  expiresAt?: string;
  location?: LocationData;
  contactCard?: ContactCardData;
  spamWarning?: SpamWarningData;
  language?: string;
  metadata?: MessageMetadata;
  createdAt: string;
}

export interface Community {
  id: string;
  name: string;
  description: string;
  avatarUrl: string;
  bannerUrl?: string;
  ownerId: string;
  memberIds: string[];
  chatIds: string[];
  verified: boolean;
  createdAt: string;
}

export interface StatusItem {
  id: string;
  userId: string;
  type: 'text' | 'image' | 'video';
  caption: string;
  mediaUrl?: string;
  bgColor?: string;
  audience?: PrivacyVisibility;
  viewedBy: string[];
  reactions?: Reaction[];
  expiresAt: string;
  createdAt: string;
}

export interface MomentComment {
  id: string;
  momentId: string;
  userId: string;
  body: string;
  replyToUserId?: string;
  createdAt: string;
}

export interface MomentPost {
  id: string;
  authorId: string;
  body: string;
  mediaUrls: string[];
  locationLabel?: string;
  hashtags?: string[];
  likedBy: string[];
  reactions?: Reaction[];
  reposts?: number;
  comments: MomentComment[];
  visibility: PrivacyVisibility;
  createdAt: string;
}

// ============================================================
// Social Extras: Short Videos (Reels), Creators, Live, Reports
// ============================================================

export interface CreatorProfile {
  id: string;
  userId?: string;
  handle: string;
  displayName: string;
  avatarUrl: string;
  bio: string;
  category: string;
  followers: number;
  following: boolean;
  verified: boolean;
  live: boolean;
  totalViews: number;
}

export interface ShortVideoComment {
  id: string;
  videoId: string;
  userId: string;
  body: string;
  createdAt: string;
}

export interface ShortVideo {
  id: string;
  creatorId: string;
  title: string;
  caption: string;
  coverUrl: string;
  videoUrl?: string;
  durationSec: number;
  hashtags: string[];
  likedBy: string[];
  comments: ShortVideoComment[];
  views: number;
  reposts: number;
  createdAt: string;
}

export interface LiveStream {
  id: string;
  creatorId: string;
  title: string;
  category: string;
  coverUrl: string;
  active: boolean;
  viewers: number;
  tags: string[];
  startedAt: string;
}

export type ReportTargetType = 'message' | 'post' | 'contact' | 'short_video' | 'live_stream';

export interface ContentReport {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  details?: string;
  reporterId: string;
  status: 'submitted' | 'reviewing' | 'resolved';
  createdAt: string;
}

// ============================================================
// Stickers, GIFs, Wallpapers & Themes
// ============================================================

export interface StickerItem {
  id: string;
  packId: string;
  label: string;
  emoji: string;
  imageUrl?: string;
  animated?: boolean;
  tags?: string[];
}

export interface StickerPack {
  id: string;
  name: string;
  description: string;
  author: string;
  icon: string;
  isAnimated: boolean;
  installed: boolean;
  favorite: boolean;
  stickers: StickerItem[];
}

export interface GifItem {
  id: string;
  title: string;
  category: string;
  tags: string[];
  previewUrl: string;
}

export interface WallpaperOption {
  id: string;
  name: string;
  category: string;
  previewCss: string;
  isDark: boolean;
}

export interface ThemeOption {
  id: string;
  name: string;
  mode: 'light' | 'dark' | 'system';
  primaryHex: string;
  accentHex: string;
  surfaceCss: string;
}

// ============================================================
// Official Accounts, Mini-Programs & Ecosystem (NO payments)
// ============================================================

export interface OfficialAccount {
  id: string;
  name: string;
  handle: string;
  category: string;
  description: string;
  avatarUrl: string;
  bannerUrl?: string;
  verified: boolean;
  followerCount: number;
  following: boolean;
  notificationsEnabled?: boolean;
  latestPosts: Array<{
    id: string;
    title: string;
    summary: string;
    publishedAt: string;
    readCount: number;
    coverUrl?: string;
  }>;
}

export interface MiniProgramMeta {
  id: string;
  name: string;
  category: string;
  description: string;
  icon: string;
  accentColor: string;
  url: string;
  pinned: boolean;
  rating: number;
  activeUsersLabel: string;
}

export interface MiniGameMeta {
  id: string;
  name: string;
  category: string;
  description: string;
  icon: string;
  accentColor: string;
  rating: number;
  playersLabel: string;
  playableKey: 'tictactoe' | 'memory' | 'reaction';
}

export interface AutoReplyRule {
  enabled: boolean;
  message: string;
  schedule?: string;
}

export interface QuickReply {
  id: string;
  shortcut: string;
  title: string;
  body: string;
  category: string;
}

export interface CustomerLabel {
  id: string;
  name: string;
  color: string;
  customerCount: number;
}

export interface BusinessProfile {
  id: string;
  name: string;
  handle: string;
  category: string;
  description: string;
  address: string;
  phone: string;
  email: string;
  website?: string;
  hours: string;
  avatarUrl: string;
  verified: boolean;
  autoGreeting: AutoReplyRule;
  awayMessage: AutoReplyRule;
  customerLabels: CustomerLabel[];
}

export interface ProductItem {
  id: string;
  businessId: string;
  name: string;
  sku?: string;
  description: string;
  priceLabel: string; // informational only — no checkout/payment
  category: string;
  imageUrl: string;
  inStock: boolean;
  inquiryCount: number;
  tags: string[];
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  description: string;
  businessName: string;
  discountLabel: string;
  expiresAt: string;
  claimed: boolean;
  redeemed: boolean;
}

export interface Appointment {
  id: string;
  serviceName: string;
  providerName: string;
  category: string;
  date: string;
  timeSlot: string;
  notes?: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  createdAt: string;
}

export interface TravelService {
  id: string;
  type: 'flight' | 'hotel' | 'transit' | 'tour';
  title: string;
  provider: string;
  subtitle: string;
  statusLabel: string;
  priceHint: string;
  icon: string;
  url: string;
}

export interface PublicService {
  id: string;
  category: 'weather' | 'transit' | 'civic' | 'health' | 'emergency';
  title: string;
  description: string;
  statusLabel: string;
  linkUrl: string;
  updatedAt: string;
}

export interface IntegratedSearchResult {
  query: string;
  chats: Chat[];
  messages: Message[];
  contacts: Contact[];
  moments: MomentPost[];
  shortVideos: ShortVideo[];
  officialAccounts: OfficialAccount[];
  miniPrograms: MiniProgramMeta[];
  miniGames: MiniGameMeta[];
  businesses: BusinessProfile[];
  products: ProductItem[];
  services: PublicService[];
  travelServices: TravelService[];
}

// ============================================================
// Calls Extras
// ============================================================

export type CallType = 'voice' | 'video';
export type CallDirection = 'incoming' | 'outgoing';
export type CallStatus = 'completed' | 'missed' | 'rejected' | 'ongoing';
export type CallQuality = 'auto' | 'hd' | 'data_saver';

export interface CallLink {
  id: string;
  code: string;
  url: string;
  title: string;
  isVideo: boolean;
  createdBy: string;
  active: boolean;
  expiresAt?: string;
  createdAt: string;
}

export interface CallRecord {
  id: string;
  chatId?: string;
  peerId: string;
  type: CallType;
  direction: CallDirection;
  status: CallStatus;
  durationSec: number;
  isGroup?: boolean;
  participantIds?: string[];
  missedCount?: number;
  quality?: CallQuality;
  transferredTo?: string;
  startedAt: string;
  endedAt?: string;
}

// ============================================================
// Security, Linked Devices, Notifications & Backup
// ============================================================

export interface LinkedDeviceSession {
  id: string;
  deviceName: string;
  platform: 'web' | 'desktop' | 'mobile' | 'tablet';
  browser?: string;
  location: string;
  ipMasked: string;
  current: boolean;
  active: boolean;
  lastActiveAt: string;
  createdAt: string;
}

export interface SecuritySettings {
  twoStepEnabled: boolean;
  appLockEnabled: boolean;
  biometricEnabled: boolean;
  backupEncrypted: boolean;
  spamDetectionEnabled: boolean;
  suspiciousLinkWarningEnabled: boolean;
  privacyNotificationsEnabled: boolean;
  viewOnceDefault: boolean;
  lastSeenVisibility: PrivacyVisibility;
  onlineStatusVisibility: PrivacyVisibility;
  profilePhotoVisibility: PrivacyVisibility;
  statusVisibility: PrivacyVisibility;
  groupInviteVisibility: PrivacyVisibility;
  recoveryEmail?: string;
}

export interface NotificationSettings {
  muteAll: boolean;
  previewMode: 'full' | 'name_only' | 'hidden';
  soundId: 'chime' | 'pulse' | 'ripple' | 'subtle' | 'none';
  scheduledSummaryEnabled: boolean;
  scheduledSummaryTime: string;
  priorityOnly: boolean;
  types: {
    message: boolean;
    group: boolean;
    call: boolean;
    missedCall: boolean;
    mention: boolean;
    reply: boolean;
    reaction: boolean;
    status: boolean;
    channel: boolean;
  };
}

export interface BackupPayload {
  version: string;
  exportedAt: string;
  user: User;
  contacts: Contact[];
  chats: Chat[];
  messages: Message[];
  communities: Community[];
  statuses: StatusItem[];
  moments: MomentPost[];
  shortVideos: ShortVideo[];
  calls: CallRecord[];
  callLinks: CallLink[];
  reports: ContentReport[];
  businessProfiles: BusinessProfile[];
  products: ProductItem[];
  coupons: Coupon[];
  appointments: Appointment[];
  quickReplies: QuickReply[];
  securitySettings: SecuritySettings;
  notificationSettings: NotificationSettings;
}

export interface AccountDeleteResponse {
  ok: boolean;
  deleted: boolean;
  demoSafe: boolean;
  message: string;
}

// ============================================================
// API Request / Response Types
// ============================================================

export interface ApiHealth {
  ok: boolean;
  service: string;
  version: string;
  timestamp: string;
  database: {
    mode: 'sqlite' | 'postgres';
    ready: boolean;
  };
  ai: {
    configured: boolean;
    demoMode: boolean;
    models: {
      text: string;
      transcribe: string;
      image: string;
    };
  };
}

export interface BroadcastRequest {
  chatIds?: string[];
  recipientIds?: string[];
  body: string;
  type?: MessageType;
  metadata?: MessageMetadata;
}

// ============================================================
// AI Proxy Types (@google/genai)
// ============================================================

export interface AiMeta {
  model: string;
  demoMode: boolean;
}

export interface AiSmartReplyRequest {
  chatId?: string;
  messages: Array<{ sender: string; body: string }>;
  tone?: 'friendly' | 'concise' | 'professional' | 'playful';
}

export interface AiSmartReplyResponse extends AiMeta {
  replies: string[];
}

export interface AiToneRewriteRequest {
  text: string;
  tone: 'friendly' | 'professional' | 'concise' | 'casual' | 'polite' | 'excited';
}

export interface AiToneRewriteResponse extends AiMeta {
  original: string;
  rewritten: string;
  tone: string;
}

export interface AiTranslateRequest {
  text: string;
  targetLanguage: string;
  sourceLanguage?: string;
}

export interface AiTranslateResponse extends AiMeta {
  original: string;
  translated: string;
  targetLanguage: string;
}

export interface AiDetectLanguageRequest {
  text: string;
}

export interface AiDetectLanguageResponse extends AiMeta {
  text: string;
  language: string;
  code: string;
  confidence: number;
}

export interface AiSearchRequest {
  query: string;
  scope?: 'all' | 'chats' | 'moments' | 'accounts' | 'products';
}

export interface AiSearchResponse extends AiMeta {
  query: string;
  answer: string;
  suggestions: string[];
  results: IntegratedSearchResult;
}

export interface AiWriteAssistRequest {
  prompt: string;
  context?: string;
  format?: 'message' | 'announcement' | 'email' | 'bio' | 'post';
  tone?: 'friendly' | 'professional' | 'concise' | 'casual';
}

export interface AiWriteAssistResponse extends AiMeta {
  draft: string;
  alternatives: string[];
}

export interface AiCatchUpRequest {
  chatId?: string;
  chatTitle?: string;
  messages?: Array<{ sender: string; body: string; createdAt?: string }>;
}

export interface AiCatchUpResponse extends AiMeta {
  summary: string;
  highlights: string[];
  actionItems: string[];
}

export interface AiSummarizeConversationRequest {
  chatId?: string;
  chatTitle?: string;
  messages?: Array<{ sender: string; body: string; createdAt?: string }>;
}

export interface AiSummarizeConversationResponse extends AiMeta {
  summary: string;
  keyPoints: string[];
  decisions: string[];
  actionItems: string[];
  sentiment: 'positive' | 'neutral' | 'urgent';
}

export interface AiAssistantRequest {
  prompt: string;
  chatId?: string;
  history?: Array<{ role: 'user' | 'model'; text: string }>;
}

export interface AiAssistantResponse extends AiMeta {
  reply: string;
  message?: Message;
}

export interface AiCaptionRequest {
  context: string;
  mood?: string;
  includeHashtags?: boolean;
}

export interface AiCaptionResponse extends AiMeta {
  captions: string[];
}

export interface AiTranscribeRequest {
  audioBase64?: string;
  mimeType?: string;
  messageId?: string;
  hint?: string;
}

export interface AiTranscribeResponse extends AiMeta {
  transcript: string;
  summary: string;
}

export interface AiGenerateImageRequest {
  prompt: string;
  kind: 'avatar' | 'sticker';
  style?: string;
}

export interface AiGenerateImageResponse extends AiMeta {
  imageDataUrl: string;
  mimeType: string;
  prompt: string;
  kind: 'avatar' | 'sticker';
}

export interface AiStickerRequest {
  prompt: string;
  mood?: string;
  style?: 'minimal' | 'glossy' | 'playful' | 'retro';
}

export interface AiStickerResponse extends AiMeta {
  stickerUrl: string;
  mimeType: string;
  label: string;
  prompt: string;
}

// ============================================================
// Socket.IO Realtime & WebRTC Signaling Events
// ============================================================

export const SOCKET_EVENTS = {
  MESSAGE_SEND: 'message:send',
  MESSAGE_RECEIVE: 'message:receive',
  MESSAGE_EDIT: 'message:edit',
  MESSAGE_REACT: 'message:react',
  MESSAGE_DELIVERED: 'message:delivered',
  MESSAGE_READ: 'message:read',
  MESSAGE_RECALL: 'message:recall',
  TYPING_START: 'typing:start',
  TYPING_STOP: 'typing:stop',
  PRESENCE_UPDATE: 'presence:update',
  CONTACT_REQUEST: 'contact:request',
  CONTACT_ACCEPTED: 'contact:accepted',
  CHAT_CREATED: 'chat:created',
  STATUS_NEW: 'status:new',
  MOMENT_NEW: 'moment:new',
  CALL_OFFER: 'call:offer',
  CALL_ANSWER: 'call:answer',
  CALL_ICE: 'call:ice',
  CALL_END: 'call:end',
  CALL_REJECT: 'call:reject',
} as const;

export interface TypingPayload {
  chatId: string;
  userId: string;
  displayName?: string;
}

export interface PresencePayload {
  userId: string;
  online?: boolean;
  status: PresenceStatus;
  statusMessage?: string;
  lastSeenAt?: string;
}

export interface MessageReactPayload {
  chatId: string;
  messageId: string;
  emoji: string;
  userId: string;
}

export interface MessageEditPayload {
  chatId: string;
  messageId: string;
  body: string;
  userId?: string;
  editedAt?: string;
}

export interface MessageDeliveredPayload {
  chatId: string;
  messageIds: string[];
  userId: string;
}

export interface MessageReadPayload {
  chatId: string;
  messageIds: string[];
  userId: string;
}

export interface MessageRecallPayload {
  chatId: string;
  messageId: string;
  userId: string;
}

export interface CallSignalPayload {
  callId: string;
  chatId?: string;
  fromUserId: string;
  fromUser?: Pick<User, 'id' | 'displayName' | 'handle' | 'avatarUrl' | 'avatarColor'>;
  toUserId: string;
  type?: CallType;
  sdp?: unknown;
  candidate?: unknown;
  reason?: string;
}

export interface ServerToClientEvents {
  'message:send': (message: Message) => void;
  'message:receive': (message: Message) => void;
  'message:edit': (payload: MessageEditPayload & { message?: Message }) => void;
  'message:react': (payload: MessageReactPayload & { message?: Message }) => void;
  'message:delivered': (payload: MessageDeliveredPayload) => void;
  'message:read': (payload: MessageReadPayload) => void;
  'message:recall': (payload: MessageRecallPayload & { message?: Message }) => void;
  'typing:start': (payload: TypingPayload) => void;
  'typing:stop': (payload: TypingPayload) => void;
  'presence:update': (payload: PresencePayload) => void;
  'contact:request': (request: ContactRequest) => void;
  'contact:accepted': (payload: { request: ContactRequest; contact: Contact; chat?: Chat }) => void;
  'chat:created': (chat: Chat) => void;
  'status:new': (status: StatusItem) => void;
  'moment:new': (moment: MomentPost) => void;
  'call:offer': (payload: CallSignalPayload) => void;
  'call:answer': (payload: CallSignalPayload) => void;
  'call:ice': (payload: CallSignalPayload) => void;
  'call:end': (payload: CallSignalPayload) => void;
  'call:reject': (payload: CallSignalPayload) => void;
}

export interface ClientToServerEvents {
  'message:send': (
    payload: {
      chatId: string;
      senderId?: string;
      type?: MessageType;
      attachmentType?: AttachmentType;
      body: string;
      replyToId?: string;
      replyPrivately?: boolean;
      formatting?: 'plain' | 'markdown';
      viewOnce?: boolean;
      scheduledFor?: string;
      metadata?: MessageMetadata;
    },
    ack?: (res: { ok: boolean; message?: Message; error?: string }) => void,
  ) => void;
  'message:edit': (payload: MessageEditPayload) => void;
  'message:react': (payload: MessageReactPayload) => void;
  'message:delivered': (payload: MessageDeliveredPayload) => void;
  'message:read': (payload: MessageReadPayload) => void;
  'message:recall': (payload: MessageRecallPayload) => void;
  'typing:start': (payload: TypingPayload) => void;
  'typing:stop': (payload: TypingPayload) => void;
  'presence:update': (payload: PresencePayload) => void;
  'call:offer': (payload: CallSignalPayload) => void;
  'call:answer': (payload: CallSignalPayload) => void;
  'call:ice': (payload: CallSignalPayload) => void;
  'call:end': (payload: CallSignalPayload) => void;
  'call:reject': (payload: CallSignalPayload) => void;
}

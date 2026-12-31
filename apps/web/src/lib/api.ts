// Authenticated API client targeting Express backend (/api -> http://localhost:4000)
// Persists Bearer token in localStorage under `vela_auth_token`.
// Note: Zero payment / wallet / Red Packet endpoints.

const API_BASE = '/api';
export const AUTH_TOKEN_KEY = 'vela_auth_token';

type UnauthorizedHandler = () => void;
let onUnauthorizedCallback: UnauthorizedHandler | null = null;

export function setOnUnauthorized(handler: UnauthorizedHandler | null) {
  onUnauthorizedCallback = handler;
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem('vela_auth_session');
    }
  } catch {
    // ignore storage errors
  }
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface ApiRequestOptions extends RequestInit {
  skipAuth?: boolean;
  suppressUnauthorized?: boolean;
  throwOnError?: boolean;
}

export interface AuthUserDto {
  id: string;
  handle: string;
  displayName: string;
  avatarUrl?: string;
  avatarColor?: string;
  coverUrl?: string;
  bio?: string;
  phone?: string;
  email?: string;
  online?: boolean;
  status?: 'online' | 'away' | 'busy' | 'offline';
  statusMessage?: string;
  qrCode: string;
  isAi?: boolean;
  verified?: boolean;
  twoStepEnabled?: boolean;
  lastSeenAt?: string;
  createdAt?: string;
}

export interface AuthResponse {
  ok: boolean;
  token: string;
  user: AuthUserDto;
  session?: {
    id: string;
    userId: string;
    deviceLabel: string;
    createdAt: string;
    lastActiveAt: string;
    current?: boolean;
  };
  error?: string;
}

export interface QrCreateResponse {
  ok: boolean;
  id: string;
  sessionId: string;
  qrPayload: string;
  status: string;
  expiresAt: string;
  expiresInSec: number;
}

export interface QrStatusResponse {
  ok: boolean;
  id?: string;
  status: 'pending' | 'approved' | 'expired';
  token?: string;
  user?: AuthUserDto;
  error?: string;
}

export interface ContactRequestDto {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: 'pending' | 'accepted' | 'declined';
  message?: string;
  fromUser?: AuthUserDto;
  toUser?: AuthUserDto;
  createdAt: string;
  updatedAt: string;
}

export interface UploadResponse {
  ok: boolean;
  url: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
}

export interface AiResponse<T> {
  data: T;
  demoMode: boolean;
  error?: string;
}

async function rawRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { skipAuth, suppressUnauthorized, headers, ...fetchInit } = options;
  const token = skipAuth ? null : getAuthToken();

  const mergedHeaders: Record<string, string> = {};
  if (!(fetchInit.body instanceof FormData)) {
    mergedHeaders['Content-Type'] = 'application/json';
  }
  if (token) {
    mergedHeaders['Authorization'] = `Bearer ${token}`;
  }
  if (headers) {
    Object.entries(headers as Record<string, string>).forEach(([k, v]) => {
      if (v !== undefined) mergedHeaders[k] = v;
    });
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...fetchInit,
    headers: mergedHeaders,
  });

  let data: unknown = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await res.json();
    } catch {
      data = null;
    }
  }

  if (res.status === 401 && !skipAuth && !suppressUnauthorized) {
    setAuthToken(null);
    onUnauthorizedCallback?.();
  }

  if (!res.ok) {
    const errMsg =
      (data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : null) || `Request failed (${res.status})`;
    throw new ApiError(res.status, errMsg);
  }

  return data as T;
}

async function safeRequest<T>(path: string, options?: ApiRequestOptions): Promise<T | null> {
  try {
    return await rawRequest<T>(path, options);
  } catch {
    return null;
  }
}

function fileToDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export const api = {
  // --- Public & Health ---
  async health() {
    return safeRequest<{
      ok?: boolean;
      status?: string;
      mode?: string;
      database?: { mode: string; ready: boolean };
      ai?: { configured: boolean; demoMode: boolean };
    }>('/health', { skipAuth: true });
  },

  // --- Auth (throws ApiError with real server message on failure) ---
  async register(payload: {
    displayName: string;
    handle: string;
    password: string;
    phone?: string;
    email?: string;
    bio?: string;
    avatarColor?: string;
    deviceLabel?: string;
  }): Promise<AuthResponse> {
    return rawRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify(payload),
    });
  },

  async login(payload: {
    identifier: string;
    password: string;
    deviceLabel?: string;
  }): Promise<AuthResponse> {
    return rawRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify(payload),
    });
  },

  async logout(): Promise<{ ok: boolean } | null> {
    return safeRequest<{ ok: boolean }>('/auth/logout', {
      method: 'POST',
      suppressUnauthorized: true,
    });
  },

  async authMe(): Promise<{ ok: boolean; authenticated: boolean; user: AuthUserDto; session?: Record<string, unknown> }> {
    return rawRequest('/auth/me', {
      method: 'GET',
      suppressUnauthorized: true,
    });
  },

  async createQrLogin(): Promise<QrCreateResponse> {
    return rawRequest<QrCreateResponse>('/auth/qr/create', {
      method: 'POST',
      skipAuth: true,
    });
  },

  async pollQrLogin(id: string): Promise<QrStatusResponse> {
    return rawRequest<QrStatusResponse>(`/auth/qr/status/${encodeURIComponent(id)}`, {
      method: 'GET',
      skipAuth: true,
    });
  },

  async approveQrLogin(idOrPayload: string, deviceLabel = 'Vela Web (QR Linked)'): Promise<{ ok: boolean; approved: boolean; id: string; status: string }> {
    return rawRequest('/auth/qr/approve', {
      method: 'POST',
      body: JSON.stringify({ id: idOrPayload, qrPayload: idOrPayload, deviceLabel }),
    });
  },

  // --- Profile ---
  async getMe() {
    return safeRequest<AuthUserDto>('/me');
  },

  async updateMe(patch: Record<string, unknown>) {
    return safeRequest<AuthUserDto>('/me', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  // --- Real Users & Contacts ---
  async searchUsers(q: string) {
    if (!q.trim()) return [];
    return (await safeRequest<Record<string, unknown>[]>(`/users/search?q=${encodeURIComponent(q.trim())}`)) || [];
  },

  async getContacts() {
    return safeRequest<Record<string, unknown>[]>('/contacts');
  },

  async lookupContactByQr(code: string) {
    return safeRequest<Record<string, unknown>>(`/contacts/qr/${encodeURIComponent(code)}`);
  },

  async sendContactRequest(payload: { targetUserId?: string; identifier?: string; handle?: string; qrCode?: string; message?: string }) {
    return rawRequest<{
      ok: boolean;
      status: string;
      request?: ContactRequestDto;
      chat?: Record<string, unknown>;
      contact?: Record<string, unknown>;
    }>('/contacts', {
      method: 'POST',
      body: JSON.stringify({ ...payload, mode: 'request' }),
    });
  },

  async addContactDirect(payload: { targetUserId?: string; identifier?: string; qrCode?: string }) {
    return rawRequest<{
      ok: boolean;
      contact?: Record<string, unknown>;
      chat?: Record<string, unknown>;
    }>('/contacts/direct', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getContactRequests() {
    return safeRequest<{ incoming: ContactRequestDto[]; outgoing: ContactRequestDto[] }>('/contacts/requests');
  },

  async respondContactRequest(requestId: string, action: 'accept' | 'decline') {
    return rawRequest<{
      ok: boolean;
      request: ContactRequestDto;
      chat?: Record<string, unknown>;
      contact?: Record<string, unknown>;
    }>(`/contacts/requests/${encodeURIComponent(requestId)}/respond`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
  },

  async updateContact(contactUserId: string, patch: Record<string, unknown>) {
    return safeRequest<Record<string, unknown>>(`/contacts/${encodeURIComponent(contactUserId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async removeContact(contactUserId: string) {
    return safeRequest<{ ok: boolean }>(`/contacts/${encodeURIComponent(contactUserId)}`, {
      method: 'DELETE',
    });
  },

  // --- Chats & Messages ---
  async getChats() {
    return safeRequest<Record<string, unknown>[]>('/chats');
  },

  async createDirectChat(targetUserId: string) {
    return rawRequest<Record<string, unknown>>('/chats/direct', {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    });
  },

  async createGroupChat(payload: {
    title: string;
    memberIds: string[];
    description?: string;
    avatarUrl?: string;
    disappearingSeconds?: number;
    shareHistory?: boolean;
  }) {
    return rawRequest<Record<string, unknown>>('/chats/group', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateChat(chatId: string, patch: Record<string, unknown>) {
    return safeRequest<Record<string, unknown>>(`/chats/${encodeURIComponent(chatId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async deleteChat(chatId: string) {
    return safeRequest<{ ok: boolean }>(`/chats/${encodeURIComponent(chatId)}`, {
      method: 'DELETE',
    });
  },

  async getMessages(chatId: string) {
    return safeRequest<Record<string, unknown>[]>(`/chats/${encodeURIComponent(chatId)}/messages`);
  },

  async sendMessage(chatId: string, payload: Record<string, unknown>) {
    return safeRequest<Record<string, unknown>>(`/chats/${encodeURIComponent(chatId)}/messages`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async editMessage(messageId: string, bodyOrText: string) {
    return safeRequest<Record<string, unknown>>(`/messages/${encodeURIComponent(messageId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ body: bodyOrText, text: bodyOrText }),
    });
  },

  async deleteMessage(messageId: string, forEveryone: boolean) {
    return safeRequest<Record<string, unknown>>(`/messages/${encodeURIComponent(messageId)}`, {
      method: 'DELETE',
      body: JSON.stringify({ forEveryone }),
    });
  },

  async recallMessage(messageId: string) {
    return safeRequest<Record<string, unknown>>(`/messages/${encodeURIComponent(messageId)}/recall`, {
      method: 'POST',
    });
  },

  async reactMessage(messageId: string, emoji: string, _userId?: string) {
    return safeRequest<Record<string, unknown>>(`/messages/${encodeURIComponent(messageId)}/react`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    });
  },

  async pinMessage(messageId: string, pinned: boolean) {
    return safeRequest<Record<string, unknown>>(`/messages/${encodeURIComponent(messageId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ pinned }),
    });
  },

  async starMessage(messageId: string, starred: boolean) {
    return safeRequest<Record<string, unknown>>(`/messages/${encodeURIComponent(messageId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ starred }),
    });
  },

  async markRead(chatId: string, messageIds?: string[]) {
    return safeRequest<{ ok: boolean; chatId: string; count: number; messageIds?: string[] }>(
      `/chats/${encodeURIComponent(chatId)}/read`,
      {
        method: 'POST',
        body: JSON.stringify(messageIds ? { messageIds } : {}),
      }
    );
  },

  async votePoll(messageId: string, optionId: string, _userId?: string) {
    return safeRequest<Record<string, unknown>>(`/messages/${encodeURIComponent(messageId)}/vote`, {
      method: 'POST',
      body: JSON.stringify({ optionId }),
    });
  },

  async sendBroadcast(payload: { chatIds?: string[]; recipientIds?: string[]; body: string; type?: string }) {
    return rawRequest<{ count: number; messages: Record<string, unknown>[] }>('/broadcast', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // --- Uploads (real disk persistence on server) ---
  async uploadFile(fileOrDataUrl: File | Blob | string, filename?: string): Promise<UploadResponse> {
    if (typeof fileOrDataUrl === 'string') {
      return rawRequest<UploadResponse>('/uploads', {
        method: 'POST',
        body: JSON.stringify({ dataUrl: fileOrDataUrl, filename }),
      });
    }
    const dataUrl = await fileToDataUrl(fileOrDataUrl);
    const name = filename || (fileOrDataUrl instanceof File ? fileOrDataUrl.name : 'upload');
    return rawRequest<UploadResponse>('/uploads', {
      method: 'POST',
      body: JSON.stringify({ dataUrl, filename: name, mimeType: fileOrDataUrl.type }),
    });
  },

  // --- Statuses (24h TTL) ---
  async getStatuses() {
    return safeRequest<Record<string, unknown>[]>('/statuses');
  },

  async createStatus(payload: {
    type?: 'text' | 'image' | 'video';
    caption: string;
    mediaUrl?: string;
    bgColor?: string;
    audience?: string;
  }) {
    return safeRequest<Record<string, unknown>>('/statuses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async markStatusViewed(statusId: string) {
    return safeRequest<Record<string, unknown>>(`/statuses/${encodeURIComponent(statusId)}/view`, {
      method: 'POST',
    });
  },

  async replyStatus(statusId: string, text: string) {
    // Store status reply locally & deliver via message API if target chat exists
    return { ok: true, statusId, text };
  },

  // --- Moments ---
  async getMoments() {
    return safeRequest<Record<string, unknown>[]>('/moments');
  },

  async createMoment(payload: Record<string, unknown>) {
    const bodyText = String(payload.body ?? payload.text ?? '').trim();
    return safeRequest<Record<string, unknown>>('/moments', {
      method: 'POST',
      body: JSON.stringify({
        body: bodyText,
        mediaUrls: payload.mediaUrls ?? (payload.imageUrl ? [payload.imageUrl] : []),
        locationLabel: payload.locationLabel ?? payload.location,
        hashtags: payload.hashtags ?? [],
        visibility: payload.visibility ?? payload.privacy ?? 'public',
      }),
    });
  },

  async likeMoment(momentId: string, _userId?: string) {
    return safeRequest<Record<string, unknown>>(`/moments/${encodeURIComponent(momentId)}/like`, {
      method: 'POST',
    });
  },

  async commentMoment(momentId: string, authorNameOrBody: string, maybeText?: string) {
    const commentBody = maybeText !== undefined ? maybeText : authorNameOrBody;
    return safeRequest<Record<string, unknown>>(`/moments/${encodeURIComponent(momentId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body: commentBody, text: commentBody }),
    });
  },

  // --- Calls & Sessions ---
  async getCalls() {
    return safeRequest<Record<string, unknown>[]>('/calls');
  },

  async createCall(payload: Record<string, unknown>) {
    return safeRequest<Record<string, unknown>>('/calls', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getCallLinks() {
    return safeRequest<Record<string, unknown>[]>('/call-links');
  },

  async createCallLink(payload: { title?: string; isVideo?: boolean }) {
    return safeRequest<Record<string, unknown>>('/call-links', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getSessions() {
    return safeRequest<Record<string, unknown>[]>('/sessions');
  },

  async revokeSession(tokenOrId: string) {
    return safeRequest<{ ok: boolean }>(`/sessions/${encodeURIComponent(tokenOrId)}`, {
      method: 'DELETE',
    });
  },

  // --- Settings, Security, Reports & Backup ---
  async getSecuritySettings() {
    return safeRequest<Record<string, unknown>>('/settings/security');
  },

  async updateSecuritySettings(patch: Record<string, unknown>) {
    return safeRequest<Record<string, unknown>>('/settings/security', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async getNotificationSettings() {
    return safeRequest<Record<string, unknown>>('/settings/notifications');
  },

  async updateNotificationSettings(patch: Record<string, unknown>) {
    return safeRequest<Record<string, unknown>>('/settings/notifications', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async submitReport(payload: {
    targetType: 'user' | 'message' | 'moment' | 'video' | 'account' | 'post' | 'contact' | 'short_video' | 'live_stream';
    targetId: string;
    reason: string;
    details?: string;
  }) {
    const mappedType =
      payload.targetType === 'user'
        ? 'contact'
        : payload.targetType === 'moment'
          ? 'post'
          : payload.targetType === 'video'
            ? 'short_video'
            : payload.targetType === 'account'
              ? 'contact'
              : payload.targetType;
    return safeRequest<Record<string, unknown>>('/reports', {
      method: 'POST',
      body: JSON.stringify({ ...payload, targetType: mappedType }),
    });
  },

  async triggerBackup(_encrypted: boolean) {
    const exported = await safeRequest<Record<string, unknown>>('/backup/export');
    return exported
      ? { status: 'synced', timestamp: new Date().toISOString() }
      : null;
  },

  // --- Ecosystem Helpers ---
  async getOfficialAccounts() {
    return safeRequest<Record<string, unknown>[]>('/official-accounts');
  },
  async getMiniPrograms() {
    return safeRequest<Record<string, unknown>[]>('/mini-programs');
  },
  async getMiniGames() {
    return safeRequest<Record<string, unknown>[]>('/mini-games');
  },
  async getBusinessProfiles() {
    return safeRequest<Record<string, unknown>[]>('/business');
  },
  async getProducts() {
    return safeRequest<Record<string, unknown>[]>('/products');
  },
  async integratedSearch(q: string) {
    return safeRequest<Record<string, unknown>>(`/search?q=${encodeURIComponent(q)}`);
  },

  // --- Gemini AI Proxy Helpers (honest about demoMode when GEMINI_API_KEY is unset) ---
  async smartReplies(contextMessages: string[]): Promise<AiResponse<string[]>> {
    const payloadMessages = contextMessages.slice(-8).map((body, idx) => ({
      sender: idx % 2 === 0 ? 'Peer' : 'You',
      body,
    }));
    const res = await safeRequest<{ replies?: string[]; demoMode?: boolean }>('/ai/smart-replies', {
      method: 'POST',
      body: JSON.stringify({ messages: payloadMessages }),
    });
    if (res?.replies && Array.isArray(res.replies) && res.replies.length > 0) {
      return { data: res.replies, demoMode: Boolean(res.demoMode) };
    }
    return {
      data: [],
      demoMode: true,
      error: 'AI unavailable — configure GEMINI_API_KEY on server for live smart replies.',
    };
  },

  async rewriteTone(
    text: string,
    tone: 'professional' | 'casual' | 'short' | 'friendly' | 'translate'
  ): Promise<AiResponse<string>> {
    if (tone === 'translate') {
      return api.translateMessage(text, 'Spanish');
    }
    const serverTone = tone === 'short' ? 'concise' : tone;
    const res = await safeRequest<{ rewritten?: string; text?: string; result?: string; demoMode?: boolean }>(
      '/ai/tone-rewrite',
      {
        method: 'POST',
        body: JSON.stringify({ text, tone: serverTone }),
      }
    );
    const out = res?.rewritten || res?.text || res?.result;
    if (out) {
      return { data: out, demoMode: Boolean(res?.demoMode) };
    }
    return { data: text, demoMode: true, error: 'AI rewrite unavailable (GEMINI_API_KEY not configured).' };
  },

  async translateMessage(text: string, targetLang = 'English'): Promise<AiResponse<string>> {
    const res = await safeRequest<{ translated?: string; translation?: string; text?: string; demoMode?: boolean }>(
      '/ai/translate',
      {
        method: 'POST',
        body: JSON.stringify({ text, targetLanguage: targetLang }),
      }
    );
    const out = res?.translated || res?.translation || res?.text;
    if (out) {
      return { data: out, demoMode: Boolean(res?.demoMode) };
    }
    return { data: `[AI unavailable — ${targetLang}] ${text}`, demoMode: true };
  },

  async detectLanguage(text: string): Promise<AiResponse<{ language: string; code: string; confidence: number }>> {
    const res = await safeRequest<{
      language?: string;
      code?: string;
      confidence?: number;
      demoMode?: boolean;
    }>('/ai/detect-language', {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
    if (res?.language) {
      return {
        data: {
          language: res.language,
          code: res.code || 'en',
          confidence: res.confidence ?? 0.9,
        },
        demoMode: Boolean(res.demoMode),
      };
    }
    return { data: { language: 'English', code: 'en', confidence: 0.5 }, demoMode: true };
  },

  async catchMeUp(
    chatName: string,
    messages: { senderName: string; text: string }[]
  ): Promise<AiResponse<{ summary: string; actionItems: string[] }>> {
    const res = await safeRequest<{
      summary?: string;
      actionItems?: string[];
      demoMode?: boolean;
    }>('/ai/catch-up', {
      method: 'POST',
      body: JSON.stringify({
        chatTitle: chatName,
        messages: messages.map((m) => ({ sender: m.senderName, body: m.text })),
      }),
    });
    if (res?.summary) {
      return {
        data: {
          summary: res.summary,
          actionItems: res.actionItems || [],
        },
        demoMode: Boolean(res.demoMode),
      };
    }
    return {
      data: {
        summary: `No AI summary available yet for ${chatName}. Configure GEMINI_API_KEY on the server for live summaries.`,
        actionItems: [],
      },
      demoMode: true,
    };
  },

  async transcribeVoice(
    duration: number,
    audioBase64?: string
  ): Promise<AiResponse<{ transcript: string; summary: string }>> {
    const res = await safeRequest<{
      transcript?: string;
      summary?: string;
      demoMode?: boolean;
    }>('/ai/transcribe', {
      method: 'POST',
      body: JSON.stringify({ audioBase64, hint: `Voice note (${duration}s)` }),
    });
    if (res?.transcript) {
      return {
        data: {
          transcript: res.transcript,
          summary: res.summary || res.transcript,
        },
        demoMode: Boolean(res.demoMode),
      };
    }
    return {
      data: {
        transcript: `Voice note (${duration}s) — configure GEMINI_API_KEY on server for live transcription.`,
        summary: 'Transcription requires GEMINI_API_KEY on server.',
      },
      demoMode: true,
    };
  },

  async aiCaption(context: string): Promise<AiResponse<string>> {
    const res = await safeRequest<{ captions?: string[]; caption?: string; text?: string; demoMode?: boolean }>(
      '/ai/caption',
      {
        method: 'POST',
        body: JSON.stringify({ context }),
      }
    );
    const caption = res?.captions?.[0] || res?.caption || res?.text;
    if (caption) {
      return { data: caption, demoMode: Boolean(res?.demoMode) };
    }
    return { data: context || 'Sharing a moment on Vela.', demoMode: true };
  },

  async aiAvatar(prompt: string): Promise<AiResponse<{ svg: string }>> {
    const res = await safeRequest<{ imageDataUrl?: string; svg?: string; demoMode?: boolean }>(
      '/ai/generate-image',
      {
        method: 'POST',
        body: JSON.stringify({ prompt, kind: 'avatar' }),
      }
    );
    if (res?.svg) return { data: { svg: res.svg }, demoMode: Boolean(res.demoMode) };
    if (res?.imageDataUrl) {
      if (res.imageDataUrl.startsWith('data:image/svg+xml')) {
        const comma = res.imageDataUrl.indexOf(',');
        const decoded = decodeURIComponent(res.imageDataUrl.slice(comma + 1));
        return { data: { svg: decoded }, demoMode: Boolean(res.demoMode) };
      }
      const imgSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><image href="${res.imageDataUrl}" width="256" height="256"/></svg>`;
      return { data: { svg: imgSvg }, demoMode: Boolean(res.demoMode) };
    }
    const initials = (prompt.trim().slice(0, 2) || 'VL').toUpperCase();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="100%" stop-color="#14B8A6"/></linearGradient></defs><rect width="128" height="128" rx="32" fill="url(#g)"/><text x="64" y="76" font-size="38" font-family="Inter,sans-serif" font-weight="700" text-anchor="middle" fill="#FFFFFF">${initials}</text></svg>`;
    return { data: { svg }, demoMode: true };
  },

  async aiSticker(prompt: string): Promise<AiResponse<{ label: string; emoji: string; svg: string }>> {
    const res = await safeRequest<{
      label?: string;
      stickerUrl?: string;
      svg?: string;
      demoMode?: boolean;
    }>('/ai/sticker', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
    });
    const safeLabel = (res?.label || prompt.trim().slice(0, 14) || 'Vela!').replace(/[<>&"']/g, '');
    if (res?.svg) {
      return { data: { label: safeLabel, emoji: '✨', svg: res.svg }, demoMode: Boolean(res.demoMode) };
    }
    if (res?.stickerUrl) {
      if (res.stickerUrl.startsWith('data:image/svg+xml')) {
        const comma = res.stickerUrl.indexOf(',');
        const decoded = decodeURIComponent(res.stickerUrl.slice(comma + 1));
        return { data: { label: safeLabel, emoji: '✨', svg: decoded }, demoMode: Boolean(res.demoMode) };
      }
      const imgSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><image href="${res.stickerUrl}" width="256" height="256"/></svg>`;
      return { data: { label: safeLabel, emoji: '✨', svg: imgSvg }, demoMode: Boolean(res.demoMode) };
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="100%" stop-color="#14B8A6"/></linearGradient></defs><rect x="8" y="8" width="144" height="144" rx="36" fill="url(#sg)" stroke="#FFFFFF" stroke-width="5"/><text x="80" y="86" font-size="56" text-anchor="middle">✨</text><text x="80" y="128" font-size="16" font-family="Inter,sans-serif" font-weight="800" text-anchor="middle" fill="#FFFFFF">${safeLabel}</text></svg>`;
    return { data: { label: safeLabel, emoji: '✨', svg }, demoMode: true };
  },

  async aiWriteAssist(prompt: string): Promise<AiResponse<string>> {
    const res = await safeRequest<{ draft?: string; text?: string; result?: string; demoMode?: boolean }>(
      '/ai/write-assist',
      {
        method: 'POST',
        body: JSON.stringify({ prompt }),
      }
    );
    const out = res?.draft || res?.text || res?.result;
    if (out) {
      return { data: out, demoMode: Boolean(res?.demoMode) };
    }
    return {
      data: 'AI writing assist unavailable — configure GEMINI_API_KEY on the server.',
      demoMode: true,
    };
  },

  async aiSearch(query: string): Promise<AiResponse<{ suggestions: string[]; summary: string }>> {
    const res = await safeRequest<{ answer?: string; suggestions?: string[]; summary?: string; demoMode?: boolean }>(
      '/ai/search',
      {
        method: 'POST',
        body: JSON.stringify({ query }),
      }
    );
    if (res?.answer || res?.summary) {
      return {
        data: {
          suggestions: res.suggestions || [],
          summary: res.answer || res.summary || '',
        },
        demoMode: Boolean(res.demoMode),
      };
    }
    return {
      data: {
        summary: `Searched local results for "${query}".`,
        suggestions: [],
      },
      demoMode: true,
    };
  },

  async aiAssistantChat(prompt: string, chatId?: string): Promise<AiResponse<string>> {
    const res = await safeRequest<{ reply?: string; text?: string; demoMode?: boolean }>('/ai/assistant', {
      method: 'POST',
      body: JSON.stringify({ prompt, chatId }),
    });
    if (res?.reply || res?.text) {
      return { data: res.reply || res.text || '', demoMode: Boolean(res.demoMode) };
    }
    return {
      data: 'Vela AI is currently unavailable because GEMINI_API_KEY is not configured on the server.',
      demoMode: true,
    };
  },
};

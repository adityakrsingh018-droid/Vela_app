import React, { useEffect, useState } from 'react';
import {
  Copy,
  Link2,
  Loader2,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  ShieldCheck,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import { AppShell } from './components/AppShell';
import { BrandLogo } from './components/BrandLogo';
import { ChatList } from './components/ChatList';
import { ChatWindow } from './components/ChatWindow';
import { CallModal } from './components/CallModal';
import { StatusStrip } from './components/StatusStrip';
import { MomentsView } from './components/MomentsView';
import { DiscoverView } from './components/DiscoverView';
import { BusinessSuiteView } from './components/BusinessSuiteView';
import { ContactsView } from './components/ContactsView';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { GeminiAssistantPanel } from './components/GeminiAssistantPanel';
import { StickerStudioModal } from './components/StickerStudioModal';
import { AuthGate } from './components/AuthGate';
import { useVelaStore } from './store/useVelaStore';
import { api, getAuthToken, setAuthToken, setOnUnauthorized } from './lib/api';
import { connectSocket, disconnectSocket } from './lib/socket';

function formatCallDuration(sec: number) {
  if (!sec) return 'Missed';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function CallsHubView() {
  const {
    contacts,
    chats,
    callHistory,
    startCall,
    clearCallHistory,
    setActiveTab,
    showToast,
  } = useVelaStore();
  const [filter, setFilter] = useState<'all' | 'missed'>('all');
  const [generatedLink, setGeneratedLink] = useState<string>('');

  const visibleHistory =
    filter === 'missed'
      ? callHistory.filter((c) => c.direction === 'missed')
      : callHistory;

  const groupChats = chats.filter((c) => c.type === 'group' || c.type === 'community');

  const handleCreateLink = async () => {
    const res = await api.createCallLink({ title: 'Vela Call Room', isVideo: true });
    const link =
      (res && typeof res.url === 'string' && res.url) ||
      `${window.location.origin}/?call=vela-${Math.random().toString(36).slice(2, 8)}`;
    setGeneratedLink(link);
    navigator.clipboard?.writeText(link).catch(() => {});
    showToast('Call link created & copied');
  };

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-6">
      <div className="rounded-3xl bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#0D9488] text-white p-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full bg-white/15 mb-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[#5EEAD4]" />
              Real-Time WebRTC Encrypted Calls
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Voice & Video Calls</h1>
            <p className="text-sm text-white/80 mt-1">
              1:1 peer-to-peer WebRTC voice & video calls with screen sharing and live signaling.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {groupChats.length > 0 && (
              <button
                type="button"
                onClick={() => startCall(groupChats[0].id, 'video', true)}
                className="px-4 py-2.5 rounded-xl bg-[#14B8A6] text-[#0F172A] text-sm font-semibold hover:bg-[#5EEAD4] transition-colors flex items-center gap-2"
              >
                <Users className="w-4 h-4" />
                Group Call
              </button>
            )}
            <button
              type="button"
              onClick={handleCreateLink}
              className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-medium transition-colors flex items-center gap-2"
            >
              <Link2 className="w-4 h-4" />
              New Call Link
            </button>
          </div>
        </div>

        {/* Shareable Call Link */}
        {generatedLink && (
          <div className="mt-5 p-3 rounded-2xl bg-black/25 border border-white/15 flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <Link2 className="w-4 h-4 text-[#5EEAD4] shrink-0" />
              <span className="text-xs font-mono truncate text-white/90">{generatedLink}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(generatedLink).catch(() => {});
                showToast('Call link copied');
              }}
              className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium flex items-center gap-1.5 self-start sm:self-auto"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy
            </button>
          </div>
        )}
      </div>

      {/* Quick Call Contacts */}
      <section>
        <h2 className="text-sm font-semibold text-slate-600 dark:text-slate-300 mb-3">
          Quick Call
        </h2>
        {contacts.filter((c) => !c.isAI).length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900/70 border border-dashed border-slate-300 dark:border-white/15 p-8 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
              No contacts yet. Add friends in Contacts to start real voice & video calls.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('contacts')}
              className="px-4 py-2 rounded-xl bg-[#14B8A6] text-[#0F172A] text-sm font-semibold hover:bg-[#5EEAD4] transition-colors"
            >
              Go to Contacts
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {contacts
              .filter((c) => !c.isAI)
              .slice(0, 6)
              .map((contact) => (
                <div
                  key={contact.id}
                  className="p-3 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 flex items-center gap-3"
                >
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 relative"
                    style={{ backgroundColor: contact.avatarColor }}
                  >
                    {contact.name
                      .split(' ')
                      .map((p) => p[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                    {contact.online && (
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-white dark:border-slate-900" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold truncate">{contact.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {contact.online ? 'Available' : contact.lastSeen}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => startCall(contact.id, 'audio')}
                      aria-label={`Voice call ${contact.name}`}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-[#14B8A6]/20 hover:text-[#14B8A6] transition-colors"
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startCall(contact.id, 'video')}
                      aria-label={`Video call ${contact.name}`}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-[#14B8A6]/20 hover:text-[#14B8A6] transition-colors"
                    >
                      <Video className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>

      {/* Recent Call History */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              Recent History
            </h2>
            <div className="flex bg-slate-200/70 dark:bg-white/10 rounded-lg p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-2.5 py-1 rounded-md font-medium ${
                  filter === 'all'
                    ? 'bg-white dark:bg-slate-800 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setFilter('missed')}
                className={`px-2.5 py-1 rounded-md font-medium ${
                  filter === 'missed'
                    ? 'bg-white dark:bg-slate-800 text-rose-500 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Missed
              </button>
            </div>
          </div>
          {callHistory.length > 0 && (
            <button
              type="button"
              onClick={clearCallHistory}
              className="text-xs text-slate-500 hover:text-rose-500 flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 divide-y divide-slate-100 dark:divide-white/5">
          {visibleHistory.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No {filter === 'missed' ? 'missed ' : ''}calls yet.
            </div>
          ) : (
            visibleHistory.map((rec) => (
              <div key={rec.id} className="p-3.5 flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                  style={{ backgroundColor: rec.avatarColor }}
                >
                  {rec.contactName
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-sm font-semibold truncate ${
                        rec.direction === 'missed' ? 'text-rose-500' : ''
                      }`}
                    >
                      {rec.contactName}
                    </span>
                    {rec.isGroup && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#5EEAD4]">
                        Group
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    {rec.direction === 'incoming' && (
                      <PhoneIncoming className="w-3.5 h-3.5 text-emerald-500" />
                    )}
                    {rec.direction === 'outgoing' && (
                      <PhoneOutgoing className="w-3.5 h-3.5 text-[#14B8A6]" />
                    )}
                    {rec.direction === 'missed' && (
                      <PhoneMissed className="w-3.5 h-3.5 text-rose-500" />
                    )}
                    <span>{formatCallDuration(rec.duration)}</span>
                    <span>•</span>
                    <span>
                      {new Date(rec.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => startCall(rec.contactId, rec.type, rec.isGroup)}
                  aria-label={`Call ${rec.contactName} again`}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-[#14B8A6]/20 hover:text-[#14B8A6]"
                >
                  {rec.type === 'video' ? (
                    <Video className="w-4 h-4" />
                  ) : (
                    <Phone className="w-4 h-4" />
                  )}
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

export function App() {
  const {
    activeTab,
    selectedChatId,
    theme,
    stickerStudioOpen,
    authReady,
    isAuthenticated,
    authToken,
    setAuthReady,
    setSession,
    hydrateApp,
    logout,
    setServerConnected,
    receiveIncomingMessage,
    applyMessageEdit,
    applyMessageReact,
    applyMessageRecall,
    applyMessageDelivered,
    applyMessageRead,
    setTyping,
    updatePresence,
    fetchContactRequests,
    upsertChat,
    addIncomingStatus,
    addIncomingMoment,
    receiveIncomingCall,
    showToast,
  } = useVelaStore();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Register global 401 handler so revoked/expired tokens return cleanly to AuthGate
  useEffect(() => {
    setOnUnauthorized(() => {
      void logout();
    });
    return () => setOnUnauthorized(null);
  }, [logout]);

  // Verify stored Bearer token on initial mount
  useEffect(() => {
    let active = true;
    const token = getAuthToken();
    if (!token) {
      setAuthReady(true);
      return;
    }
    api
      .authMe()
      .then((res) => {
        if (!active) return;
        if (res?.ok && res.user) {
          setSession(token, res.user);
        } else {
          setAuthToken(null);
          setAuthReady(true);
        }
      })
      .catch(() => {
        if (!active) return;
        setAuthToken(null);
        setAuthReady(true);
      });

    return () => {
      active = false;
    };
  }, [setAuthReady, setSession]);

  // Hydrate real server state + connect authenticated Socket.IO when signed in
  useEffect(() => {
    if (!isAuthenticated || !authToken) {
      disconnectSocket();
      return;
    }

    let active = true;
    void hydrateApp();

    const socket = connectSocket(authToken);

    const onConnect = () => {
      if (active) setServerConnected(true);
    };
    const onDisconnect = () => {
      if (active) setServerConnected(false);
    };
    const onConnectError = (err: Error) => {
      if (active) setServerConnected(false);
      if (/unauthorized|token/i.test(err?.message || '')) {
        void logout();
      }
    };

    const onMessageReceive = (payload: Record<string, unknown>) => {
      if (payload?.id && payload?.chatId) {
        receiveIncomingMessage(payload);
      }
    };
    const onMessageEdit = (payload: { chatId?: string; messageId?: string; body?: string; editedAt?: string }) => {
      if (payload?.chatId && payload?.messageId && typeof payload.body === 'string') {
        applyMessageEdit({
          chatId: payload.chatId,
          messageId: payload.messageId,
          body: payload.body,
          editedAt: payload.editedAt,
        });
      }
    };
    const onMessageReact = (payload: { chatId?: string; messageId?: string; emoji?: string; userId?: string; message?: Record<string, unknown> }) => {
      if (payload?.chatId && payload?.messageId) {
        applyMessageReact({
          chatId: payload.chatId,
          messageId: payload.messageId,
          emoji: payload.emoji,
          userId: payload.userId,
          message: payload.message,
        });
      }
    };
    const onMessageRecall = (payload: { chatId?: string; messageId?: string }) => {
      if (payload?.chatId && payload?.messageId) {
        applyMessageRecall({ chatId: payload.chatId, messageId: payload.messageId });
      }
    };
    const onMessageDelivered = (payload: { chatId?: string; messageIds?: string[]; userId?: string }) => {
      if (payload?.chatId && Array.isArray(payload.messageIds)) {
        applyMessageDelivered({
          chatId: payload.chatId,
          messageIds: payload.messageIds,
          userId: payload.userId || '',
        });
      }
    };
    const onMessageRead = (payload: { chatId?: string; messageIds?: string[]; userId?: string }) => {
      if (payload?.chatId && Array.isArray(payload.messageIds)) {
        applyMessageRead({
          chatId: payload.chatId,
          messageIds: payload.messageIds,
          userId: payload.userId || '',
        });
      }
    };
    const onTypingStart = (payload: { chatId?: string; displayName?: string; userName?: string }) => {
      if (payload?.chatId) setTyping(payload.chatId, payload.displayName || payload.userName || 'Someone');
    };
    const onTypingStop = (payload: { chatId?: string }) => {
      if (payload?.chatId) setTyping(payload.chatId, null);
    };
    const onPresenceUpdate = (payload: { userId?: string; online?: boolean; status?: string; statusMessage?: string; lastSeenAt?: string }) => {
      if (payload?.userId) {
        updatePresence({
          userId: payload.userId,
          online: payload.online,
          status: payload.status,
          statusMessage: payload.statusMessage,
          lastSeenAt: payload.lastSeenAt,
        });
      }
    };
    const onContactRequest = () => {
      void fetchContactRequests();
      showToast('New contact request received');
    };
    const onContactAccepted = (payload: { contact?: Record<string, unknown>; chat?: Record<string, unknown> }) => {
      if (payload?.chat) upsertChat(payload.chat);
      void hydrateApp();
      showToast('A contact request was accepted!');
    };
    const onChatCreated = (chat: Record<string, unknown>) => {
      if (chat?.id) upsertChat(chat);
    };
    const onStatusNew = (st: Record<string, unknown>) => {
      if (st?.id) addIncomingStatus(st);
    };
    const onMomentNew = (m: Record<string, unknown>) => {
      if (m?.id) addIncomingMoment(m);
    };
    const onCallOffer = (payload: {
      callId?: string;
      chatId?: string;
      fromUserId?: string;
      fromUser?: { displayName?: string; avatarColor?: string };
      type?: 'voice' | 'video' | 'audio';
      sdp?: unknown;
    }) => {
      if (payload?.fromUserId) {
        const callType: 'audio' | 'video' = payload.type === 'video' ? 'video' : 'audio';
        receiveIncomingCall(payload.fromUserId, callType, {
          callId: payload.callId || `call-${Date.now()}`,
          fromUserId: payload.fromUserId,
          fromUserName: payload.fromUser?.displayName || 'Incoming Caller',
          fromAvatarColor: payload.fromUser?.avatarColor || '#14B8A6',
          type: callType,
          sdp: payload.sdp,
          chatId: payload.chatId,
        });
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('message:receive', onMessageReceive);
    socket.on('message:edit', onMessageEdit);
    socket.on('message:react', onMessageReact);
    socket.on('message:recall', onMessageRecall);
    socket.on('message:delivered', onMessageDelivered);
    socket.on('message:read', onMessageRead);
    socket.on('typing:start', onTypingStart);
    socket.on('typing:stop', onTypingStop);
    socket.on('presence:update', onPresenceUpdate);
    socket.on('contact:request', onContactRequest);
    socket.on('contact:accepted', onContactAccepted);
    socket.on('chat:created', onChatCreated);
    socket.on('status:new', onStatusNew);
    socket.on('moment:new', onMomentNew);
    socket.on('call:offer', onCallOffer);

    return () => {
      active = false;
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('message:receive', onMessageReceive);
      socket.off('message:edit', onMessageEdit);
      socket.off('message:react', onMessageReact);
      socket.off('message:recall', onMessageRecall);
      socket.off('message:delivered', onMessageDelivered);
      socket.off('message:read', onMessageRead);
      socket.off('typing:start', onTypingStart);
      socket.off('typing:stop', onTypingStop);
      socket.off('presence:update', onPresenceUpdate);
      socket.off('contact:request', onContactRequest);
      socket.off('contact:accepted', onContactAccepted);
      socket.off('chat:created', onChatCreated);
      socket.off('status:new', onStatusNew);
      socket.off('moment:new', onMomentNew);
      socket.off('call:offer', onCallOffer);
    };
  }, [
    isAuthenticated,
    authToken,
    hydrateApp,
    logout,
    setServerConnected,
    receiveIncomingMessage,
    applyMessageEdit,
    applyMessageReact,
    applyMessageRecall,
    applyMessageDelivered,
    applyMessageRead,
    setTyping,
    updatePresence,
    fetchContactRequests,
    upsertChat,
    addIncomingStatus,
    addIncomingMoment,
    receiveIncomingCall,
    showToast,
  ]);

  const handleSignOut = () => {
    void logout();
  };

  // Splash loader while checking stored Bearer token
  if (!authReady) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#0B1120] text-white gap-4">
        <BrandLogo size={56} />
        <div className="flex items-center gap-2 text-sm text-slate-300">
          <Loader2 className="w-4 h-4 animate-spin text-[#14B8A6]" />
          <span>Verifying your Vela session...</span>
        </div>
      </div>
    );
  }

  // Strictly block app access until authenticated with a real server session
  if (!isAuthenticated) {
    return (
      <AuthGate
        onAuthenticated={(session) => {
          // If AuthGate passed a user object inside session, store updates immediately
          const anySession = session as unknown as { token?: string; user?: Record<string, unknown> };
          if (anySession?.token && anySession?.user) {
            setSession(anySession.token, anySession.user as unknown as Parameters<typeof setSession>[1]);
          }
        }}
      />
    );
  }

  return (
    <AppShell onSignOut={handleSignOut}>
      {activeTab === 'chats' && (
        <div className="flex flex-1 min-w-0 h-full overflow-hidden">
          <div className={`${selectedChatId ? 'hidden md:flex' : 'flex'} w-full md:w-auto h-full`}>
            <ChatList statusStrip={<StatusStrip />} />
          </div>
          <div className={`${selectedChatId ? 'flex' : 'hidden md:flex'} flex-1 min-w-0 h-full`}>
            <ChatWindow />
          </div>
        </div>
      )}

      {activeTab === 'calls' && (
        <div className="flex-1 min-w-0 h-full overflow-y-auto">
          <CallsHubView />
        </div>
      )}

      {activeTab === 'social' && (
        <div className="flex-1 min-w-0 h-full overflow-y-auto">
          <MomentsView />
        </div>
      )}

      {activeTab === 'discover' && (
        <div className="flex-1 min-w-0 h-full overflow-y-auto">
          <DiscoverView />
        </div>
      )}

      {activeTab === 'business' && (
        <div className="flex-1 min-w-0 h-full overflow-y-auto">
          <BusinessSuiteView />
        </div>
      )}

      {activeTab === 'contacts' && (
        <div className="flex-1 min-w-0 h-full overflow-y-auto">
          <ContactsView />
        </div>
      )}

      {activeTab === 'ai' && (
        <div className="flex-1 min-w-0 h-full overflow-y-auto">
          <GeminiAssistantPanel />
        </div>
      )}

      {activeTab === 'me' && (
        <div className="flex-1 min-w-0 h-full overflow-y-auto">
          <ProfileSettingsView />
        </div>
      )}

      {/* Global WebRTC Call Overlay / PiP */}
      <CallModal />

      {/* Global Sticker & Personalization Studio Modal */}
      {stickerStudioOpen && <StickerStudioModal />}
    </AppShell>
  );
}

export default App;

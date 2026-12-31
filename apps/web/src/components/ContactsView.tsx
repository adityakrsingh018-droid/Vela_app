import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Laptop,
  Loader2,
  MessageSquare,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Plus,
  QrCode,
  Radio,
  RefreshCw,
  Search,
  Send,
  Star,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useVelaStore, type Contact } from '../store/useVelaStore';

type ContactsTab =
  | 'directory'
  | 'requests'
  | 'favorites'
  | 'communities'
  | 'calls'
  | 'broadcasts';

interface SearchUserResult {
  id: string;
  handle: string;
  displayName: string;
  avatarUrl?: string;
  avatarColor?: string;
  bio?: string;
  online?: boolean;
  lastSeenAt?: string;
  qrCode?: string;
  relation: 'none' | 'contact' | 'outgoing' | 'incoming' | 'blocked';
}

function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'U'
  );
}

function formatCallDuration(sec: number): string {
  if (sec <= 0) return 'Missed';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function hashCode(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function MiniQrSvg({ payload, label }: { payload: string; label: string }) {
  const cells = useMemo(() => {
    const size = 21;
    const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
    const safe = payload || 'VELA:USER';
    const seed = hashCode(safe);

    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[r0 + r][c0 + c] = border || center;
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inFinder =
          (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
        if (inFinder) continue;
        const val =
          (seed ^ (r * 73856093) ^ (c * 19349663) ^ safe.charCodeAt((r + c) % safe.length)) >>>
          0;
        grid[r][c] = val % 2 === 0;
      }
    }
    return grid;
  }, [payload]);

  return (
    <svg
      viewBox="0 0 21 21"
      className="h-44 w-44 rounded-2xl bg-white p-3 shadow-inner ring-1 ring-slate-200"
      role="img"
      aria-label={label}
    >
      {cells.map((row, r) =>
        row.map((on, c) =>
          on ? (
            <rect
              key={`${r}-${c}`}
              x={c}
              y={r}
              width={0.92}
              height={0.92}
              rx={0.18}
              fill="#0F172A"
            />
          ) : null
        )
      )}
    </svg>
  );
}

export function ContactsView() {
  const me = useVelaStore((s) => s.me);
  const contacts = useVelaStore((s) => s.contacts);
  const contactRequests = useVelaStore((s) => s.contactRequests);
  const chats = useVelaStore((s) => s.chats);
  const broadcasts = useVelaStore((s) => s.broadcasts);
  const callHistory = useVelaStore((s) => s.callHistory);
  const fetchContactRequests = useVelaStore((s) => s.fetchContactRequests);
  const sendContactRequest = useVelaStore((s) => s.sendContactRequest);
  const respondContactRequest = useVelaStore((s) => s.respondContactRequest);
  const addContactDirect = useVelaStore((s) => s.addContactDirect);
  const removeContact = useVelaStore((s) => s.removeContact);
  const toggleFavoriteContact = useVelaStore((s) => s.toggleFavoriteContact);
  const toggleBlockContact = useVelaStore((s) => s.toggleBlockContact);
  const openDirectChat = useVelaStore((s) => s.openDirectChat);
  const selectChat = useVelaStore((s) => s.selectChat);
  const setActiveTab = useVelaStore((s) => s.setActiveTab);
  const startCall = useVelaStore((s) => s.startCall);
  const createBroadcast = useVelaStore((s) => s.createBroadcast);
  const sendBroadcastMessage = useVelaStore((s) => s.sendBroadcastMessage);
  const showToast = useVelaStore((s) => s.showToast);

  const [tab, setTab] = useState<ContactsTab>('directory');
  const [query, setQuery] = useState('');
  const [callFilter, setCallFilter] = useState<'all' | 'missed'>('all');

  // + Add Contact Modal state
  const [addOpen, setAddOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [searchResults, setSearchResults] = useState<SearchUserResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [directQrInput, setDirectQrInput] = useState('');
  const [directQrLoading, setDirectQrLoading] = useState(false);
  const [directQrError, setDirectQrError] = useState<string | null>(null);

  // My QR & Approve Login QR Modal state
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [approveQrInput, setApproveQrInput] = useState('');
  const [approveLoading, setApproveLoading] = useState(false);
  const [approveFeedback, setApproveFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Request action loading
  const [respondingId, setRespondingId] = useState<string | null>(null);

  // Remove confirmation inline state
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  // Broadcast creation
  const [bcName, setBcName] = useState('');
  const [bcSelected, setBcSelected] = useState<string[]>([]);
  const [bcMsg, setBcMsg] = useState('');

  // Keep requests fresh when visiting Contacts
  useEffect(() => {
    void fetchContactRequests();
  }, [fetchContactRequests]);

  // Escape key closes modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAddOpen(false);
        setQrModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Debounced live user search inside Add Contact modal
  useEffect(() => {
    if (!addOpen) return;
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearching(false);
      setSearchError(null);
      return;
    }

    let cancelled = false;
    setSearching(true);
    setSearchError(null);

    const timer = window.setTimeout(async () => {
      try {
        const rows = await api.searchUsers(trimmed);
        if (cancelled) return;
        const mapped: SearchUserResult[] = rows.map((r) => ({
          id: String(r.id || ''),
          handle: String(r.handle || ''),
          displayName: String(r.displayName || r.handle || 'User'),
          avatarUrl: typeof r.avatarUrl === 'string' ? r.avatarUrl : undefined,
          avatarColor: String(r.avatarColor || '#0D9488'),
          bio: typeof r.bio === 'string' ? r.bio : '',
          online: Boolean(r.online),
          lastSeenAt: typeof r.lastSeenAt === 'string' ? r.lastSeenAt : undefined,
          qrCode: typeof r.qrCode === 'string' ? r.qrCode : undefined,
          relation: (r.relation as SearchUserResult['relation']) || 'none',
        }));
        setSearchResults(mapped);
      } catch (err) {
        if (cancelled) return;
        setSearchError(err instanceof Error ? err.message : 'Search failed.');
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [addOpen, searchInput]);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? contacts.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.handle.toLowerCase().includes(q) ||
            (c.phone || '').toLowerCase().includes(q)
        )
      : contacts;
    const sorted = [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    const map: Record<string, Contact[]> = {};
    sorted.forEach((c) => {
      const letter = c.name[0]?.toUpperCase() || '#';
      if (!map[letter]) map[letter] = [];
      map[letter].push(c);
    });
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [contacts, query]);

  const favoriteContacts = contacts.filter((c) => c.isFavorite);
  const communities = chats.filter((c) => c.type === 'community' || c.type === 'group');
  const filteredCalls =
    callFilter === 'missed'
      ? callHistory.filter((c) => c.direction === 'missed')
      : callHistory;

  const incomingCount = contactRequests.incoming.length;
  const cleanHandle = (me.handle || 'me').replace(/^@+/, '');
  const inviteLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?add=${encodeURIComponent(cleanHandle)}`
      : `https://vela.app/invite/${cleanHandle}`;

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    showToast(`${label} copied`);
  };

  const handleSendRequestFromSearch = async (user: SearchUserResult) => {
    setBusyUserId(user.id);
    setSearchError(null);
    const res = await sendContactRequest({ targetUserId: user.id });
    setBusyUserId(null);
    if (!res.ok) {
      setSearchError(res.error || 'Could not send request.');
      return;
    }
    setSearchResults((prev) =>
      prev.map((row) =>
        row.id === user.id
          ? { ...row, relation: res.status === 'accepted' ? 'contact' : 'outgoing' }
          : row
      )
    );
    if (res.status === 'accepted') {
      setAddOpen(false);
      openDirectChat(user.id);
    }
  };

  const handleAddByQr = async (e: React.FormEvent) => {
    e.preventDefault();
    setDirectQrError(null);
    const code = directQrInput.trim();
    if (!code) {
      setDirectQrError('Paste a VELA:USER:... QR code or @handle.');
      return;
    }
    setDirectQrLoading(true);
    const res = await addContactDirect({ qrCode: code, identifier: code });
    setDirectQrLoading(false);
    if (!res.ok) {
      setDirectQrError(res.error || 'No Vela user found for that QR code.');
      return;
    }
    setDirectQrInput('');
    setAddOpen(false);
    if (res.chatId) {
      selectChat(res.chatId);
      setActiveTab('chats');
    }
  };

  const handleRespondRequest = async (requestId: string, action: 'accept' | 'decline') => {
    setRespondingId(requestId);
    const res = await respondContactRequest(requestId, action);
    setRespondingId(null);
    if (res.ok && action === 'accept' && res.chatId) {
      selectChat(res.chatId);
      setActiveTab('chats');
    }
  };

  const handleApproveLoginQr = async (e: React.FormEvent) => {
    e.preventDefault();
    setApproveFeedback(null);
    const raw = approveQrInput.trim();
    if (!raw) {
      setApproveFeedback({ ok: false, text: 'Paste a VELA:LINK:... code from the other browser.' });
      return;
    }
    setApproveLoading(true);
    try {
      const res = await api.approveQrLogin(raw, 'Vela Web (QR Linked)');
      if (res.ok && res.approved) {
        setApproveFeedback({ ok: true, text: 'Device approved! The other browser will sign in automatically.' });
        setApproveQrInput('');
        showToast('New device login approved');
      } else {
        setApproveFeedback({ ok: false, text: 'Could not approve that QR code.' });
      }
    } catch (err) {
      setApproveFeedback({
        ok: false,
        text:
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Invalid or expired login QR code.',
      });
    } finally {
      setApproveLoading(false);
    }
  };

  const handleCreateBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bcName.trim() || bcSelected.length === 0) return;
    createBroadcast(bcName.trim(), bcSelected);
    if (bcMsg.trim()) {
      sendBroadcastMessage(bcSelected, bcMsg.trim());
    }
    setBcName('');
    setBcSelected([]);
    setBcMsg('');
    showToast('Broadcast sent');
  };

  const renderContactRow = (c: Contact) => {
    const isFav = Boolean(c.isFavorite);
    const blocked = Boolean(c.isBlocked || me.privacy.blockedIds.includes(c.id));
    const confirmingRemove = confirmRemoveId === c.id;

    return (
      <div
        key={c.id}
        className="flex items-center justify-between gap-2 px-3.5 py-3 sm:px-4"
      >
        <button
          type="button"
          onClick={() => openDirectChat(c.id)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <div className="relative flex-shrink-0">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold text-white"
              style={{ backgroundColor: c.avatarColor }}
            >
              {getInitials(c.name)}
            </div>
            <span
              title={c.online ? 'Online' : c.lastSeen}
              className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-slate-900 ${
                c.online ? 'bg-emerald-400' : 'bg-slate-400'
              }`}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                {c.name}
              </p>
              {isFav && <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />}
              {blocked && (
                <span className="shrink-0 rounded-full bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-500">
                  Blocked
                </span>
              )}
            </div>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {c.handle} · {c.online ? 'Online' : c.lastSeen}
            </p>
          </div>
        </button>

        {/* Actions: clean on 390px mobile so names are never crushed */}
        {confirmingRemove ? (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setConfirmRemoveId(null);
                void removeContact(c.id);
              }}
              className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-700"
            >
              Remove
            </button>
            <button
              type="button"
              onClick={() => setConfirmRemoveId(null)}
              aria-label="Cancel remove"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => openDirectChat(c.id)}
              aria-label={`Message ${c.name}`}
              title="Message"
              className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-[#1E3A8A] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-[#5EEAD4]"
            >
              <MessageSquare className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => startCall(c.id, 'audio')}
              aria-label={`Voice call ${c.name}`}
              title="Voice call"
              className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-[#14B8A6] dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Phone className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => startCall(c.id, 'video')}
              aria-label={`Video call ${c.name}`}
              title="Video call"
              className="hidden sm:inline-flex rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-[#14B8A6] dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Video className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => toggleFavoriteContact(c.id)}
              aria-label={isFav ? `Unfavorite ${c.name}` : `Favorite ${c.name}`}
              title={isFav ? 'Unfavorite' : 'Favorite'}
              className={`hidden sm:inline-flex rounded-xl p-2 transition ${
                isFav
                  ? 'text-amber-400'
                  : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Star className={`h-4 w-4 ${isFav ? 'fill-amber-400' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => toggleBlockContact(c.id)}
              aria-label={blocked ? `Unblock ${c.name}` : `Block ${c.name}`}
              title={blocked ? 'Unblock' : 'Block'}
              className={`hidden md:inline-flex rounded-xl p-2 transition ${
                blocked
                  ? 'text-rose-500 bg-rose-500/10'
                  : 'text-slate-400 hover:bg-rose-500/10 hover:text-rose-500'
              }`}
            >
              <Ban className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmRemoveId(c.id)}
              aria-label={`Remove ${c.name}`}
              title="Remove contact"
              className="rounded-xl p-2 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-slate-50 px-3.5 py-5 dark:bg-slate-950 sm:px-6 md:px-8">
      <div className="mx-auto w-full max-w-4xl space-y-5 pb-20">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Contacts
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {contacts.length} {contacts.length === 1 ? 'contact' : 'contacts'} ·{' '}
              {incomingCount > 0 ? `${incomingCount} pending · ` : ''}
              {favoriteContacts.length} favorites
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setApproveFeedback(null);
                setQrModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-[#14B8A6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <QrCode className="h-3.5 w-3.5 text-[#14B8A6]" aria-hidden="true" />
              <span className="hidden xs:inline">My QR &amp; Link</span>
              <span className="xs:hidden">QR</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchError(null);
                setDirectQrError(null);
                setAddOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#172554]"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              + Add Contact
            </button>
          </div>
        </header>

        {/* Shareable Invite Banner */}
        <section className="flex flex-col gap-3 rounded-3xl border border-[#14B8A6]/30 bg-gradient-to-r from-[#1E3A8A] to-[#0F172A] p-4 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl bg-[#14B8A6]/20 text-[#5EEAD4]">
              <QrCode className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold">Share your Vela handle</h2>
              <p className="truncate font-mono text-[11px] text-slate-300">
                {me.handle || '@me'} · {me.qrCode || 'VELA:USER'}
              </p>
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleCopyText(inviteLink, 'Invite link')}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#14B8A6] px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#5EEAD4]"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy Invite
            </button>
            <button
              type="button"
              onClick={() => {
                setApproveFeedback(null);
                setQrModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
            >
              <Laptop className="h-3.5 w-3.5" aria-hidden="true" />
              Link Device
            </button>
          </div>
        </section>

        {/* Section Tabs */}
        <nav
          aria-label="Contacts sections"
          className="flex gap-2 overflow-x-auto pb-1 no-scrollbar"
        >
          {(
            [
              { id: 'directory', label: 'Directory', icon: Users },
              { id: 'requests', label: 'Requests', icon: UserCheck, badge: incomingCount },
              { id: 'favorites', label: 'Favorites', icon: Star },
              { id: 'communities', label: 'Communities', icon: MessageSquare },
              { id: 'calls', label: 'Calls', icon: Phone },
              { id: 'broadcasts', label: 'Broadcasts', icon: Radio },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            const badge = 'badge' in item ? item.badge : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#14B8A6] text-[#0F172A] shadow-sm'
                    : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
                {badge > 0 && (
                  <span
                    className={`ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold ${
                      active
                        ? 'bg-[#0F172A] text-[#5EEAD4]'
                        : 'bg-rose-500 text-white'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* A–Z DIRECTORY */}
        {tab === 'directory' && (
          <div className="space-y-4">
            <div className="relative">
              <Search
                className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter your contacts by name, @handle, or phone…"
                aria-label="Filter contacts"
                className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 focus:border-[#14B8A6] focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>

            {contacts.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-10 text-center dark:border-slate-700 dark:bg-slate-900/50">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#5EEAD4]">
                  <Users className="h-7 w-7" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  No contacts yet
                </h3>
                <p className="mx-auto mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                  Search a friend&apos;s @handle or share your QR code to start real-time messaging and calls!
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAddOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172554]"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    + Add Contact
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <QrCode className="h-3.5 w-3.5 text-[#14B8A6]" />
                    Show My QR
                  </button>
                </div>
              </div>
            ) : grouped.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No contacts match &ldquo;{query}&rdquo;.
              </p>
            ) : (
              grouped.map(([letter, list]) => (
                <div key={letter}>
                  <h2 className="mb-1.5 px-2 text-xs font-bold text-[#0D9488] dark:text-[#5EEAD4]">
                    {letter}
                  </h2>
                  <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                    {list.map(renderContactRow)}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* REQUESTS TAB */}
        {tab === 'requests' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Incoming Requests ({contactRequests.incoming.length})
              </h2>
              <button
                type="button"
                onClick={() => void fetchContactRequests()}
                className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm hover:text-[#14B8A6] dark:bg-slate-900 dark:text-slate-300"
              >
                <RefreshCw className="h-3 w-3" />
                Refresh
              </button>
            </div>

            {contactRequests.incoming.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No incoming contact requests.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                {contactRequests.incoming.map((req) => {
                  const sender = req.fromUser;
                  const name = sender?.displayName || sender?.handle || 'Vela User';
                  const isBusy = respondingId === req.id;
                  return (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: sender?.avatarColor || '#0D9488' }}
                        >
                          {getInitials(name)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {name}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {sender?.handle || req.fromUserId}
                            {req.message ? ` · "${req.message}"` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleRespondRequest(req.id, 'accept')}
                          className="inline-flex items-center gap-1 rounded-full bg-[#14B8A6] px-3.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#5EEAD4] disabled:opacity-60"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          Accept
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleRespondRequest(req.id, 'decline')}
                          className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Sent Requests ({contactRequests.outgoing.length})
            </h2>

            {contactRequests.outgoing.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No pending sent requests.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                {contactRequests.outgoing.map((req) => {
                  const target = req.toUser;
                  const name = target?.displayName || target?.handle || 'Vela User';
                  return (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-3 px-4 py-3.5"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: target?.avatarColor || '#1E3A8A' }}
                        >
                          {getInitials(name)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {name}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {target?.handle || req.toUserId}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-semibold capitalize text-amber-600 dark:text-amber-400">
                        {req.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* FAVORITES */}
        {tab === 'favorites' && (
          <div className="space-y-3">
            {favoriteContacts.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Star contacts from the Directory tab to pin them here.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                {favoriteContacts.map(renderContactRow)}
              </div>
            )}
          </div>
        )}

        {/* COMMUNITIES & GROUPS */}
        {tab === 'communities' && (
          <div className="space-y-3">
            {communities.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No groups or communities yet. Create a group from the Chats tab!
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {communities.map((comm) => (
                  <button
                    key={comm.id}
                    type="button"
                    onClick={() => {
                      selectChat(comm.id);
                      setActiveTab('chats');
                    }}
                    className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-sm transition hover:border-[#14B8A6]/60 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div
                      className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl text-sm font-bold text-white"
                      style={{ backgroundColor: comm.avatarColor }}
                    >
                      {getInitials(comm.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {comm.name}
                        </h3>
                        <span className="rounded-full bg-[#14B8A6]/15 px-2 py-0.5 text-[10px] font-medium capitalize text-[#0D9488] dark:text-[#5EEAD4]">
                          {comm.type}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {comm.participants.length} members
                        {comm.lastMessage ? ` · ${comm.lastMessage}` : ''}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* CALL HISTORY */}
        {tab === 'calls' && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCallFilter('all')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  callFilter === 'all'
                    ? 'bg-[#1E3A8A] text-white'
                    : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                All Calls ({callHistory.length})
              </button>
              <button
                type="button"
                onClick={() => setCallFilter('missed')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  callFilter === 'missed'
                    ? 'bg-rose-600 text-white'
                    : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                Missed ({callHistory.filter((c) => c.direction === 'missed').length})
              </button>
            </div>

            {filteredCalls.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                {callFilter === 'missed' ? 'No missed calls.' : 'No call history yet.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                {filteredCalls.map((call) => {
                  const DirIcon =
                    call.direction === 'missed'
                      ? PhoneMissed
                      : call.direction === 'incoming'
                        ? PhoneIncoming
                        : PhoneOutgoing;
                  return (
                    <div
                      key={call.id}
                      className="flex items-center justify-between gap-3 px-4 py-3.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: call.avatarColor }}
                        >
                          {getInitials(call.contactName)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {call.contactName}
                          </p>
                          <p
                            className={`flex items-center gap-1 text-xs ${
                              call.direction === 'missed'
                                ? 'text-rose-500'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            <DirIcon className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="capitalize">{call.direction}</span> ·{' '}
                            {formatCallDuration(call.duration)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => startCall(call.contactId, call.type)}
                        aria-label={`Call ${call.contactName} back`}
                        className="rounded-xl bg-[#14B8A6]/15 p-2 text-[#0D9488] hover:bg-[#14B8A6] hover:text-[#0F172A] dark:text-[#5EEAD4]"
                      >
                        {call.type === 'video' ? (
                          <Video className="h-4 w-4" />
                        ) : (
                          <Phone className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* BROADCAST LISTS */}
        {tab === 'broadcasts' && (
          <div className="space-y-4">
            <form
              onSubmit={handleCreateBroadcast}
              className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                New Broadcast List
              </h2>
              {contacts.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Add contacts first to send a broadcast message.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  <input
                    type="text"
                    value={bcName}
                    onChange={(e) => setBcName(e.target.value)}
                    placeholder="List name (e.g., Launch Crew)"
                    aria-label="Broadcast list name"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {contacts.map((c) => {
                      const picked = bcSelected.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            setBcSelected((prev) =>
                              picked ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                            )
                          }
                          className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                            picked
                              ? 'bg-[#1E3A8A] text-white'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {c.name.split(' ')[0]}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={bcMsg}
                      onChange={(e) => setBcMsg(e.target.value)}
                      placeholder="Optional first message to send now…"
                      aria-label="Initial broadcast message"
                      className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={!bcName.trim() || bcSelected.length === 0}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#14B8A6] px-4 py-2 text-xs font-semibold text-[#0F172A] disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Save
                    </button>
                  </div>
                </div>
              )}
            </form>

            {broadcasts.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No broadcast lists yet.
              </p>
            ) : (
              <div className="space-y-3">
                {broadcasts.map((bc) => (
                  <div
                    key={bc.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {bc.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {bc.recipientIds.length} recipients
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        sendBroadcastMessage(bc.recipientIds, `Quick update from ${bc.name}!`)
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#1E3A8A]/10 px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] hover:bg-[#1E3A8A] hover:text-white dark:bg-slate-800 dark:text-[#5EEAD4]"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      Ping List
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* + ADD CONTACT MODAL */}
      {addOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add contact"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-[#14B8A6]" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Add Contact
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                aria-label="Close add contact modal"
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Live User Search */}
            <div className="space-y-3">
              <label htmlFor="vela-user-search" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Search registered Vela users
              </label>
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="vela-user-search"
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Type @handle, name, email, or phone…"
                  autoFocus
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-[#14B8A6] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                {searching && (
                  <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#14B8A6]" />
                )}
              </div>

              {searchError && (
                <p className="flex items-center gap-1.5 text-xs text-rose-500">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {searchError}
                </p>
              )}

              <div className="max-h-56 overflow-y-auto space-y-2">
                {searchInput.trim() && !searching && searchResults.length === 0 && (
                  <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                    No users found matching &ldquo;{searchInput.trim()}&rdquo;.
                  </p>
                )}

                {searchResults.map((user) => {
                  const busy = busyUserId === user.id;
                  return (
                    <div
                      key={user.id}
                      className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <div className="relative shrink-0">
                          <div
                            className="flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold text-white"
                            style={{ backgroundColor: user.avatarColor || '#0D9488' }}
                          >
                            {getInitials(user.displayName)}
                          </div>
                          <span
                            className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-slate-950 ${
                              user.online ? 'bg-emerald-400' : 'bg-slate-400'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {user.displayName}
                          </p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {user.handle}
                            {user.bio ? ` · ${user.bio}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {user.relation === 'contact' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setAddOpen(false);
                              openDirectChat(user.id);
                            }}
                            className="rounded-full bg-[#1E3A8A] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#172554]"
                          >
                            Message
                          </button>
                        ) : user.relation === 'outgoing' ? (
                          <span className="rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                            Pending
                          </span>
                        ) : user.relation === 'incoming' ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleSendRequestFromSearch(user)}
                            className="rounded-full bg-[#14B8A6] px-3 py-1.5 text-[11px] font-semibold text-[#0F172A] hover:bg-[#5EEAD4] disabled:opacity-60"
                          >
                            Accept
                          </button>
                        ) : user.relation === 'blocked' ? (
                          <span className="rounded-full bg-rose-500/15 px-3 py-1 text-[11px] font-semibold text-rose-500">
                            Blocked
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleSendRequestFromSearch(user)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#14B8A6] px-3 py-1.5 text-[11px] font-semibold text-[#0F172A] hover:bg-[#5EEAD4] disabled:opacity-60"
                          >
                            {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <UserPlus className="h-3 w-3" />}
                            Send Request
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Divider */}
            <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
              <form onSubmit={handleAddByQr} className="space-y-2.5">
                <label htmlFor="vela-direct-qr" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Add by QR Code
                </label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Paste a friend&apos;s <code className="font-mono text-[#14B8A6]">VELA:USER:...</code> code to connect immediately.
                </p>
                <div className="flex gap-2">
                  <input
                    id="vela-direct-qr"
                    type="text"
                    value={directQrInput}
                    onChange={(e) => setDirectQrInput(e.target.value)}
                    placeholder="VELA:USER:..."
                    className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#14B8A6] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={directQrLoading}
                    className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#172554] disabled:opacity-60"
                  >
                    {directQrLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    Add
                  </button>
                </div>
                {directQrError && (
                  <p className="text-xs text-rose-500">{directQrError}</p>
                )}
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MY QR & APPROVE WEB LOGIN MODAL */}
      {qrModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="My QR code and device linking"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="h-5 w-5 text-[#14B8A6]" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  My QR &amp; Device Link
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                aria-label="Close QR modal"
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Personal User QR */}
            <div className="flex flex-col items-center text-center space-y-3">
              <MiniQrSvg
                payload={me.qrCode || `VELA:USER:${me.id}`}
                label={`QR code for ${me.name}`}
              />
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{me.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{me.handle}</p>
              </div>
              <div className="w-full flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 dark:bg-slate-950">
                <code className="flex-1 min-w-0 truncate text-left font-mono text-[11px] text-slate-700 dark:text-[#5EEAD4]">
                  {me.qrCode || `VELA:USER:${me.id}`}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopyText(me.qrCode || `VELA:USER:${me.id}`, 'QR code')}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#14B8A6] px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:bg-[#5EEAD4]"
                >
                  <Copy className="h-3 w-3" />
                  Copy
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleCopyText(inviteLink, 'Invite link')}
                className="text-xs font-medium text-[#0D9488] hover:underline dark:text-[#5EEAD4]"
              >
                Copy invite link: {inviteLink}
              </button>
            </div>

            {/* Approve Login QR for another device */}
            <form
              onSubmit={handleApproveLoginQr}
              className="border-t border-slate-200 pt-4 dark:border-slate-800 space-y-2.5"
            >
              <div className="flex items-center gap-2">
                <Laptop className="h-4 w-4 text-[#1E3A8A] dark:text-[#5EEAD4]" />
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  Link New Device (Approve Login QR)
                </h4>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Open Vela on another browser → <strong>Link QR</strong> → copy the{' '}
                <code className="font-mono text-[#14B8A6]">VELA:LINK:...</code> code and paste it here to authorize that session.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={approveQrInput}
                  onChange={(e) => setApproveQrInput(e.target.value)}
                  placeholder="VELA:LINK:..."
                  aria-label="Login QR code to approve"
                  className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#14B8A6] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={approveLoading}
                  className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-[#14B8A6] px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#5EEAD4] disabled:opacity-60"
                >
                  {approveLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  Approve
                </button>
              </div>
              {approveFeedback && (
                <p
                  className={`flex items-start gap-1.5 text-xs ${
                    approveFeedback.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
                  }`}
                >
                  {approveFeedback.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  )}
                  <span>{approveFeedback.text}</span>
                </p>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default ContactsView;

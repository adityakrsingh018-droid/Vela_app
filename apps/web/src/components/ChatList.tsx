import React, { useMemo, useState } from 'react';
import {
  Archive,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  CheckSquare,
  Clock,
  Eraser,
  FolderPlus,
  Loader2,
  Megaphone,
  MoreHorizontal,
  Pin,
  Search,
  Sparkles,
  Square,
  Star,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { Chat, ChatFolder, useVelaStore } from '../store/useVelaStore';
import { BrandLogo } from './BrandLogo';

interface ChatListProps {
  statusStrip?: React.ReactNode;
}

const FOLDERS: { id: ChatFolder; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'groups', label: 'Groups' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'archived', label: 'Archived' },
  { id: 'muted', label: 'Muted' },
  { id: 'ai', label: 'AI' },
];

function formatShortTime(iso: string) {
  const date = new Date(iso);
  const diffMins = Math.floor((Date.now() - date.getTime()) / 60_000);
  if (diffMins < 1) return 'Now';
  if (diffMins < 60) return `${diffMins}m`;
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) return `${diffHrs}h`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const ChatList: React.FC<ChatListProps> = ({ statusStrip }) => {
  const {
    chats,
    contacts,
    me,
    searchQuery,
    setSearchQuery,
    activeFolder,
    setActiveFolder,
    activeListFilter,
    setActiveListFilter,
    activeLabelFilter,
    setActiveLabelFilter,
    chatListGroups,
    createChatListGroup,
    toggleChatInList,
    addChatLabel,
    removeChatLabel,
    toggleFavoriteChat,
    toggleMuteChat,
    setUnreadReminder,
    clearChatHistory,
    deleteChat,
    bulkUpdateChats,
    createGroupChat,
    selectedChatId,
    selectChat,
    showArchived,
    setShowArchived,
    typingChats,
    sendBroadcastMessage,
    togglePinChat,
    toggleArchiveChat,
    setAiDemoMode,
    showToast,
  } = useVelaStore();

  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [broadcastText, setBroadcastText] = useState('');

  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupMembers, setNewGroupMembers] = useState<string[]>([]);

  const [manageMode, setManageMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [showOrgFilters, setShowOrgFilters] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [menuChatId, setMenuChatId] = useState<string | null>(null);
  const [labelInputChatId, setLabelInputChatId] = useState<string | null>(null);
  const [labelInputText, setLabelInputText] = useState('');

  const [aiSearchLoading, setAiSearchLoading] = useState(false);
  const [aiSearchResult, setAiSearchResult] = useState<{
    summary: string;
    suggestions: string[];
    demoMode: boolean;
  } | null>(null);

  const archivedCount = useMemo(() => chats.filter((c) => c.archived).length, [chats]);

  const allLabels = useMemo(() => {
    const set = new Set<string>();
    chats.forEach((c) => (c.labels || []).forEach((l) => set.add(l)));
    return Array.from(set);
  }, [chats]);

  const contactById = useMemo(() => {
    const map = new Map<string, (typeof contacts)[number]>();
    contacts.forEach((c) => map.set(c.id, c));
    return map;
  }, [contacts]);

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chats
      .filter((c) => {
        if (activeFolder === 'archived' || showArchived) return c.archived;
        return !c.archived;
      })
      .filter((c) => {
        if (activeFolder === 'unread') return c.unreadCount > 0;
        if (activeFolder === 'groups')
          return c.type === 'group' || c.type === 'community';
        if (activeFolder === 'favorites') return Boolean(c.favorite);
        if (activeFolder === 'muted') return c.muted;
        if (activeFolder === 'ai') return c.type === 'ai';
        return true;
      })
      .filter((c) => {
        if (!activeListFilter) return true;
        const list = chatListGroups.find((g) => g.id === activeListFilter);
        return list ? list.chatIds.includes(c.id) : true;
      })
      .filter((c) => {
        if (!activeLabelFilter) return true;
        return (c.labels || []).includes(activeLabelFilter);
      })
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.lastMessage.toLowerCase().includes(q) ||
          (c.labels || []).some((l) => l.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return new Date(b.lastMessageTime).getTime() - new Date(a.lastMessageTime).getTime();
      });
  }, [
    chats,
    searchQuery,
    activeFolder,
    showArchived,
    activeListFilter,
    activeLabelFilter,
    chatListGroups,
  ]);

  const handleBroadcastSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastText.trim() || selectedRecipients.length === 0) return;
    sendBroadcastMessage(selectedRecipients, broadcastText.trim());
    setBroadcastText('');
    setSelectedRecipients([]);
    setBroadcastOpen(false);
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim() || newGroupMembers.length === 0) return;
    createGroupChat(newGroupName.trim(), newGroupMembers);
    setNewGroupName('');
    setNewGroupMembers([]);
    setGroupModalOpen(false);
  };

  const handleAiSearch = async () => {
    const q = searchQuery.trim() || 'launch updates';
    setAiSearchLoading(true);
    const res = await api.aiSearch(q);
    setAiDemoMode(res.demoMode);
    setAiSearchResult({ ...res.data, demoMode: res.demoMode });
    setAiSearchLoading(false);
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const runBulk = (
    action: 'archive' | 'unarchive' | 'mute' | 'unmute' | 'read' | 'delete'
  ) => {
    if (selectedIds.length === 0) return;
    bulkUpdateChats(selectedIds, action);
    setSelectedIds([]);
    if (action === 'delete' || action === 'archive') {
      setManageMode(false);
    }
  };

  const getPeerPresence = (chat: Chat) => {
    if (chat.type !== 'direct') return null;
    const peerId = chat.participants.find((id) => id !== me.id);
    if (!peerId) return null;
    return contactById.get(peerId) || null;
  };

  return (
    <section
      aria-label="Chats list"
      className="flex flex-col h-full w-full md:w-[340px] lg:w-[372px] shrink-0 bg-white dark:bg-[#0F172A] border-r border-slate-200 dark:border-white/10"
    >
      {/* Header */}
      <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-white/5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="md:hidden">
            <BrandLogo size={28} />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
            {activeFolder === 'archived' || showArchived ? 'Archived' : 'Chats'}
          </h1>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setManageMode((v) => !v);
              setSelectedIds([]);
            }}
            aria-label="Toggle manage mode"
            title="Manage chats"
            className={`px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
              manageMode
                ? 'bg-[#14B8A6]/20 text-[#0D9488] dark:text-[#5EEAD4]'
                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {manageMode ? 'Done' : 'Manage'}
          </button>

          <button
            type="button"
            onClick={() => setGroupModalOpen(true)}
            aria-label="Create group chat"
            title="New group"
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Users className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setBroadcastOpen(true)}
            aria-label="New broadcast message"
            title="Broadcast to multiple contacts"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium bg-[#1E3A8A]/10 text-[#1E3A8A] dark:bg-[#14B8A6]/15 dark:text-[#5EEAD4] hover:bg-[#1E3A8A]/20 dark:hover:bg-[#14B8A6]/25 transition-colors"
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Broadcast</span>
          </button>
        </div>
      </div>

      {/* Status / Stories Strip */}
      {statusStrip && (
        <div className="border-b border-slate-100 dark:border-white/5">{statusStrip}</div>
      )}

      {/* Search + AI Smart Search */}
      <div className="px-3 pt-2.5 pb-2 space-y-2">
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chats…"
              aria-label="Search chats"
              className="w-full pl-9 pr-7 py-2 rounded-xl text-sm bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 border border-transparent focus:border-[#14B8A6]/60 focus:bg-white dark:focus:bg-slate-800 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setAiSearchResult(null);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => void handleAiSearch()}
            aria-label="AI Smart Search"
            title="AI Smart Search"
            className="p-2 rounded-xl bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#5EEAD4] hover:bg-[#14B8A6]/25 transition-colors shrink-0"
          >
            {aiSearchLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowOrgFilters((v) => !v)}
            aria-label="Toggle custom lists and labels"
            title="Custom lists & labels"
            className={`p-2 rounded-xl transition-colors shrink-0 ${
              showOrgFilters || activeListFilter || activeLabelFilter
                ? 'bg-[#1E3A8A]/15 text-[#1E3A8A] dark:bg-[#1E3A8A]/50 dark:text-[#93C5FD]'
                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Tag className="w-4 h-4" />
          </button>
        </div>

        {/* AI Smart Search Results Card */}
        {aiSearchResult && (
          <div className="p-2.5 rounded-xl bg-gradient-to-br from-[#1E3A8A]/10 to-[#14B8A6]/10 border border-[#14B8A6]/30 text-xs animate-vela-in">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1 font-semibold text-[#0D9488] dark:text-[#5EEAD4]">
                <Sparkles className="w-3 h-3" />
                <span>AI Search</span>
                {aiSearchResult.demoMode && (
                  <span className="text-[9px] px-1 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300">
                    demo
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setAiSearchResult(null)}
                aria-label="Dismiss AI search"
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <p className="text-slate-700 dark:text-slate-200 mt-1">{aiSearchResult.summary}</p>
            <div className="flex flex-wrap gap-1 mt-1.5">
              {aiSearchResult.suggestions.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => {
                    const clean = sug.replace(/.*"(.*)".*/, '$1');
                    setSearchQuery(clean);
                  }}
                  className="px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-900/70 text-[10px] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-[#14B8A6]"
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Folder Chips */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
          role="tablist"
          aria-label="Chat folders"
        >
          {FOLDERS.map((folder) => {
            const active =
              activeFolder === folder.id ||
              (folder.id === 'archived' && showArchived);
            return (
              <button
                key={folder.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setShowArchived(folder.id === 'archived');
                  setActiveFolder(folder.id);
                }}
                className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-all inline-flex items-center gap-1 ${
                  active
                    ? 'bg-[#1E3A8A] text-white dark:bg-[#14B8A6] dark:text-[#0F172A] shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {folder.id === 'ai' && <Sparkles className="w-3 h-3" />}
                {folder.id === 'favorites' && <Star className="w-3 h-3" />}
                <span>{folder.label}</span>
                {folder.id === 'archived' && archivedCount > 0 && (
                  <span className="text-[10px] opacity-80">({archivedCount})</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Collapsible Custom Lists & Labels Drawer */}
        {showOrgFilters && (
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-white/10 space-y-2 animate-vela-in">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Custom Lists
              </p>
              <div className="flex flex-wrap gap-1">
                {chatListGroups.map((list) => {
                  const active = activeListFilter === list.id;
                  return (
                    <button
                      key={list.id}
                      type="button"
                      onClick={() => setActiveListFilter(active ? null : list.id)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors ${
                        active
                          ? 'bg-[#14B8A6] text-[#0F172A] border-[#14B8A6]'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      {list.name} ({list.chatIds.length})
                    </button>
                  );
                })}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newListName.trim()) return;
                  createChatListGroup(newListName.trim());
                  setNewListName('');
                }}
                className="flex items-center gap-1 mt-1.5"
              >
                <input
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  placeholder="New list name..."
                  className="flex-1 min-w-0 px-2 py-1 rounded-lg text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10"
                />
                <button
                  type="submit"
                  aria-label="Create custom list"
                  className="px-2 py-1 rounded-lg text-[11px] font-medium bg-[#1E3A8A] text-white dark:bg-[#14B8A6] dark:text-[#0F172A] inline-flex items-center gap-0.5"
                >
                  <FolderPlus className="w-3 h-3" />
                  Add
                </button>
              </form>
            </div>

            {allLabels.length > 0 && (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Labels
                </p>
                <div className="flex flex-wrap gap-1">
                  {allLabels.map((lbl) => {
                    const active = activeLabelFilter === lbl;
                    return (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setActiveLabelFilter(active ? null : lbl)}
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors ${
                          active
                            ? 'bg-[#1E3A8A] text-white border-[#1E3A8A] dark:bg-[#14B8A6] dark:text-[#0F172A] dark:border-[#14B8A6]'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        #{lbl}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bulk Manage Action Bar */}
      {manageMode && (
        <div className="px-3 py-2 bg-[#1E3A8A]/10 dark:bg-[#14B8A6]/10 border-y border-[#14B8A6]/25 flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() =>
              setSelectedIds(
                selectedIds.length === filteredChats.length
                  ? []
                  : filteredChats.map((c) => c.id)
              )
            }
            className="font-medium text-[#1E3A8A] dark:text-[#5EEAD4]"
          >
            {selectedIds.length === filteredChats.length && filteredChats.length > 0
              ? 'Clear'
              : 'All'}{' '}
            ({selectedIds.length})
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => runBulk('read')}
              title="Mark read"
              className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-200 disabled:opacity-40"
            >
              <CheckCheck className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => runBulk('mute')}
              title="Mute selected"
              className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-200 disabled:opacity-40"
            >
              <BellOff className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => runBulk(activeFolder === 'archived' || showArchived ? 'unarchive' : 'archive')}
              title="Archive / Unarchive"
              className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-200 disabled:opacity-40"
            >
              <Archive className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => runBulk('delete')}
              title="Delete selected"
              className="p-1.5 rounded-lg bg-rose-500/15 text-rose-500 disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Chat Rows */}
      <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-0.5">
        {filteredChats.length === 0 ? (
          <div className="text-center py-12 px-6 text-slate-400">
            <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
            {chats.length === 0 ? (
              <>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  No chats yet
                </p>
                <p className="text-xs mt-1">
                  No chats yet — go to Contacts to add a friend or create a group!
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-medium">No conversations found</p>
                <p className="text-xs mt-1">Try switching folders or clearing your filters.</p>
              </>
            )}
          </div>
        ) : (
          filteredChats.map((chat) => {
            const isSelected = Boolean(selectedChatId && selectedChatId === chat.id);
            const isChecked = selectedIds.includes(chat.id);
            const typingWho = typingChats[chat.id];
            const peer = getPeerPresence(chat);
            const initials = chat.name
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();

            return (
              <div
                key={chat.id}
                data-active={isSelected && !manageMode ? 'true' : 'false'}
                className={`group relative rounded-2xl transition-all ${
                  isSelected && !manageMode
                    ? 'bg-[#1E3A8A]/10 dark:bg-[#1E3A8A]/40 ring-1 ring-[#1E3A8A]/25 dark:ring-[#14B8A6]/45'
                    : isChecked
                      ? 'bg-[#14B8A6]/10 ring-1 ring-[#14B8A6]/40'
                      : 'bg-transparent dark:bg-transparent hover:bg-slate-100/80 dark:hover:bg-slate-800/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (manageMode) toggleSelectId(chat.id);
                    else selectChat(chat.id);
                  }}
                  className="w-full flex items-center gap-3 p-2.5 text-left"
                >
                  {manageMode && (
                    <span className="text-[#14B8A6] shrink-0">
                      {isChecked ? (
                        <CheckSquare className="w-4 h-4" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400" />
                      )}
                    </span>
                  )}

                  {/* Avatar */}
                  <div className="relative shrink-0">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center text-sm font-bold text-white shadow-sm"
                      style={{ backgroundColor: chat.avatarColor }}
                    >
                      {chat.type === 'ai' ? <Sparkles className="w-5 h-5" /> : initials}
                    </div>
                    {chat.type === 'direct' && (
                      <span
                        title={peer?.online ? 'Online' : `Last seen ${peer?.lastSeen || 'recently'}`}
                        className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-[#0F172A] ${
                          peer?.online ? 'bg-emerald-400' : 'bg-slate-400'
                        }`}
                      />
                    )}
                    {chat.disappearingTimer && (
                      <span
                        title="Disappearing messages on"
                        className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#0F172A] text-[#5EEAD4] flex items-center justify-center border border-[#14B8A6]/40"
                      >
                        <Clock className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>

                  {/* Text */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white truncate flex items-center gap-1">
                        {chat.name}
                        {chat.type === 'ai' && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[#14B8A6]/20 text-[#0D9488] dark:text-[#5EEAD4]">
                            AI
                          </span>
                        )}
                        {chat.favorite && (
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                        )}
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {formatShortTime(chat.lastMessageTime)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p
                        className={`text-xs truncate ${
                          typingWho
                            ? 'text-[#14B8A6] font-medium'
                            : chat.draft
                              ? 'text-amber-600 dark:text-amber-400 font-medium'
                              : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {typingWho
                          ? `${typingWho} is typing...`
                          : chat.draft
                            ? `Draft: ${chat.draft}`
                            : chat.lastMessage}
                      </p>

                      <div className="flex items-center gap-1 shrink-0">
                        {chat.unreadReminderAt && (
                          <span title="Unread reminder set">
                            <Bell className="w-3 h-3 text-amber-500" />
                          </span>
                        )}
                        {chat.pinned && <Pin className="w-3 h-3 text-slate-400" />}
                        {chat.muted && <BellOff className="w-3 h-3 text-slate-400" />}
                        {chat.unreadCount > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#14B8A6] text-[#0F172A] text-[10px] font-bold flex items-center justify-center">
                            {chat.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>

                    {(chat.labels || []).length > 0 && (
                      <div className="flex items-center gap-1 mt-1">
                        {(chat.labels || []).slice(0, 2).map((lbl) => (
                          <span
                            key={lbl}
                            className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          >
                            #{lbl}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </button>

                {/* Hover Quick Actions */}
                {!manageMode && (
                  <div className="hidden group-hover:flex absolute right-2 bottom-1.5 gap-0.5 bg-white/95 dark:bg-slate-900/95 rounded-lg p-0.5 shadow border border-slate-200 dark:border-white/10">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePinChat(chat.id);
                      }}
                      aria-label={chat.pinned ? 'Unpin chat' : 'Pin chat'}
                      title={chat.pinned ? 'Unpin' : 'Pin'}
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300"
                    >
                      <Pin className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavoriteChat(chat.id);
                      }}
                      aria-label="Toggle favorite chat"
                      title={chat.favorite ? 'Unfavorite' : 'Favorite'}
                      className={`p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 ${
                        chat.favorite ? 'text-amber-500' : 'text-slate-500 dark:text-slate-300'
                      }`}
                    >
                      <Star className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleArchiveChat(chat.id);
                      }}
                      aria-label={chat.archived ? 'Unarchive chat' : 'Archive chat'}
                      title={chat.archived ? 'Unarchive' : 'Archive'}
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300"
                    >
                      <Archive className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuChatId((id) => (id === chat.id ? null : chat.id));
                      }}
                      aria-label="More chat actions"
                      title="More"
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300"
                    >
                      <MoreHorizontal className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {/* Context Popover */}
                {menuChatId === chat.id && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-2 top-10 z-30 w-48 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/15 shadow-xl p-1.5 text-xs space-y-0.5 animate-vela-in"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        toggleMuteChat(chat.id);
                        setMenuChatId(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <BellOff className="w-3.5 h-3.5" />
                      {chat.muted ? 'Unmute' : 'Mute notifications'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUnreadReminder(
                          chat.id,
                          chat.unreadReminderAt ? null : new Date(Date.now() + 3600_000).toISOString()
                        );
                        showToast(chat.unreadReminderAt ? 'Reminder cleared' : 'Reminder set for 1h');
                        setMenuChatId(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      {chat.unreadReminderAt ? 'Clear reminder' : 'Remind me in 1h'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLabelInputChatId(chat.id);
                        setMenuChatId(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <Tag className="w-3.5 h-3.5" />
                      Manage labels
                    </button>
                    {chatListGroups.length > 0 && (
                      <div className="px-2.5 py-1 border-t border-slate-100 dark:border-white/10">
                        <p className="text-[10px] text-slate-400 mb-1">Add to list</p>
                        <div className="flex flex-wrap gap-1">
                          {chatListGroups.map((l) => {
                            const inside = l.chatIds.includes(chat.id);
                            return (
                              <button
                                key={l.id}
                                type="button"
                                onClick={() => toggleChatInList(l.id, chat.id)}
                                className={`px-1.5 py-0.5 rounded text-[10px] border ${
                                  inside
                                    ? 'bg-[#14B8A6]/20 border-[#14B8A6] text-[#0D9488] dark:text-[#5EEAD4]'
                                    : 'border-slate-200 dark:border-white/10 text-slate-500'
                                }`}
                              >
                                {l.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        clearChatHistory(chat.id);
                        setMenuChatId(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-600 dark:text-amber-400"
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      Clear chat history
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteChat(chat.id);
                        setMenuChatId(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete chat
                    </button>
                  </div>
                )}

                {/* Inline Label Editor */}
                {labelInputChatId === chat.id && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mx-2 mb-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 space-y-1.5 text-xs"
                  >
                    <div className="flex flex-wrap gap-1">
                      {(chat.labels || []).map((l) => (
                        <span
                          key={l}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#5EEAD4]"
                        >
                          #{l}
                          <button
                            type="button"
                            onClick={() => removeChatLabel(chat.id, l)}
                            aria-label={`Remove label ${l}`}
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!labelInputText.trim()) return;
                        addChatLabel(chat.id, labelInputText.trim());
                        setLabelInputText('');
                      }}
                      className="flex gap-1"
                    >
                      <input
                        value={labelInputText}
                        onChange={(e) => setLabelInputText(e.target.value)}
                        placeholder="Add label..."
                        className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10"
                      />
                      <button
                        type="submit"
                        className="px-2 py-1 rounded-lg bg-[#14B8A6] text-[#0F172A] font-medium"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={() => setLabelInputChatId(null)}
                        className="px-2 py-1 rounded-lg text-slate-400 hover:text-white"
                      >
                        Done
                      </button>
                    </form>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Broadcast Modal */}
      {broadcastOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Send broadcast message"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setBroadcastOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleBroadcastSubmit}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden animate-vela-in"
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-[#14B8A6]" />
                <h2 className="font-semibold text-base text-slate-900 dark:text-white">
                  New Broadcast
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setBroadcastOpen(false)}
                aria-label="Close broadcast modal"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                  Select recipients ({selectedRecipients.length})
                </p>
                {contacts.filter((c) => !c.isAI && c.id !== me.id).length === 0 ? (
                  <p className="text-xs text-slate-400 py-3 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10">
                    No contacts yet — add friends in Contacts to send a broadcast.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {contacts
                      .filter((c) => !c.isAI && c.id !== me.id)
                      .map((c) => {
                        const chosen = selectedRecipients.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() =>
                              setSelectedRecipients((prev) =>
                                chosen ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                              )
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                              chosen
                                ? 'bg-[#14B8A6]/15 border-[#14B8A6] text-[#0D9488] dark:text-[#5EEAD4]'
                                : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {chosen && <Check className="w-3 h-3" />}
                            {c.name}
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="broadcast-msg"
                  className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
                >
                  Message
                </label>
                <textarea
                  id="broadcast-msg"
                  rows={3}
                  value={broadcastText}
                  onChange={(e) => setBroadcastText(e.target.value)}
                  placeholder="Write an announcement sent individually to each recipient..."
                  className="w-full rounded-xl p-3 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBroadcastOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!broadcastText.trim() || selectedRecipients.length === 0}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#1E3A8A] dark:bg-[#14B8A6] text-white dark:text-[#0F172A] disabled:opacity-50 hover:opacity-95 transition-opacity"
                >
                  Send Broadcast
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* New Group Modal */}
      {groupModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create group chat"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setGroupModalOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateGroup}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden animate-vela-in"
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#14B8A6]" />
                <h2 className="font-semibold text-base text-slate-900 dark:text-white">
                  Create Group
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setGroupModalOpen(false)}
                aria-label="Close create group modal"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Group name
                </label>
                <input
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="e.g., Weekend Hike Crew"
                  className="w-full rounded-xl px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                  Members ({newGroupMembers.length})
                </p>
                {contacts.filter((c) => !c.isAI && c.id !== me.id).length === 0 ? (
                  <p className="text-xs text-slate-400 py-3 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10">
                    No contacts yet — add friends in Contacts first to start a group.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {contacts
                      .filter((c) => !c.isAI && c.id !== me.id)
                      .map((c) => {
                        const chosen = newGroupMembers.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() =>
                              setNewGroupMembers((prev) =>
                                chosen ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                              )
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                              chosen
                                ? 'bg-[#14B8A6]/15 border-[#14B8A6] text-[#0D9488] dark:text-[#5EEAD4]'
                                : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {chosen && <Check className="w-3 h-3" />}
                            {c.name}
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setGroupModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newGroupName.trim() || newGroupMembers.length === 0}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#1E3A8A] dark:bg-[#14B8A6] text-white dark:text-[#0F172A] disabled:opacity-50"
                >
                  Create Group
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};

export default ChatList;

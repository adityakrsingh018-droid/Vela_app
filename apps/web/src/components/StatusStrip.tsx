import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Globe,
  Image as ImageIcon,
  Lock,
  Plus,
  Send,
  Shield,
  Sparkles,
  Type,
  Users,
  Video,
  X,
} from 'lucide-react';
import { MomentPrivacy, StatusItem, useVelaStore } from '../store/useVelaStore';

const STATUS_GRADIENTS = [
  { label: 'Midnight Teal', value: 'from-[#1E3A8A] via-[#172554] to-[#0D9488]' },
  { label: 'Ocean Mint', value: 'from-[#0F172A] via-[#0E7490] to-[#14B8A6]' },
  { label: 'Deep Indigo', value: 'from-[#312E81] via-[#1E3A8A] to-[#0284C7]' },
  { label: 'Sunset Slate', value: 'from-[#1E293B] via-[#7C2D12] to-[#0D9488]' },
  { label: 'Emerald Night', value: 'from-[#064E3B] via-[#0F172A] to-[#14B8A6]' },
];

const QUICK_REACTIONS = ['❤️', '🔥', '😂', '👏', '✨', '🚀'];

const PRIVACY_OPTIONS: { value: MomentPrivacy; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: 'public', label: 'Public', icon: Globe },
  { value: 'friends', label: 'Contacts', icon: Users },
  { value: 'close', label: 'Close Friends', icon: Sparkles },
  { value: 'only_me', label: 'Only Me', icon: Lock },
];

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function relativeTime(iso: string): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffH = Math.floor(diffMin / 60);
  return `${diffH}h ago`;
}

function expiresInLabel(iso: string): string {
  const diffMs = new Date(iso).getTime() - Date.now();
  if (diffMs <= 0) return 'Expired';
  const diffH = Math.ceil(diffMs / 3_600_000);
  if (diffH >= 1) return `${diffH}h left`;
  return `${Math.max(1, Math.ceil(diffMs / 60_000))}m left`;
}

function privacyLabel(p?: MomentPrivacy): string {
  const found = PRIVACY_OPTIONS.find((opt) => opt.value === p);
  return found ? found.label : 'Contacts';
}

export function StatusStrip() {
  const statuses = useVelaStore((s) => s.statuses);
  const addStatus = useVelaStore((s) => s.addStatus);
  const markStatusViewed = useVelaStore((s) => s.markStatusViewed);
  const reactStatus = useVelaStore((s) => s.reactStatus);
  const replyStatus = useVelaStore((s) => s.replyStatus);
  const showToast = useVelaStore((s) => s.showToast);

  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [mediaType, setMediaType] = useState<NonNullable<StatusItem['mediaType']>>('text');
  const [privacy, setPrivacy] = useState<MomentPrivacy>('friends');
  const [bgGradient, setBgGradient] = useState(STATUS_GRADIENTS[0].value);
  const [floatingEmoji, setFloatingEmoji] = useState<string | null>(null);

  const activeStatus = viewerIndex !== null ? statuses[viewerIndex] : null;

  const activeStatusId = viewerIndex !== null ? statuses[viewerIndex]?.id : null;

  useEffect(() => {
    if (!activeStatusId) {
      setProgress(0);
      return;
    }
    markStatusViewed(activeStatusId);
    setProgress(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStatusId]);

  useEffect(() => {
    if (viewerIndex === null || paused || !statuses[viewerIndex]) return;
    const step = 100 / 60; // ~6 seconds per story
    const id = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 100) {
          if (viewerIndex < statuses.length - 1) {
            setViewerIndex(viewerIndex + 1);
          } else {
            setViewerIndex(null);
          }
          return 0;
        }
        return prev + step;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [viewerIndex, paused, statuses.length, statuses]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setViewerIndex(null);
        setComposerOpen(false);
      } else if (viewerIndex !== null && e.key === 'ArrowRight') {
        setViewerIndex((i) => (i !== null && i < statuses.length - 1 ? i + 1 : null));
      } else if (viewerIndex !== null && e.key === 'ArrowLeft') {
        setViewerIndex((i) => (i !== null && i > 0 ? i - 1 : 0));
      } else if (viewerIndex !== null && e.key === ' ') {
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewerIndex, statuses.length]);

  const handleReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStatus || !replyText.trim()) return;
    replyStatus(activeStatus.id, replyText.trim());
    setReplyText('');
    showToast(`Replied to ${activeStatus.userName}'s status`);
  };

  const handleReact = (emoji: string) => {
    if (!activeStatus) return;
    reactStatus(activeStatus.id, emoji);
    setFloatingEmoji(emoji);
    window.setTimeout(() => setFloatingEmoji(null), 900);
  };

  const handleCreateStatus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusText.trim()) return;
    addStatus(statusText.trim(), bgGradient, mediaType, privacy);
    const chosenPrivacy = privacy;
    const chosenType = mediaType;
    setStatusText('');
    setMediaType('text');
    setPrivacy('friends');
    setComposerOpen(false);
    showToast(`24h ${chosenType} status published (${privacyLabel(chosenPrivacy)})`);
  };

  return (
    <section
      aria-label="24-hour status updates"
      className="border-b border-slate-200/80 bg-white/80 px-3 py-2.5 dark:border-slate-800/80 dark:bg-vela-deep/80"
    >
      <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
        {/* Add Status */}
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          aria-label="Add a new 24-hour status"
          className="flex flex-shrink-0 flex-col items-center gap-1.5 group"
        >
          <div className="relative flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed border-vela-teal/70 bg-vela-teal/10 text-vela-teal transition group-hover:scale-105 group-hover:bg-vela-teal/20">
            <Plus className="h-5 w-5" />
          </div>
          <span className="max-w-[58px] truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
            Add Status
          </span>
        </button>

        {/* Status Rings */}
        {statuses.length === 0 && (
          <p className="text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap pr-2">
            No active statuses yet — share a 24h update!
          </p>
        )}
        {statuses.map((st, idx) => (
          <button
            key={st.id}
            type="button"
            onClick={() => {
              setPaused(false);
              setViewerIndex(idx);
            }}
            aria-label={`View ${st.mediaType || 'text'} status from ${st.userName}`}
            className="flex flex-shrink-0 flex-col items-center gap-1.5 group"
          >
            <div
              className={`relative rounded-full p-[2.5px] transition group-hover:scale-105 ${
                st.viewed
                  ? 'bg-slate-300 dark:bg-slate-700'
                  : 'bg-gradient-to-tr from-vela-midnight via-vela-teal to-emerald-400'
              }`}
            >
              <div
                className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white text-xs font-bold text-white dark:border-vela-deep"
                style={{ backgroundColor: st.avatarColor }}
              >
                {getInitials(st.userName)}
              </div>
              {st.mediaType === 'video' && (
                <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-vela-teal text-vela-deep ring-1 ring-white dark:ring-vela-deep">
                  <Video className="h-2.5 w-2.5" />
                </span>
              )}
              {st.mediaType === 'photo' && (
                <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-vela-midnight text-white ring-1 ring-white dark:ring-vela-deep">
                  <Camera className="h-2.5 w-2.5" />
                </span>
              )}
            </div>
            <span className="max-w-[60px] truncate text-[11px] font-medium text-slate-700 dark:text-slate-200">
              {st.userName.split(' ')[0]}
            </span>
          </button>
        ))}
      </div>

      {/* Status Viewer Modal (portaled to body so backdrop-blur never traps position:fixed) */}
      {activeStatus && viewerIndex !== null && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Status viewer: ${activeStatus.userName}`}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/90 p-3 backdrop-blur-md"
        >
          <div
            onMouseDown={() => setPaused(true)}
            onMouseUp={() => setPaused(false)}
            onMouseLeave={() => setPaused(false)}
            className={`relative flex h-[min(660px,92vh)] w-full max-w-sm flex-col overflow-hidden rounded-3xl bg-gradient-to-br ${activeStatus.bgGradient} p-5 text-white shadow-2xl`}
          >
            {/* Progress Bars */}
            <div className="flex gap-1">
              {statuses.map((s, i) => (
                <div key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
                  <div
                    className="h-full bg-white transition-all duration-100"
                    style={{
                      width:
                        i < viewerIndex ? '100%' : i === viewerIndex ? `${progress}%` : '0%',
                    }}
                  />
                </div>
              ))}
            </div>

            {/* Header */}
            <div className="mt-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold ring-2 ring-white/40"
                  style={{ backgroundColor: activeStatus.avatarColor }}
                >
                  {getInitials(activeStatus.userName)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold leading-tight">{activeStatus.userName}</p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-white/80">
                    <span>{relativeTime(activeStatus.timestamp)}</span>
                    <span>•</span>
                    <span>{expiresInLabel(activeStatus.expiresAt)}</span>
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-black/25 px-1.5 py-0.5 text-[10px]">
                      <Shield className="h-2.5 w-2.5" />
                      {privacyLabel(activeStatus.privacy)}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewerIndex(null)}
                aria-label="Close status viewer"
                className="rounded-full bg-black/25 p-1.5 text-white hover:bg-black/40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Story Body */}
            <div className="relative flex flex-1 flex-col items-center justify-center px-6 text-center">
              {viewerIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setViewerIndex(viewerIndex - 1)}
                  aria-label="Previous status"
                  className="absolute left-0 rounded-full bg-black/20 p-2 text-white hover:bg-black/40"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}

              {activeStatus.mediaType === 'video' && (
                <div className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1 text-xs font-semibold backdrop-blur">
                  <Video className="h-3.5 w-3.5 text-vela-teal-light animate-pulse" />
                  Video Story • {paused ? 'Paused' : 'Playing'}
                </div>
              )}
              {activeStatus.mediaType === 'photo' && (
                <div className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1 text-xs font-semibold backdrop-blur">
                  <ImageIcon className="h-3.5 w-3.5 text-vela-teal-light" />
                  Photo Story
                </div>
              )}

              <p className="text-xl font-semibold leading-relaxed drop-shadow-sm">
                {activeStatus.text}
              </p>

              {floatingEmoji && (
                <div className="pointer-events-none absolute text-6xl animate-bounce">
                  {floatingEmoji}
                </div>
              )}

              {viewerIndex < statuses.length - 1 && (
                <button
                  type="button"
                  onClick={() => setViewerIndex(viewerIndex + 1)}
                  aria-label="Next status"
                  className="absolute right-0 rounded-full bg-black/20 p-2 text-white hover:bg-black/40"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>

            {/* Reactions tally */}
            {activeStatus.reactions && Object.keys(activeStatus.reactions).length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {Object.entries(activeStatus.reactions).map(([emoji, count]) => (
                  <span
                    key={emoji}
                    className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2 py-0.5 text-[11px] font-medium backdrop-blur"
                  >
                    {emoji} {count}
                  </span>
                ))}
              </div>
            )}

            {/* Quick Reaction Strip */}
            <div className="mb-2.5 flex items-center justify-between gap-1 rounded-full bg-black/25 px-2.5 py-1.5 backdrop-blur">
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleReact(emoji)}
                  aria-label={`React with ${emoji}`}
                  className="rounded-full p-1 text-lg transition hover:scale-125"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* Existing replies */}
            {activeStatus.replies.length > 0 && (
              <div className="mb-2.5 max-h-20 space-y-1 overflow-y-auto">
                {activeStatus.replies.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl bg-black/25 px-3 py-1.5 text-xs text-white/95 backdrop-blur"
                  >
                    <span className="font-semibold">{r.senderName}: </span>
                    {r.text}
                  </div>
                ))}
              </div>
            )}

            {/* Reply box */}
            <form onSubmit={handleReply} className="flex items-center gap-2">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                onFocus={() => setPaused(true)}
                onBlur={() => setPaused(false)}
                placeholder={`Reply to ${activeStatus.userName.split(' ')[0]}…`}
                aria-label="Reply to status"
                className="flex-1 rounded-full border border-white/25 bg-black/25 px-4 py-2 text-xs text-white placeholder-white/60 backdrop-blur focus:border-vela-teal-light focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Send status reply"
                className="rounded-full bg-vela-teal p-2 text-vela-deep transition hover:bg-vela-teal-light"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Add Status Composer Modal (portaled to body) */}
      {composerOpen && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create 24-hour status"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-vela-slate">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Add 24h Status
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Expires automatically after 24 hours
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="Close status composer"
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateStatus} className="mt-4 space-y-4">
              {/* Media Type Selector */}
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'text', label: 'Text', icon: Type },
                    { id: 'photo', label: 'Photo', icon: ImageIcon },
                    { id: 'video', label: 'Video', icon: Video },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMediaType(id)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      mediaType === id
                        ? 'border-vela-teal bg-vela-teal/15 text-vela-teal-dark dark:text-vela-teal-light'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>

              <div
                className={`relative flex h-44 flex-col items-center justify-center rounded-2xl bg-gradient-to-br ${bgGradient} p-5`}
              >
                {mediaType !== 'text' && (
                  <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
                    {mediaType === 'photo' ? <Camera className="h-3 w-3" /> : <Video className="h-3 w-3" />}
                    {mediaType === 'photo' ? 'Photo Frame Preview' : '15s Video Clip Preview'}
                  </span>
                )}
                <textarea
                  value={statusText}
                  onChange={(e) => setStatusText(e.target.value)}
                  placeholder="Share a quick moment or update…"
                  maxLength={180}
                  aria-label="Status message text"
                  className="w-full resize-none bg-transparent text-center text-lg font-semibold text-white placeholder-white/60 focus:outline-none"
                  rows={3}
                />
              </div>

              {/* Gradients */}
              <div className="flex items-center gap-2">
                {STATUS_GRADIENTS.map((g) => (
                  <button
                    key={g.label}
                    type="button"
                    onClick={() => setBgGradient(g.value)}
                    aria-label={`Choose ${g.label} background`}
                    className={`h-7 flex-1 rounded-xl bg-gradient-to-r ${g.value} transition ${
                      bgGradient === g.value
                        ? 'ring-2 ring-vela-teal ring-offset-2 dark:ring-offset-vela-slate'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>

              {/* Privacy Audience Picker */}
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Audience Privacy
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {PRIVACY_OPTIONS.map(({ value, label, icon: Icon }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setPrivacy(value)}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-medium transition ${
                        privacy === value
                          ? 'border-vela-teal bg-vela-teal/15 text-vela-teal-dark dark:text-vela-teal-light'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!statusText.trim()}
                  className="rounded-xl bg-vela-midnight px-5 py-2 text-sm font-semibold text-white transition hover:bg-vela-navy disabled:opacity-50"
                >
                  Publish Status
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </section>
  );
}

export default StatusStrip;

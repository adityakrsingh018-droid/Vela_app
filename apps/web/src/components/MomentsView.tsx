import React, { useState } from 'react';
import {
  BadgeCheck,
  Eye,
  Film,
  Flag,
  Globe,
  Heart,
  Image as ImageIcon,
  Lock,
  MapPin,
  MessageCircle,
  Radio,
  Repeat2,
  Send,
  Share2,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { MomentPost, useVelaStore } from '../store/useVelaStore';
import { api } from '../lib/api';
import { ShortVideoView } from './ShortVideoView';

type SocialSubTab = 'moments' | 'videos' | 'live';

const PHOTO_GRADIENTS = [
  { label: 'Harbor', value: 'from-[#1E3A8A] via-[#0E7490] to-[#14B8A6]' },
  { label: 'Twilight', value: 'from-[#0F172A] via-[#312E81] to-[#1E3A8A]' },
  { label: 'Sage', value: 'from-[#065F46] via-[#0D9488] to-[#5EEAD4]' },
  { label: 'Horizon', value: 'from-[#1E293B] via-[#334155] to-[#0D9488]' },
];

const CATEGORIES = ['All', 'Travel', 'Design', 'Lifestyle', 'Tech', 'General'];

const EMOJI_REACTIONS = ['❤️', '🚀', '✨', '😂', '👏'];

function formatTime(iso: string): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (diffMin < 60) return `${diffMin}m`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH}h`;
  return `${Math.floor(diffH / 24)}d`;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

const PRIVACY_META: Record<
  MomentPost['privacy'],
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  public: { label: 'Public', icon: Globe },
  friends: { label: 'Contacts', icon: Users },
  close: { label: 'Close Friends', icon: Sparkles },
  only_me: { label: 'Only Me', icon: Lock },
};

export function MomentsView() {
  const me = useVelaStore((s) => s.me);
  const moments = useVelaStore((s) => s.moments);
  const liveRooms = useVelaStore((s) => s.liveRooms);
  const creators = useVelaStore((s) => s.creators);
  const addMoment = useVelaStore((s) => s.addMoment);
  const toggleLikeMoment = useVelaStore((s) => s.toggleLikeMoment);
  const reactMoment = useVelaStore((s) => s.reactMoment);
  const repostMoment = useVelaStore((s) => s.repostMoment);
  const shareMoment = useVelaStore((s) => s.shareMoment);
  const addMomentComment = useVelaStore((s) => s.addMomentComment);
  const toggleFollowCreator = useVelaStore((s) => s.toggleFollowCreator);
  const submitReport = useVelaStore((s) => s.submitReport);
  const setAiDemoMode = useVelaStore((s) => s.setAiDemoMode);
  const showToast = useVelaStore((s) => s.showToast);

  const [subTab, setSubTab] = useState<SocialSubTab>('moments');
  const [composerOpen, setComposerOpen] = useState(false);
  const [text, setText] = useState('');
  const [mediaType, setMediaType] = useState<NonNullable<MomentPost['mediaType']>>('photo');
  const [location, setLocation] = useState('');
  const [hashtagsInput, setHashtagsInput] = useState('');
  const [category, setCategory] = useState('General');
  const [privacy, setPrivacy] = useState<MomentPost['privacy']>('friends');
  const [selectedGradient, setSelectedGradient] = useState<string | null>(PHOTO_GRADIENTS[0].value);
  const [aiCaptionLoading, setAiCaptionLoading] = useState(false);
  const [aiCaptionUsed, setAiCaptionUsed] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [joinedLiveId, setJoinedLiveId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<{ id: string; label: string } | null>(null);
  const [reportReason, setReportReason] = useState('Spam or misleading');
  const [reportDetails, setReportDetails] = useState('');

  const allHashtags = Array.from(
    new Set(moments.flatMap((m) => m.hashtags || []))
  ).slice(0, 10);

  const filteredMoments = moments.filter((m) => {
    const matchCat = activeCategory === 'All' || (m.category || 'General') === activeCategory;
    const matchTag = !activeTag || (m.hashtags || []).includes(activeTag);
    return matchCat && matchTag;
  });

  const totalLikes = moments.reduce((sum, m) => sum + m.likes.length, 0);
  const totalComments = moments.reduce((sum, m) => sum + m.comments.length, 0);
  const totalShares = moments.reduce((sum, m) => sum + (m.shares || 0) + (m.reposts || 0), 0);

  const handleAiCaption = async () => {
    setAiCaptionLoading(true);
    try {
      const res = await api.aiCaption(text || location || 'coastal evening walk with friends');
      setText(res.data);
      setAiCaptionUsed(true);
      setAiDemoMode(res.demoMode);
      showToast(res.demoMode ? 'AI Caption added (demo mode)' : 'Gemini AI Caption added');
    } finally {
      setAiCaptionLoading(false);
    }
  };

  const handlePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const parsedTags = hashtagsInput
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith('#') ? t : `#${t}`));
    addMoment({
      text: text.trim(),
      mediaType,
      location: location.trim() || undefined,
      hashtags: parsedTags,
      category,
      privacy,
      imageGradient: mediaType === 'text' ? undefined : selectedGradient || undefined,
      aiCaptionUsed,
    });
    setText('');
    setLocation('');
    setHashtagsInput('');
    setAiCaptionUsed(false);
    setComposerOpen(false);
    showToast('Published to Moments');
  };

  const handleComment = (e: React.FormEvent, momentId: string) => {
    e.preventDefault();
    const draft = (commentDrafts[momentId] || '').trim();
    if (!draft) return;
    addMomentComment(momentId, draft);
    setCommentDrafts((prev) => ({ ...prev, [momentId]: '' }));
  };

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    submitReport({
      targetType: 'moment',
      targetId: reportTarget.id,
      targetLabel: reportTarget.label,
      reason: reportReason,
      details: reportDetails.trim() || undefined,
    });
    setReportTarget(null);
    setReportDetails('');
  };

  const joinedRoom = liveRooms.find((r) => r.id === joinedLiveId);

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-slate-50 dark:bg-vela-deep">
      {/* Sticky Social Hub Sub-Tabs */}
      <div className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 px-4 py-2.5 backdrop-blur-md dark:border-slate-800 dark:bg-vela-deep/90">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <div role="tablist" aria-label="Social hub sections" className="flex items-center gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800/80 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'moments', label: 'Moments Feed', icon: Sparkles },
                { id: 'videos', label: 'Short Videos', icon: Film },
                { id: 'live', label: 'Live & Creators', icon: Radio },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const isSelected = subTab === id;
              return (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  onClick={() => setSubTab(id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'bg-[#1E3A8A] text-white shadow-sm dark:bg-[#14B8A6] dark:text-[#0F172A]'
                      : 'bg-transparent text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                  <span className="sm:hidden">{label.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>

          {subTab === 'moments' && (
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              aria-label="Create a new Moment post"
              className="inline-flex items-center gap-1.5 rounded-full bg-vela-teal px-3.5 py-1.5 text-xs font-semibold text-vela-deep shadow transition hover:bg-vela-teal-light"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Post
            </button>
          )}
        </div>
      </div>

      {/* SHORT VIDEOS SUB-TAB */}
      {subTab === 'videos' && <ShortVideoView />}

      {/* LIVE & CREATORS SUB-TAB */}
      {subTab === 'live' && (
        <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-5 pb-24">
          {/* Live Stream Rooms */}
          <section aria-label="Live stream rooms">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Radio className="h-4 w-4 text-rose-500 animate-pulse" />
                Live Now
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {liveRooms.length} active rooms
              </span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {liveRooms.map((room) => (
                <article
                  key={room.id}
                  className="group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-vela-slate"
                >
                  <div className={`relative h-32 bg-gradient-to-br ${room.gradient} p-3 text-white`}>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                        <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                        Live
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-semibold backdrop-blur">
                        <Eye className="h-3 w-3" />
                        {room.viewers}
                      </span>
                    </div>
                    <span className="absolute bottom-2.5 left-3 rounded-full bg-black/30 px-2 py-0.5 text-[10px] font-medium backdrop-blur">
                      {room.category}
                    </span>
                  </div>
                  <div className="p-3.5">
                    <h3 className="line-clamp-2 text-sm font-semibold text-slate-900 dark:text-white">
                      {room.title}
                    </h3>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                          style={{ backgroundColor: room.avatarColor }}
                        >
                          {getInitials(room.hostName)}
                        </span>
                        <span className="truncate text-xs text-slate-600 dark:text-slate-300">
                          {room.hostName}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setJoinedLiveId(room.id)}
                        className="rounded-full bg-vela-midnight px-3 py-1 text-[11px] font-semibold text-white hover:bg-vela-navy dark:bg-vela-teal dark:text-vela-deep"
                      >
                        Join
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Creator Discovery Profiles */}
          <section aria-label="Discover creators">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <TrendingUp className="h-4 w-4 text-vela-teal" />
              Discover Creators
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {creators.map((c) => (
                <article
                  key={c.id}
                  className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-vela-slate"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl text-sm font-bold text-white shadow"
                        style={{ backgroundColor: c.avatarColor }}
                      >
                        {getInitials(c.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {c.name}
                          </h3>
                          {c.verified && (
                            <BadgeCheck className="h-4 w-4 flex-shrink-0 text-vela-teal" />
                          )}
                        </div>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {c.handle} • {c.category}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFollowCreator(c.id)}
                      className={`inline-flex flex-shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                        c.following
                          ? 'border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                          : 'bg-vela-teal text-vela-deep hover:bg-vela-teal-light'
                      }`}
                    >
                      {c.following ? (
                        <>
                          <UserCheck className="h-3.5 w-3.5" />
                          Following
                        </>
                      ) : (
                        <>
                          <UserPlus className="h-3.5 w-3.5" />
                          Follow
                        </>
                      )}
                    </button>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {c.bio}
                  </p>
                  <div className="mt-3 flex items-center gap-4 border-t border-slate-100 pt-2.5 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <span>{c.followers.toLocaleString()} followers</span>
                    <span className="text-vela-teal-dark dark:text-vela-teal-light">Public Channel</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* MOMENTS FEED SUB-TAB */}
      {subTab === 'moments' && (
        <div className="mx-auto w-full max-w-3xl pb-24">
          {/* Cover Header */}
          <div
            className={`relative h-44 w-full bg-gradient-to-br ${me.coverColor} md:rounded-b-3xl shadow-md`}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent md:rounded-b-3xl" />
            <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-4">
              <div className="flex items-end gap-3.5">
                <div
                  className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-white/80 text-xl font-bold text-white shadow-xl"
                  style={{ backgroundColor: me.avatarColor }}
                >
                  {me.avatar ? (
                    <img
                      src={me.avatar}
                      alt={me.name}
                      className="h-full w-full rounded-2xl object-cover"
                    />
                  ) : (
                    getInitials(me.name)
                  )}
                </div>
                <div className="pb-1 text-white">
                  <h1 className="text-xl font-bold tracking-tight">{me.name}</h1>
                  <p className="text-xs text-vela-teal-light">{me.mood || me.handle}</p>
                </div>
              </div>

              {/* Creator Engagement Stats */}
              <div className="flex items-center gap-3 rounded-2xl bg-black/35 px-3.5 py-2 text-white backdrop-blur">
                <div className="text-center">
                  <p className="text-sm font-bold leading-none">{totalLikes}</p>
                  <p className="mt-0.5 text-[10px] text-white/75">Likes</p>
                </div>
                <div className="h-6 w-px bg-white/20" />
                <div className="text-center">
                  <p className="text-sm font-bold leading-none">{totalComments}</p>
                  <p className="mt-0.5 text-[10px] text-white/75">Comments</p>
                </div>
                <div className="h-6 w-px bg-white/20" />
                <div className="text-center">
                  <p className="text-sm font-bold leading-none">{totalShares}</p>
                  <p className="mt-0.5 text-[10px] text-white/75">Shares</p>
                </div>
              </div>
            </div>
          </div>

          {/* Categories & Hashtags Filter */}
          <div className="mt-4 space-y-2 px-4">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`flex-shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                    activeCategory === cat
                      ? 'bg-vela-midnight text-white dark:bg-vela-teal dark:text-vela-deep'
                      : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80 dark:border-slate-700/80 dark:bg-vela-slate dark:text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            {allHashtags.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {activeTag && (
                  <button
                    type="button"
                    onClick={() => setActiveTag(null)}
                    className="flex-shrink-0 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-medium text-rose-500"
                  >
                    Clear {activeTag} ×
                  </button>
                )}
                {allHashtags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                    className={`flex-shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                      activeTag === tag
                        ? 'bg-vela-teal text-vela-deep'
                        : 'bg-slate-200/70 text-slate-600 hover:bg-slate-300/70 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Inline Composer */}
          {composerOpen && (
            <form
              onSubmit={handlePost}
              aria-label="New Moment composer"
              className="mx-4 mt-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate"
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Share a Moment
                </h2>
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  aria-label="Close Moment composer"
                  className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Media type picker */}
              <div className="mb-3 flex items-center gap-2">
                {(
                  [
                    { id: 'photo', label: 'Photo', icon: ImageIcon },
                    { id: 'video', label: 'Video', icon: Video },
                    { id: 'text', label: 'Text only', icon: Sparkles },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setMediaType(id);
                      if (id === 'text') setSelectedGradient(null);
                      else if (!selectedGradient) setSelectedGradient(PHOTO_GRADIENTS[0].value);
                    }}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition ${
                      mediaType === id
                        ? 'bg-vela-midnight text-white dark:bg-vela-teal dark:text-vela-deep'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    {label}
                  </button>
                ))}
              </div>

              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={3}
                placeholder="What’s happening in your world?"
                aria-label="Moment text"
                className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder-slate-400 focus:border-vela-teal focus:outline-none dark:border-slate-700 dark:bg-vela-deep/60 dark:text-white"
              />

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAiCaption}
                  disabled={aiCaptionLoading}
                  className="inline-flex items-center gap-1.5 rounded-full bg-vela-teal/15 px-3 py-1.5 text-xs font-semibold text-vela-teal-dark transition hover:bg-vela-teal/25 dark:text-vela-teal-light"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {aiCaptionLoading ? 'Thinking…' : 'AI Caption'}
                </button>

                <div className="flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1 text-xs dark:border-slate-700">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Location"
                    aria-label="Moment location"
                    className="w-24 bg-transparent text-slate-700 focus:outline-none dark:text-slate-200"
                  />
                </div>

                <input
                  type="text"
                  value={hashtagsInput}
                  onChange={(e) => setHashtagsInput(e.target.value)}
                  placeholder="#hashtags"
                  aria-label="Moment hashtags"
                  className="w-28 rounded-full border border-slate-200 bg-transparent px-3 py-1 text-xs text-slate-700 focus:border-vela-teal focus:outline-none dark:border-slate-700 dark:text-slate-200"
                />

                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  aria-label="Moment category"
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-vela-deep dark:text-slate-200"
                >
                  {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <select
                  value={privacy}
                  onChange={(e) => setPrivacy(e.target.value as MomentPost['privacy'])}
                  aria-label="Moment privacy"
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 focus:border-vela-teal focus:outline-none dark:border-slate-700 dark:bg-vela-deep dark:text-slate-200"
                >
                  <option value="public">Public</option>
                  <option value="friends">Contacts</option>
                  <option value="close">Close Friends</option>
                  <option value="only_me">Only Me</option>
                </select>
              </div>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                {mediaType !== 'text' ? (
                  <div className="flex items-center gap-2">
                    <ImageIcon className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    {PHOTO_GRADIENTS.map((g) => (
                      <button
                        key={g.label}
                        type="button"
                        onClick={() => setSelectedGradient(g.value)}
                        aria-label={`Select ${g.label} backdrop`}
                        className={`h-6 w-6 rounded-full bg-gradient-to-br ${g.value} ${
                          selectedGradient === g.value
                            ? 'ring-2 ring-vela-teal ring-offset-1 dark:ring-offset-vela-slate'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-400">Text-only post</span>
                )}

                <button
                  type="submit"
                  disabled={!text.trim()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-vela-midnight px-4 py-2 text-xs font-semibold text-white transition hover:bg-vela-navy disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  Post Moment
                </button>
              </div>
            </form>
          )}

          {/* Feed */}
          <div className="mt-4 space-y-4 px-4">
            {filteredMoments.length === 0 && (
              <div className="rounded-3xl border border-dashed border-slate-300 p-10 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No moments match this filter yet.
              </div>
            )}

            {filteredMoments.map((post) => {
              const liked = post.likes.includes(me.id);
              const PrivacyIcon = PRIVACY_META[post.privacy]?.icon || Globe;
              return (
                <article
                  key={post.id}
                  className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm transition dark:border-slate-800 dark:bg-vela-slate"
                >
                  {/* Author Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                        style={{ backgroundColor: post.avatarColor }}
                      >
                        {getInitials(post.authorName)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {post.authorName}
                          </h3>
                          <span className="text-xs text-slate-400">{formatTime(post.timestamp)}</span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {post.location && (
                            <span className="inline-flex items-center gap-0.5">
                              <MapPin className="h-3 w-3" aria-hidden="true" />
                              {post.location}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            <PrivacyIcon className="h-2.5 w-2.5" aria-hidden="true" />
                            {PRIVACY_META[post.privacy]?.label || 'Contacts'}
                          </span>
                          {post.aiCaptionUsed && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-vela-teal/15 px-2 py-0.5 font-medium text-vela-teal-dark dark:text-vela-teal-light">
                              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                              AI Caption
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setReportTarget({ id: post.id, label: post.text.slice(0, 48) })}
                      aria-label="Report moment"
                      className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-500 dark:hover:bg-slate-800"
                    >
                      <Flag className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Body */}
                  <p className="mt-3 text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                    {post.text}
                  </p>

                  {/* Hashtags */}
                  {post.hashtags && post.hashtags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {post.hashtags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setActiveTag(tag)}
                          className="text-xs font-medium text-vela-teal-dark hover:underline dark:text-vela-teal-light"
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Media card */}
                  {post.imageUrl ? (
                    <img
                      src={post.imageUrl}
                      alt={`Moment by ${post.authorName}`}
                      className="mt-3 max-h-80 w-full rounded-2xl object-cover"
                    />
                  ) : post.imageGradient ? (
                    <div
                      className={`mt-3 flex h-44 items-end justify-between rounded-2xl bg-gradient-to-br ${post.imageGradient} p-4 text-white/95`}
                    >
                      <span className="rounded-full bg-black/25 px-3 py-1 text-[11px] font-medium backdrop-blur">
                        {post.location || 'Vela Moment'}
                      </span>
                      {post.mediaType === 'video' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-black/35 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">
                          <Video className="h-3 w-3 text-vela-teal-light" />
                          Video
                        </span>
                      )}
                    </div>
                  ) : null}

                  {/* Emoji reaction tally */}
                  {post.reactions && Object.keys(post.reactions).length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {Object.entries(post.reactions).map(([emoji, count]) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => reactMoment(post.id, emoji)}
                          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-vela-teal dark:border-slate-700 dark:bg-vela-deep/60 dark:text-slate-200"
                        >
                          {emoji} {count}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => toggleLikeMoment(post.id)}
                        aria-label={liked ? 'Unlike moment' : 'Like moment'}
                        className={`inline-flex items-center gap-1.5 text-xs font-medium transition ${
                          liked
                            ? 'text-rose-500'
                            : 'text-slate-500 hover:text-rose-500 dark:text-slate-400'
                        }`}
                      >
                        <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
                        <span>{post.likes.length}</span>
                      </button>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        <span>{post.comments.length}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => repostMoment(post.id)}
                        aria-label="Repost moment"
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-vela-teal dark:text-slate-400"
                      >
                        <Repeat2 className="h-4 w-4" />
                        <span>{post.reposts || 0}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => shareMoment(post.id)}
                        aria-label="Share moment"
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-vela-teal dark:text-slate-400"
                      >
                        <Share2 className="h-4 w-4" />
                        <span>{post.shares || 0}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-0.5">
                      {EMOJI_REACTIONS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => reactMoment(post.id, emoji)}
                          aria-label={`React with ${emoji}`}
                          className="rounded-full p-1 text-sm transition hover:scale-125 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Comments */}
                  {post.comments.length > 0 && (
                    <div className="mt-3 space-y-1.5 rounded-2xl bg-slate-50 p-3 dark:bg-vela-deep/60">
                      {post.comments.map((c) => (
                        <div key={c.id} className="text-xs text-slate-700 dark:text-slate-200">
                          <span className="font-semibold text-vela-midnight dark:text-vela-teal-light">
                            {c.authorName}:{' '}
                          </span>
                          {c.text}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Inline Comment Form */}
                  <form onSubmit={(e) => handleComment(e, post.id)} className="mt-3 flex gap-2">
                    <input
                      type="text"
                      value={commentDrafts[post.id] || ''}
                      onChange={(e) =>
                        setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      placeholder="Write a comment…"
                      aria-label={`Comment on ${post.authorName}'s moment`}
                      className="flex-1 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-vela-teal focus:outline-none dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                    />
                    <button
                      type="submit"
                      aria-label="Post comment"
                      className="rounded-full bg-vela-midnight px-3 py-1.5 text-xs font-medium text-white transition hover:bg-vela-navy"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Live Stream Viewer Modal */}
      {joinedRoom && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Live stream: ${joinedRoom.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md"
        >
          <div className={`relative flex h-[min(580px,88vh)] w-full max-w-md flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br ${joinedRoom.gradient} p-5 text-white shadow-2xl`}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold ring-2 ring-white/40"
                  style={{ backgroundColor: joinedRoom.avatarColor }}
                >
                  {getInitials(joinedRoom.hostName)}
                </span>
                <div>
                  <p className="text-sm font-bold leading-tight">{joinedRoom.hostName}</p>
                  <p className="flex items-center gap-1.5 text-[11px] text-white/80">
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-bold uppercase">
                      Live
                    </span>
                    <Eye className="h-3 w-3" /> {joinedRoom.viewers + 1} watching
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setJoinedLiveId(null)}
                aria-label="Leave live stream"
                className="rounded-full bg-black/30 p-1.5 hover:bg-black/50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-auto text-center">
              <Radio className="mx-auto mb-3 h-10 w-10 text-vela-teal-light animate-pulse" />
              <h3 className="text-xl font-bold">{joinedRoom.title}</h3>
              <p className="mt-1 text-xs text-white/80">
                Simulated live broadcast room ({joinedRoom.category})
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-2xl bg-black/30 p-3 backdrop-blur">
              <span className="text-xs text-white/85">Send quick cheer</span>
              <div className="flex gap-1">
                {['❤️', '🔥', '👏', '✨'].map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => showToast(`Sent ${emoji} to ${joinedRoom.hostName}`)}
                    className="rounded-full bg-white/15 px-2 py-1 text-sm hover:bg-white/25"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Report Moment Modal */}
      {reportTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Report moment"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleSubmitReport}
            className="w-full max-w-sm space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-vela-slate"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Report Post
              </h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                aria-label="Close report modal"
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              “{reportTarget.label}”
            </p>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              aria-label="Report reason"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
            >
              <option>Spam or misleading</option>
              <option>Harassment or hate speech</option>
              <option>Inappropriate content</option>
              <option>Privacy concern</option>
              <option>Other</option>
            </select>
            <textarea
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              rows={2}
              placeholder="Optional details…"
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="rounded-xl px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default MomentsView;

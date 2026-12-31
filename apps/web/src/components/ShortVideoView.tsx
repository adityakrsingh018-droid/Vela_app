import React, { useState } from 'react';
import {
  BadgeCheck,
  ChevronDown,
  ChevronUp,
  Flag,
  Heart,
  MessageCircle,
  Play,
  Repeat2,
  Send,
  Share2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useVelaStore } from '../store/useVelaStore';

const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2] as const;

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function ShortVideoView() {
  const me = useVelaStore((s) => s.me);
  const shortVideos = useVelaStore((s) => s.shortVideos);
  const creators = useVelaStore((s) => s.creators);
  const toggleLikeShortVideo = useVelaStore((s) => s.toggleLikeShortVideo);
  const addShortVideoComment = useVelaStore((s) => s.addShortVideoComment);
  const shareShortVideo = useVelaStore((s) => s.shareShortVideo);
  const repostShortVideo = useVelaStore((s) => s.repostShortVideo);
  const toggleFollowCreator = useVelaStore((s) => s.toggleFollowCreator);
  const submitReport = useVelaStore((s) => s.submitReport);
  const showToast = useVelaStore((s) => s.showToast);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Inappropriate content');
  const [reportDetails, setReportDetails] = useState('');

  const allTags = [
    'All',
    ...Array.from(new Set(shortVideos.flatMap((v) => v.hashtags))).slice(0, 8),
  ];

  const filtered =
    selectedTag === 'All'
      ? shortVideos
      : shortVideos.filter((v) => v.hashtags.includes(selectedTag));

  const safeIndex = filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : 0;
  const video = filtered[safeIndex];
  const creator = video
    ? creators.find(
        (c) =>
          c.handle === video.creatorHandle ||
          c.name.toLowerCase() === video.creatorName.toLowerCase()
      )
    : undefined;
  const liked = video ? video.likes.includes(me.id) : false;

  const handleComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!video || !commentText.trim()) return;
    addShortVideoComment(video.id, commentText.trim());
    setCommentText('');
    showToast('Comment posted');
  };

  const handleReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!video) return;
    submitReport({
      targetType: 'video',
      targetId: video.id,
      targetLabel: video.title,
      reason: reportReason,
      details: reportDetails.trim() || undefined,
    });
    setReportDetails('');
    setReportOpen(false);
  };

  const cycleSpeed = () => {
    const idx = PLAYBACK_SPEEDS.indexOf(speed as (typeof PLAYBACK_SPEEDS)[number]);
    const next = PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
    setSpeed(next);
    showToast(`Playback speed set to ${next}x`);
  };

  if (!video) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        No short videos match this hashtag yet.
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col items-center gap-4 px-3 py-4 pb-24">
      {/* Hashtag Filter Strip */}
      <div className="flex w-full max-w-md items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {allTags.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => {
              setSelectedTag(tag);
              setActiveIndex(0);
            }}
            className={`flex-shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
              selectedTag === tag
                ? 'bg-vela-teal text-vela-deep'
                : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-vela-slate dark:text-slate-300 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70'
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      {/* Vertical Reel Stage */}
      <div className="relative flex w-full max-w-md flex-1 min-h-[540px] max-h-[680px] flex-col justify-between overflow-hidden rounded-3xl shadow-2xl border border-white/10">
        {/* Simulated video backdrop */}
        <div
          onClick={() => setIsPlaying((p) => !p)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === ' ' || e.key === 'Enter') setIsPlaying((p) => !p);
          }}
          aria-label={isPlaying ? 'Pause short video' : 'Play short video'}
          className={`absolute inset-0 bg-gradient-to-br ${video.gradient} cursor-pointer transition`}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-slate-950/35" />
          {/* Subtle animated shimmer ring */}
          {isPlaying && (
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <div className="h-44 w-44 rounded-full border border-white/15 bg-white/5 backdrop-blur-[1px] animate-pulse" />
            </div>
          )}
          {!isPlaying && (
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/50 p-4 text-white backdrop-blur">
              <Play className="h-8 w-8 fill-current" />
            </div>
          )}
        </div>

        {/* Top Bar: Speed + Counter + Up/Down Nav */}
        <div className="relative z-10 flex items-center justify-between p-4 text-white">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-black/35 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">
              Channels • {video.views} views
            </span>
            <button
              type="button"
              onClick={cycleSpeed}
              aria-label={`Change playback speed, currently ${speed}x`}
              className="rounded-full bg-black/35 px-2.5 py-1 text-[11px] font-semibold backdrop-blur hover:bg-black/55"
            >
              {speed}x
            </button>
          </div>
          <div className="flex items-center gap-1">
            <span className="mr-1 text-[11px] text-white/80">
              {safeIndex + 1}/{filtered.length}
            </span>
            <button
              type="button"
              disabled={safeIndex === 0}
              onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
              aria-label="Previous short video"
              className="rounded-full bg-black/35 p-1.5 backdrop-blur hover:bg-black/55 disabled:opacity-35"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={safeIndex >= filtered.length - 1}
              onClick={() => setActiveIndex((i) => Math.min(filtered.length - 1, i + 1))}
              aria-label="Next short video"
              className="rounded-full bg-black/35 p-1.5 backdrop-blur hover:bg-black/55 disabled:opacity-35"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Right Side Action Rail */}
        <div className="relative z-10 ml-auto mr-3 flex flex-col items-center gap-3.5 text-white">
          <button
            type="button"
            onClick={() => toggleLikeShortVideo(video.id)}
            aria-label={liked ? 'Unlike short video' : 'Like short video'}
            className="flex flex-col items-center gap-1"
          >
            <span
              className={`flex h-11 w-11 items-center justify-center rounded-full backdrop-blur transition ${
                liked ? 'bg-rose-500 text-white' : 'bg-black/35 hover:bg-black/55'
              }`}
            >
              <Heart className={`h-5 w-5 ${liked ? 'fill-current' : ''}`} />
            </span>
            <span className="text-[11px] font-semibold">{video.likes.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setCommentsOpen(true)}
            aria-label="Open short video comments"
            className="flex flex-col items-center gap-1"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/35 backdrop-blur hover:bg-black/55">
              <MessageCircle className="h-5 w-5" />
            </span>
            <span className="text-[11px] font-semibold">{video.comments.length}</span>
          </button>

          <button
            type="button"
            onClick={() => repostShortVideo(video.id)}
            aria-label="Repost short video"
            className="flex flex-col items-center gap-1"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/35 backdrop-blur hover:bg-black/55">
              <Repeat2 className="h-5 w-5" />
            </span>
            <span className="text-[11px] font-semibold">{video.reposts}</span>
          </button>

          <button
            type="button"
            onClick={() => shareShortVideo(video.id)}
            aria-label="Share short video"
            className="flex flex-col items-center gap-1"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/35 backdrop-blur hover:bg-black/55">
              <Share2 className="h-5 w-5" />
            </span>
            <span className="text-[11px] font-semibold">{video.shares}</span>
          </button>

          <button
            type="button"
            onClick={() => setReportOpen(true)}
            aria-label="Report short video"
            className="flex flex-col items-center gap-1"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/35 backdrop-blur hover:bg-rose-600/80">
              <Flag className="h-4 w-4" />
            </span>
            <span className="text-[10px]">Report</span>
          </button>
        </div>

        {/* Bottom Creator Profile Card & Caption */}
        <div className="relative z-10 p-4 pr-16 text-white">
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-black/30 p-2.5 backdrop-blur-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold ring-2 ring-white/40"
                style={{ backgroundColor: video.avatarColor }}
              >
                {getInitials(video.creatorName)}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <p className="truncate text-sm font-bold">{video.creatorName}</p>
                  {creator?.verified && (
                    <BadgeCheck className="h-4 w-4 flex-shrink-0 text-vela-teal-light" />
                  )}
                </div>
                <p className="truncate text-[11px] text-white/75">
                  {video.creatorHandle}
                  {creator ? ` • ${creator.followers.toLocaleString()} followers` : ''}
                </p>
              </div>
            </div>

            {creator && (
              <button
                type="button"
                onClick={() => toggleFollowCreator(creator.id)}
                className={`inline-flex flex-shrink-0 items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  creator.following
                    ? 'bg-white/20 text-white hover:bg-white/30'
                    : 'bg-vela-teal text-vela-deep hover:bg-vela-teal-light'
                }`}
              >
                {creator.following ? (
                  <>
                    <UserCheck className="h-3 w-3" />
                    Following
                  </>
                ) : (
                  <>
                    <UserPlus className="h-3 w-3" />
                    Follow
                  </>
                )}
              </button>
            )}
          </div>

          <h3 className="mt-2.5 text-base font-bold leading-snug">{video.title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-white/90">{video.caption}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {video.hashtags.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => {
                  setSelectedTag(h);
                  setActiveIndex(0);
                }}
                className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-medium text-vela-teal-light hover:bg-white/25"
              >
                {h}
              </button>
            ))}
            <span className="ml-auto text-[11px] text-white/70">0:{String(video.durationSec).padStart(2, '0')}</span>
          </div>
        </div>

        {/* Simulated Playback Progress Bar */}
        <div className="relative z-10 h-1 w-full bg-white/20">
          <div
            className={`h-full bg-vela-teal-light transition-all ${isPlaying ? 'w-3/5 animate-pulse' : 'w-2/5'}`}
          />
        </div>
      </div>

      {/* Comments Drawer Modal */}
      {commentsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Short video comments"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 sm:items-center sm:p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-vela-slate">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Comments ({video.comments.length})
              </h3>
              <button
                type="button"
                onClick={() => setCommentsOpen(false)}
                aria-label="Close comments"
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-3 max-h-60 space-y-2.5 overflow-y-auto">
              {video.comments.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Be the first to share a thought on this video.
                </p>
              ) : (
                video.comments.map((c) => (
                  <div key={c.id} className="rounded-2xl bg-slate-50 px-3 py-2 text-xs dark:bg-vela-deep/60">
                    <span className="font-semibold text-vela-midnight dark:text-vela-teal-light">
                      {c.authorName}:{' '}
                    </span>
                    <span className="text-slate-700 dark:text-slate-200">{c.text}</span>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleComment} className="flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add a comment…"
                aria-label="Short video comment text"
                className="flex-1 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-vela-teal focus:outline-none dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              />
              <button
                type="submit"
                aria-label="Post short video comment"
                className="rounded-full bg-vela-midnight px-3.5 py-2 text-white hover:bg-vela-navy"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Report short video"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleReport}
            className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-vela-slate space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Report Video
              </h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="Close report modal"
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Reporting: <span className="font-medium text-slate-700 dark:text-slate-200">{video.title}</span>
            </p>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              aria-label="Report reason"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
            >
              <option>Inappropriate content</option>
              <option>Spam or misleading</option>
              <option>Harassment or hate speech</option>
              <option>Copyright concern</option>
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
                onClick={() => setReportOpen(false)}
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

export default ShortVideoView;

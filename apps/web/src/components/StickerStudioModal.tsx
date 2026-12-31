import React, { useEffect, useState } from 'react';
import {
  Camera,
  Check,
  Palette,
  Search,
  Send,
  Smile,
  Sparkles,
  Star,
  UserCircle2,
  Wand2,
  X,
} from 'lucide-react';
import {
  GIF_LIBRARY,
  QUICK_EMOJIS,
  WALLPAPER_PRESETS,
  useVelaStore,
} from '../store/useVelaStore';
import { api } from '../lib/api';

type StudioTab = 'emojis' | 'stickers' | 'packs' | 'create' | 'ai' | 'gifs' | 'themes';

const EXTRA_EMOJIS = [
  '😀', '😁', '😂', '🥰', '😎', '🤩', '🥳', '🤔', '😴', '🤯',
  '👍', '🙌', '👏', '🙏', '💪', '🤝', '🫶', '❤️', '💙', '💚',
  '🔥', '✨', '🌟', '🚀', '🎉', '🎊', '🎯', '💡', '☕', '🍵',
  '🌈', '🌊', '🌸', '🌙', '⚡', '🎧', '🎮', '📸', '🛫', '🏆',
];

const SHAPE_OPTIONS = [
  { id: 'rounded', label: 'Badge' },
  { id: 'circle', label: 'Circle' },
  { id: 'pill', label: 'Bubble' },
] as const;

const BG_SWATCHES = [
  { label: 'Midnight Teal', start: '#1E3A8A', end: '#14B8A6', tw: 'from-[#1E3A8A] to-[#14B8A6]' },
  { label: 'Indigo Glow', start: '#312E81', end: '#6366F1', tw: 'from-[#312E81] to-[#6366F1]' },
  { label: 'Emerald Night', start: '#064E3B', end: '#10B981', tw: 'from-[#064E3B] to-[#10B981]' },
  { label: 'Berry Flame', start: '#9D174D', end: '#F59E0B', tw: 'from-[#9D174D] to-[#F59E0B]' },
];

export function StickerStudioModal() {
  const open = useVelaStore((s) => s.stickerStudioOpen);
  const setOpen = useVelaStore((s) => s.setStickerStudioOpen);
  const selectedChatId = useVelaStore((s) => s.selectedChatId);
  const sendMessage = useVelaStore((s) => s.sendMessage);
  const stickers = useVelaStore((s) => s.stickers);
  const stickerPacks = useVelaStore((s) => s.stickerPacks);
  const favoriteStickerIds = useVelaStore((s) => s.favoriteStickerIds);
  const toggleInstallStickerPack = useVelaStore((s) => s.toggleInstallStickerPack);
  const toggleFavoriteSticker = useVelaStore((s) => s.toggleFavoriteSticker);
  const addCustomSticker = useVelaStore((s) => s.addCustomSticker);
  const globalWallpaper = useVelaStore((s) => s.globalWallpaper);
  const setGlobalWallpaper = useVelaStore((s) => s.setGlobalWallpaper);
  const setChatWallpaper = useVelaStore((s) => s.setChatWallpaper);
  const theme = useVelaStore((s) => s.theme);
  const setTheme = useVelaStore((s) => s.setTheme);
  const updateProfile = useVelaStore((s) => s.updateProfile);
  const setAiDemoMode = useVelaStore((s) => s.setAiDemoMode);
  const showToast = useVelaStore((s) => s.showToast);

  const [tab, setTab] = useState<StudioTab>('stickers');
  const [stickerFilter, setStickerFilter] = useState<'all' | 'favorites' | 'recommended'>('all');
  const [gifQuery, setGifQuery] = useState('');

  // Custom Sticker Creator
  const [customText, setCustomText] = useState('Nice!');
  const [customEmoji, setCustomEmoji] = useState('✨');
  const [customShape, setCustomShape] = useState<'rounded' | 'circle' | 'pill'>('rounded');
  const [customSwatch, setCustomSwatch] = useState(BG_SWATCHES[0]);
  const [customAnimated, setCustomAnimated] = useState(true);
  const [selfieSimActive, setSelfieSimActive] = useState(false);

  // AI Sticker & Avatar generators
  const [aiStickerPrompt, setAiStickerPrompt] = useState('');
  const [aiStickerLoading, setAiStickerLoading] = useState(false);
  const [aiStickerPreview, setAiStickerPreview] = useState<{ label: string; emoji: string; svg: string } | null>(null);

  const [aiAvatarPrompt, setAiAvatarPrompt] = useState('');
  const [aiAvatarLoading, setAiAvatarLoading] = useState(false);
  const [aiAvatarSvg, setAiAvatarSvg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen]);

  if (!open) return null;

  const targetChatId = selectedChatId || 'chat-launch-team';

  const sendEmoji = (emoji: string) => {
    sendMessage(targetChatId, { text: emoji, type: 'text' });
    showToast(`Sent ${emoji}`);
    setOpen(false);
  };

  const sendSticker = (s: { id: string; label: string; emoji: string; bg: string; animated?: boolean; svg?: string }) => {
    sendMessage(targetChatId, {
      text: s.label,
      type: 'sticker',
      sticker: s,
    });
    showToast(`Sent sticker: ${s.label}`);
    setOpen(false);
  };

  const sendGif = (g: { id: string; title: string; bg: string; emoji: string }) => {
    sendMessage(targetChatId, {
      text: g.title,
      type: 'gif',
      gif: g,
    });
    showToast(`Sent GIF: ${g.title}`);
    setOpen(false);
  };

  const buildCustomSvg = (label: string, emoji: string, shape: 'rounded' | 'circle' | 'pill', start: string, end: string) => {
    const safeLabel = label.trim().replace(/[<>&"']/g, '').slice(0, 14) || 'Vela!';
    const shapeEl =
      shape === 'circle'
        ? `<circle cx="80" cy="80" r="70" fill="url(#cg)" stroke="#FFFFFF" stroke-width="5"/>`
        : shape === 'pill'
          ? `<rect x="6" y="28" width="148" height="104" rx="52" fill="url(#cg)" stroke="#FFFFFF" stroke-width="5"/>`
          : `<rect x="10" y="10" width="140" height="140" rx="34" fill="url(#cg)" stroke="#FFFFFF" stroke-width="5"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${start}"/><stop offset="100%" stop-color="${end}"/></linearGradient></defs>${shapeEl}<text x="80" y="82" font-size="50" text-anchor="middle">${emoji}</text><text x="80" y="122" font-size="16" font-family="Inter,sans-serif" font-weight="800" text-anchor="middle" fill="#FFFFFF">${safeLabel}</text></svg>`;
  };

  const customSvg = buildCustomSvg(customText, customEmoji, customShape, customSwatch.start, customSwatch.end);

  const handleSaveCustomSticker = (andSend = false) => {
    const item = addCustomSticker({
      packId: 'pack-custom',
      label: customText.trim() || 'Custom',
      emoji: customEmoji,
      bg: customSwatch.tw,
      animated: customAnimated,
      svg: customSvg,
      category: selfieSimActive ? 'Selfie' : 'Custom',
    });
    if (andSend) {
      sendSticker(item);
    }
  };

  const handleGenerateAiSticker = async () => {
    const prompt = aiStickerPrompt.trim() || 'rocket shipping celebration';
    setAiStickerLoading(true);
    try {
      const res = await api.aiSticker(prompt);
      setAiStickerPreview(res.data);
      setAiDemoMode(res.demoMode);
      showToast(res.demoMode ? 'AI Sticker created (demo mode)' : 'AI Sticker generated!');
    } finally {
      setAiStickerLoading(false);
    }
  };

  const handleGenerateAiAvatar = async () => {
    const prompt = aiAvatarPrompt.trim() || 'minimalist midnight blue teal avatar';
    setAiAvatarLoading(true);
    try {
      const res = await api.aiAvatar(prompt);
      setAiAvatarSvg(res.data.svg);
      setAiDemoMode(res.demoMode);
      showToast(res.demoMode ? 'AI Avatar created (demo mode)' : 'AI Avatar generated!');
    } finally {
      setAiAvatarLoading(false);
    }
  };

  const handleApplyAvatar = () => {
    if (!aiAvatarSvg) return;
    const dataUri = `data:image/svg+xml;utf8,${encodeURIComponent(aiAvatarSvg)}`;
    updateProfile({ avatar: dataUri });
    showToast('Profile avatar updated');
  };

  const handleSaveAvatarAsSticker = () => {
    if (!aiAvatarSvg) return;
    addCustomSticker({
      packId: 'pack-avatar',
      label: 'My Avatar',
      emoji: '🧑',
      bg: 'from-[#1E3A8A] to-[#14B8A6]',
      animated: true,
      svg: aiAvatarSvg,
      category: 'Avatar',
    });
  };

  const filteredStickers = stickers.filter((s) => {
    if (stickerFilter === 'favorites') return favoriteStickerIds.includes(s.id);
    if (stickerFilter === 'recommended') return Boolean(s.animated) || s.category === 'Reactions';
    return true;
  });

  const filteredGifs = GIF_LIBRARY.filter((g) => {
    const q = gifQuery.trim().toLowerCase();
    if (!q) return true;
    return g.title.toLowerCase().includes(q) || g.tag.toLowerCase().includes(q);
  });

  const tabs: { id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'stickers', label: 'Stickers', icon: Sparkles },
    { id: 'emojis', label: 'Emojis', icon: Smile },
    { id: 'packs', label: 'Packs', icon: Star },
    { id: 'create', label: 'Create', icon: Wand2 },
    { id: 'ai', label: 'AI Studio', icon: UserCircle2 },
    { id: 'gifs', label: 'GIFs', icon: Search },
    { id: 'themes', label: 'Themes', icon: Palette },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sticker, Emoji and Personalization Studio"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 sm:p-5 backdrop-blur-sm"
    >
      <div className="flex h-[min(700px,92vh)] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-vela-slate">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-vela-midnight to-vela-teal text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Sticker & Personalization Studio
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Emojis, animated stickers, AI avatars, GIFs & chat themes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close Sticker Studio"
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200/80 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-vela-deep/50">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex flex-shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                tab === id
                  ? 'bg-vela-midnight text-white dark:bg-vela-teal dark:text-vela-deep'
                  : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* STICKERS TAB */}
          {tab === 'stickers' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: 'All Stickers' },
                    { id: 'favorites', label: `Favorites (${favoriteStickerIds.length})` },
                    { id: 'recommended', label: 'Recommended' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStickerFilter(f.id)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                      stickerFilter === f.id
                        ? 'bg-vela-teal text-vela-deep'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredStickers.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">
                  No stickers in this view yet. Star a sticker or create a custom one!
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {filteredStickers.map((st) => {
                    const isFav = favoriteStickerIds.includes(st.id);
                    return (
                      <div
                        key={st.id}
                        className="group relative flex flex-col items-center rounded-2xl border border-slate-200/80 bg-slate-50 p-3 transition hover:border-vela-teal dark:border-slate-700/70 dark:bg-vela-deep/50"
                      >
                        <button
                          type="button"
                          onClick={() => toggleFavoriteSticker(st.id)}
                          aria-label={isFav ? `Unfavorite ${st.label}` : `Favorite ${st.label}`}
                          className={`absolute right-2 top-2 rounded-full p-1 transition ${
                            isFav ? 'text-amber-400' : 'text-slate-400 hover:text-amber-400'
                          }`}
                        >
                          <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => sendSticker(st)}
                          className="flex flex-col items-center gap-2 focus:outline-none"
                        >
                          {st.svg ? (
                            <img
                              src={`data:image/svg+xml;utf8,${encodeURIComponent(st.svg)}`}
                              alt={st.label}
                              className={`h-20 w-20 object-contain ${st.animated ? 'animate-vela-sticker' : ''}`}
                            />
                          ) : (
                            <div
                              className={`flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br ${st.bg} text-4xl shadow-md ${
                                st.animated ? 'animate-vela-sticker' : ''
                              }`}
                            >
                              {st.emoji}
                            </div>
                          )}
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {st.label}
                          </span>
                          {st.animated && (
                            <span className="rounded-full bg-vela-teal/15 px-2 py-0.5 text-[10px] font-medium text-vela-teal-dark dark:text-vela-teal-light">
                              Animated
                            </span>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* EMOJIS TAB */}
          {tab === 'emojis' && (
            <div className="space-y-4">
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Quick Reactions
                </h3>
                <div className="flex flex-wrap gap-2">
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => sendEmoji(em)}
                      className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-2xl transition hover:scale-110 hover:border-vela-teal dark:border-slate-700 dark:bg-vela-deep/60"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Full Emoji Library
                </h3>
                <div className="grid grid-cols-8 gap-2 sm:grid-cols-10">
                  {EXTRA_EMOJIS.map((em, i) => (
                    <button
                      key={`${em}-${i}`}
                      type="button"
                      onClick={() => sendEmoji(em)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-xl transition hover:scale-125 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PACKS TAB */}
          {tab === 'packs' && (
            <div className="space-y-3">
              {stickerPacks.map((pack) => (
                <div
                  key={pack.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-vela-deep/50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-vela-midnight to-vela-teal text-2xl">
                      {pack.previewEmoji}
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {pack.name}
                      </h3>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        by {pack.author} • {pack.description}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleInstallStickerPack(pack.id)}
                    className={`inline-flex flex-shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      pack.installed
                        ? 'border border-vela-teal/40 bg-vela-teal/15 text-vela-teal-dark dark:text-vela-teal-light'
                        : 'bg-vela-midnight text-white hover:bg-vela-navy'
                    }`}
                  >
                    {pack.installed && <Check className="h-3.5 w-3.5" />}
                    {pack.installed ? 'Installed' : 'Install'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* CUSTOM STICKER & SELFIE SIM TAB */}
          {tab === 'create' && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-6 dark:border-slate-700 dark:bg-vela-deep/50">
                <img
                  src={`data:image/svg+xml;utf8,${encodeURIComponent(customSvg)}`}
                  alt="Custom sticker preview"
                  className={`h-36 w-36 drop-shadow-xl ${customAnimated ? 'animate-vela-sticker' : ''}`}
                />
                {selfieSimActive && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-vela-teal/15 px-2.5 py-0.5 text-[11px] font-medium text-vela-teal-dark dark:text-vela-teal-light">
                    <Camera className="h-3 w-3" />
                    Selfie Frame Captured (Sim)
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelfieSimActive(true);
                    setCustomEmoji('🤳');
                    setCustomText('Vela Selfie');
                    showToast('Selfie sticker frame captured (simulated)');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Selfie Camera Sim
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Sticker Caption
                  </label>
                  <input
                    type="text"
                    value={customText}
                    onChange={(e) => setCustomText(e.target.value)}
                    maxLength={14}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Emoji Icon
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {['✨', '🚀', '😎', '💙', '🔥', '☕', '🎉', '😺'].map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setCustomEmoji(em)}
                        className={`rounded-xl px-2 py-1 text-lg ${
                          customEmoji === em ? 'bg-vela-teal/25 ring-1 ring-vela-teal' : 'bg-slate-100 dark:bg-slate-800'
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Shape
                  </label>
                  <div className="flex gap-2">
                    {SHAPE_OPTIONS.map((sh) => (
                      <button
                        key={sh.id}
                        type="button"
                        onClick={() => setCustomShape(sh.id)}
                        className={`flex-1 rounded-xl border py-1.5 text-xs font-medium ${
                          customShape === sh.id
                            ? 'border-vela-teal bg-vela-teal/15 text-vela-teal-dark dark:text-vela-teal-light'
                            : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {sh.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Gradient
                  </label>
                  <div className="flex gap-2">
                    {BG_SWATCHES.map((sw) => (
                      <button
                        key={sw.label}
                        type="button"
                        onClick={() => setCustomSwatch(sw)}
                        aria-label={sw.label}
                        className={`h-7 flex-1 rounded-xl bg-gradient-to-r ${sw.tw} ${
                          customSwatch.label === sw.label ? 'ring-2 ring-vela-teal ring-offset-2 dark:ring-offset-vela-slate' : ''
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={customAnimated}
                    onChange={(e) => setCustomAnimated(e.target.checked)}
                    className="accent-teal-500"
                  />
                  Enable bounce animation
                </label>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleSaveCustomSticker(false)}
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Save to Pack
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveCustomSticker(true)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-vela-midnight px-3 py-2 text-xs font-semibold text-white hover:bg-vela-navy"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Save & Send
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* AI STICKER & AVATAR STUDIO TAB */}
          {tab === 'ai' && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {/* AI Sticker Generator */}
              <div className="space-y-3 rounded-3xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-vela-deep/50">
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                  <Sparkles className="h-4 w-4 text-vela-teal" />
                  AI Sticker Generator
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Uses <code>/api/ai/sticker</code> with graceful SVG fallback.
                </p>
                <input
                  type="text"
                  value={aiStickerPrompt}
                  onChange={(e) => setAiStickerPrompt(e.target.value)}
                  placeholder="e.g. cozy cat with coffee"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-vela-slate dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleGenerateAiSticker}
                  disabled={aiStickerLoading}
                  className="w-full rounded-xl bg-vela-teal py-2 text-xs font-semibold text-vela-deep hover:bg-vela-teal-light disabled:opacity-60"
                >
                  {aiStickerLoading ? 'Generating…' : 'Generate AI Sticker'}
                </button>
                {aiStickerPreview && (
                  <div className="flex flex-col items-center gap-2 pt-2">
                    <img
                      src={`data:image/svg+xml;utf8,${encodeURIComponent(aiStickerPreview.svg)}`}
                      alt={aiStickerPreview.label}
                      className="h-28 w-28 animate-vela-sticker"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          addCustomSticker({
                            packId: 'pack-ai',
                            label: aiStickerPreview.label,
                            emoji: aiStickerPreview.emoji,
                            bg: 'from-[#1E3A8A] to-[#14B8A6]',
                            animated: true,
                            svg: aiStickerPreview.svg,
                            category: 'AI',
                          })
                        }
                        className="rounded-lg border border-slate-300 px-3 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-600 dark:text-slate-200"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          sendSticker({
                            id: `ai-${Date.now()}`,
                            label: aiStickerPreview.label,
                            emoji: aiStickerPreview.emoji,
                            bg: 'from-[#1E3A8A] to-[#14B8A6]',
                            animated: true,
                            svg: aiStickerPreview.svg,
                          })
                        }
                        className="rounded-lg bg-vela-midnight px-3 py-1 text-[11px] font-semibold text-white"
                      >
                        Send
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* AI Avatar Generator */}
              <div className="space-y-3 rounded-3xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-vela-deep/50">
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                  <UserCircle2 className="h-4 w-4 text-vela-teal" />
                  AI Avatar & Avatar Stickers
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Uses <code>/api/ai/avatar</code> with graceful SVG fallback.
                </p>
                <input
                  type="text"
                  value={aiAvatarPrompt}
                  onChange={(e) => setAiAvatarPrompt(e.target.value)}
                  placeholder="e.g. AR cyberpunk explorer"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-vela-slate dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleGenerateAiAvatar}
                  disabled={aiAvatarLoading}
                  className="w-full rounded-xl bg-vela-midnight py-2 text-xs font-semibold text-white hover:bg-vela-navy disabled:opacity-60"
                >
                  {aiAvatarLoading ? 'Generating…' : 'Generate AI Avatar'}
                </button>
                {aiAvatarSvg && (
                  <div className="flex flex-col items-center gap-2 pt-2">
                    <img
                      src={`data:image/svg+xml;utf8,${encodeURIComponent(aiAvatarSvg)}`}
                      alt="Generated AI Avatar"
                      className="h-28 w-28 rounded-3xl shadow-lg"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleApplyAvatar}
                        className="rounded-lg bg-vela-teal px-3 py-1 text-[11px] font-semibold text-vela-deep"
                      >
                        Use as Avatar
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveAvatarAsSticker}
                        className="rounded-lg border border-slate-300 px-3 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-600 dark:text-slate-200"
                      >
                        Make Sticker
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* GIF SEARCH TAB */}
          {tab === 'gifs' && (
            <div className="space-y-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={gifQuery}
                  onChange={(e) => setGifQuery(e.target.value)}
                  placeholder="Search GIFs (celebrate, coffee, work, reaction…)"
                  aria-label="Search GIFs"
                  className="w-full rounded-full border border-slate-200 bg-slate-50 py-2 pl-9 pr-4 text-xs text-slate-800 focus:border-vela-teal focus:outline-none dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {filteredGifs.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => sendGif(g)}
                    className={`flex h-28 flex-col items-center justify-center gap-1 rounded-2xl bg-gradient-to-br ${g.bg} text-white shadow-md transition hover:scale-[1.03]`}
                  >
                    <span className="text-4xl animate-vela-wiggle">{g.emoji}</span>
                    <span className="text-xs font-bold">{g.title}</span>
                    <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px]">GIF</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* WALLPAPERS & THEMES TAB */}
          {tab === 'themes' && (
            <div className="space-y-5">
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  App Theme Mode
                </h3>
                <div className="flex gap-2">
                  {(['dark', 'light'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setTheme(t);
                        showToast(`Theme switched to ${t} mode`);
                      }}
                      className={`flex-1 rounded-2xl border px-4 py-2.5 text-xs font-semibold capitalize transition ${
                        theme === t
                          ? 'border-vela-teal bg-vela-teal/15 text-vela-teal-dark dark:text-vela-teal-light'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {t} Mode
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Chat Wallpaper Preview
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {WALLPAPER_PRESETS.map((wp) => {
                    const active = globalWallpaper === wp.css;
                    return (
                      <button
                        key={wp.id}
                        type="button"
                        onClick={() => {
                          setGlobalWallpaper(wp.css);
                          if (selectedChatId) setChatWallpaper(selectedChatId, wp.css);
                          showToast(`Wallpaper applied: ${wp.name}`);
                        }}
                        className={`relative overflow-hidden rounded-2xl border p-4 text-left transition ${
                          active
                            ? 'border-vela-teal ring-2 ring-vela-teal/40'
                            : 'border-slate-200 dark:border-slate-700'
                        } ${wp.css || 'bg-slate-100 dark:bg-vela-deep'}`}
                      >
                        <div className="mb-2 flex items-center justify-between">
                          <span className="rounded-full bg-black/30 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur">
                            {wp.name}
                          </span>
                          {active && <Check className="h-4 w-4 text-vela-teal-light" />}
                        </div>
                        <div className="space-y-1.5">
                          <div className="w-3/4 rounded-xl bg-white/80 px-2.5 py-1 text-[10px] text-slate-800 dark:bg-slate-800/80 dark:text-slate-100">
                            Hey! Love the calm wallpaper.
                          </div>
                          <div className="ml-auto w-2/3 rounded-xl bg-vela-midnight px-2.5 py-1 text-[10px] text-white">
                            Same — super crisp! ✨
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default StickerStudioModal;

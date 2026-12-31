import React, { useEffect, useState } from 'react';
import {
  Bell,
  Copy,
  Download,
  Monitor,
  Moon,
  QrCode,
  Share2,
  Shield,
  Smile,
  Sparkles,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useVelaStore } from '../store/useVelaStore';
import { api } from '../lib/api';
import { SecurityDevicesPanel } from './SecurityDevicesPanel';
import { UtilitiesNotificationsPanel } from './UtilitiesNotificationsPanel';

type SettingsTab = 'profile' | 'security' | 'utilities';
type ThemeChoice = 'dark' | 'light' | 'system';

const COVER_OPTIONS = [
  { label: 'Midnight Teal', value: 'from-[#1E3A8A] via-[#172554] to-[#0D9488]' },
  { label: 'Ocean Slate', value: 'from-[#0F172A] via-[#0E7490] to-[#14B8A6]' },
  { label: 'Indigo Pulse', value: 'from-[#312E81] via-[#1E3A8A] to-[#0284C7]' },
  { label: 'Emerald Night', value: 'from-[#064E3B] via-[#0F172A] to-[#0D9488]' },
];

const QR_SVG_MARKUP = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#fff"/><rect x="6" y="6" width="24" height="24" rx="4" fill="#1E3A8A"/><rect x="11" y="11" width="14" height="14" rx="2" fill="#fff"/><rect x="14" y="14" width="8" height="8" fill="#14B8A6"/><rect x="70" y="6" width="24" height="24" rx="4" fill="#1E3A8A"/><rect x="75" y="11" width="14" height="14" rx="2" fill="#fff"/><rect x="78" y="14" width="8" height="8" fill="#14B8A6"/><rect x="6" y="70" width="24" height="24" rx="4" fill="#1E3A8A"/><rect x="11" y="75" width="14" height="14" rx="2" fill="#fff"/><rect x="14" y="78" width="8" height="8" fill="#14B8A6"/><rect x="42" y="14" width="12" height="6" fill="#0F172A"/><rect x="38" y="38" width="24" height="24" rx="4" fill="#1E3A8A"/><rect x="44" y="44" width="12" height="12" rx="2" fill="#14B8A6"/><rect x="70" y="46" width="18" height="8" fill="#0F172A"/><rect x="14" y="46" width="14" height="8" fill="#0F172A"/><rect x="42" y="76" width="16" height="12" fill="#14B8A6"/><rect x="68" y="74" width="20" height="14" fill="#0F172A"/></svg>`;

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function ProfileSettingsView() {
  const me = useVelaStore((s) => s.me);
  const theme = useVelaStore((s) => s.theme);
  const setTheme = useVelaStore((s) => s.setTheme);
  const updateProfile = useVelaStore((s) => s.updateProfile);
  const setAiDemoMode = useVelaStore((s) => s.setAiDemoMode);
  const setStickerStudioOpen = useVelaStore((s) => s.setStickerStudioOpen);
  const showToast = useVelaStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [themeChoice, setThemeChoice] = useState<ThemeChoice>(theme);

  const [name, setName] = useState(me.name);
  const [handle, setHandle] = useState(me.handle);
  const [bio, setBio] = useState(me.bio);
  const [mood, setMood] = useState(me.mood);

  // Modals
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [avatarPrompt, setAvatarPrompt] = useState('Minimalist midnight blue explorer emblem');
  const [generatedSvg, setGeneratedSvg] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAvatarModalOpen(false);
        setStickerStudioOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const applyThemeChoice = (choice: ThemeChoice) => {
    setThemeChoice(choice);
    if (choice === 'system') {
      const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      setTheme(prefersDark ? 'dark' : 'light');
      showToast('Theme set to follow system preference');
    } else {
      setTheme(choice);
      showToast(`Theme set to ${choice}`);
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      name: name.trim() || me.name,
      handle: handle.trim() || me.handle,
      bio: bio.trim(),
      mood: mood.trim(),
    });
    showToast('Profile saved');
  };

  const handleGenerateAvatar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await api.aiAvatar(avatarPrompt);
      setGeneratedSvg(res.data.svg);
      setAiDemoMode(res.demoMode);
      showToast(res.demoMode ? 'Generated avatar preview (demo mode)' : 'Generated Gemini avatar');
    } finally {
      setGenerating(false);
    }
  };

  const applyGeneratedAvatar = () => {
    if (!generatedSvg) return;
    const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(generatedSvg)}`;
    updateProfile({ avatar: dataUrl });
    setAvatarModalOpen(false);
    showToast('Applied AI avatar to profile');
  };

  const downloadQr = () => {
    const blob = new Blob([QR_SVG_MARKUP], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vela-qr-${me.handle.replace(/^@/, '') || 'profile'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded personal QR card');
  };

  const shareQr = async () => {
    const shareText = `Connect with me on Vela: ${me.handle} (${me.qrCode})`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${me.name} on Vela`, text: shareText });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    navigator.clipboard?.writeText(shareText).catch(() => undefined);
    showToast('QR invite link copied to clipboard');
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-slate-50 px-4 py-6 dark:bg-vela-deep md:px-8">
      <div className="mx-auto w-full max-w-5xl space-y-6 pb-20">
        {/* Cover & Avatar Header */}
        <section
          className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${me.coverColor} p-6 text-white shadow-xl`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div
                className="flex h-20 w-20 flex-shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-white/80 text-2xl font-bold shadow-lg"
                style={{ backgroundColor: me.avatarColor }}
              >
                {me.avatar ? (
                  <img src={me.avatar} alt={me.name} className="h-full w-full object-cover" />
                ) : (
                  getInitials(me.name)
                )}
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">{me.name}</h1>
                <p className="text-xs text-vela-teal-light">
                  {me.handle} · {me.mood || 'Active on Vela'}
                </p>
                <p className="mt-1 max-w-md text-xs text-slate-200">{me.bio}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setStickerStudioOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-xs font-semibold text-white backdrop-blur transition hover:bg-white/25"
              >
                <Smile className="h-3.5 w-3.5" aria-hidden="true" />
                Sticker Studio
              </button>
              <button
                type="button"
                onClick={() => setAvatarModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-vela-teal px-4 py-2 text-xs font-semibold text-vela-deep shadow-lg transition hover:bg-vela-teal-light"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                AI Avatar
              </button>
            </div>
          </div>
        </section>

        {/* Settings Hub Tabs */}
        <nav
          aria-label="Profile and settings sections"
          className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800"
        >
          {(
            [
              { id: 'profile', label: 'Profile & QR', icon: User },
              { id: 'security', label: 'Security & Devices', icon: Shield },
              { id: 'utilities', label: 'Notifications & Utilities', icon: Bell },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-vela-midnight text-white shadow-sm dark:bg-vela-teal dark:text-vela-deep'
                    : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-vela-slate dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Tab 1: Profile & QR */}
        {activeTab === 'profile' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Edit Profile Form */}
              <form
                onSubmit={handleSaveProfile}
                className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate lg:col-span-2"
              >
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Edit Display Profile
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      aria-label="Display name"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Handle
                    </label>
                    <input
                      type="text"
                      value={handle}
                      onChange={(e) => setHandle(e.target.value)}
                      aria-label="Handle"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Mood Status
                  </label>
                  <input
                    type="text"
                    value={mood}
                    onChange={(e) => setMood(e.target.value)}
                    aria-label="Mood status"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Bio
                  </label>
                  <textarea
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    aria-label="Bio"
                    className="mt-1 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                  />
                </div>

                <div>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Cover Gradient
                  </span>
                  <div className="mt-2 flex gap-2">
                    {COVER_OPTIONS.map((c) => (
                      <button
                        key={c.label}
                        type="button"
                        onClick={() => updateProfile({ coverColor: c.value })}
                        aria-label={`Set cover color to ${c.label}`}
                        className={`h-8 flex-1 rounded-xl bg-gradient-to-r ${c.value} ${
                          me.coverColor === c.value
                            ? 'ring-2 ring-vela-teal ring-offset-2 dark:ring-offset-vela-slate'
                            : 'opacity-75 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="rounded-xl bg-vela-midnight px-5 py-2 text-xs font-semibold text-white transition hover:bg-vela-navy"
                  >
                    Save Changes
                  </button>
                </div>
              </form>

              {/* Personal QR Code Card */}
              <div className="flex flex-col items-center justify-center rounded-3xl border border-slate-200/80 bg-white p-5 text-center shadow-sm dark:border-slate-800 dark:bg-vela-slate">
                <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <QrCode className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                  Personal QR Card
                </div>
                <div className="flex h-36 w-36 items-center justify-center rounded-2xl bg-white p-2.5 ring-1 ring-slate-200">
                  <img
                    src={`data:image/svg+xml;utf8,${encodeURIComponent(QR_SVG_MARKUP)}`}
                    alt="Personal QR code"
                    className="h-full w-full"
                  />
                </div>
                <p className="mt-3 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  {me.qrCode}
                </p>
                <div className="mt-3 flex w-full gap-2">
                  <button
                    type="button"
                    onClick={downloadQr}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-slate-100 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 dark:bg-vela-deep dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => void shareQr()}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-vela-teal/15 py-1.5 text-[11px] font-semibold text-vela-teal-dark hover:bg-vela-teal/25 dark:text-vela-teal-light"
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Share
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(me.qrCode).catch(() => undefined);
                    showToast('QR code string copied');
                  }}
                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-vela-teal"
                >
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  Copy ID
                </button>
              </div>
            </div>

            {/* Theme Selector (Dark / Light / System) + Personalization */}
            <section className="flex flex-col gap-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Appearance Theme
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Switch between Midnight Dark, Crisp Light, or your system default.
                </p>
              </div>
              <div className="flex rounded-full bg-slate-100 p-1 dark:bg-vela-deep">
                {(
                  [
                    { id: 'dark', label: 'Dark', icon: Moon },
                    { id: 'light', label: 'Light', icon: Sun },
                    { id: 'system', label: 'System', icon: Monitor },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = themeChoice === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => applyThemeChoice(opt.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'bg-vela-midnight text-white shadow-sm dark:bg-vela-teal dark:text-vela-deep'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* Tab 2: Security & Devices */}
        {activeTab === 'security' && <SecurityDevicesPanel />}

        {/* Tab 3: Notifications & Utilities */}
        {activeTab === 'utilities' && <UtilitiesNotificationsPanel />}
      </div>

      {/* AI Avatar Generator Modal */}
      {avatarModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="AI Avatar Generator"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-vela-slate">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Sparkles className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                AI Avatar Generator
              </h3>
              <button
                type="button"
                onClick={() => setAvatarModalOpen(false)}
                aria-label="Close AI avatar modal"
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleGenerateAvatar} className="space-y-4">
              <textarea
                rows={2}
                value={avatarPrompt}
                onChange={(e) => setAvatarPrompt(e.target.value)}
                placeholder="Describe your avatar style…"
                aria-label="AI avatar prompt"
                className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              />

              <button
                type="submit"
                disabled={generating}
                className="w-full rounded-xl bg-vela-midnight py-2.5 text-xs font-semibold text-white hover:bg-vela-navy disabled:opacity-60"
              >
                {generating ? 'Generating via Gemini…' : 'Generate Avatar'}
              </button>
            </form>

            {generatedSvg && (
              <div className="mt-5 flex flex-col items-center gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-vela-deep">
                <img
                  src={`data:image/svg+xml;utf8,${encodeURIComponent(generatedSvg)}`}
                  alt="Generated AI avatar preview"
                  className="h-28 w-28 rounded-3xl shadow-md"
                />
                <button
                  type="button"
                  onClick={applyGeneratedAvatar}
                  className="rounded-full bg-vela-teal px-5 py-2 text-xs font-semibold text-vela-deep hover:bg-vela-teal-light"
                >
                  Apply as Profile Avatar
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default ProfileSettingsView;

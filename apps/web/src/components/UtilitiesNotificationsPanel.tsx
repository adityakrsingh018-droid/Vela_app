import React, { useEffect, useState } from 'react';
import {
  Accessibility,
  Bell,
  BellOff,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Flag,
  Globe,
  HardDrive,
  HelpCircle,
  Play,
  Trash2,
  Volume2,
  Wifi,
} from 'lucide-react';
import { useVelaStore } from '../store/useVelaStore';

type FontSizeOption = 'sm' | 'md' | 'lg' | 'xl';
type PlaybackSpeedOption = '1x' | '1.25x' | '1.5x' | '2x';
type PreviewMode = 'full' | 'name' | 'hidden';
type MuteDuration = 'off' | '1h' | '8h' | '24h' | 'always';

interface MediaMatrix {
  photos: boolean;
  audio: boolean;
  videos: boolean;
  documents: boolean;
}

interface UtilitiesPrefs {
  muteAllDuration: MuteDuration;
  priorityNotifications: boolean;
  previewMode: PreviewMode;
  showBadgeCount: boolean;
  vibrationEnabled: boolean;
  inAppBanner: boolean;
  perType: {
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
  soundId: string;
  scheduledSummaryEnabled: boolean;
  scheduledSummaryTime: string;
  language: string;
  inAppTranslationDefault: boolean;
  targetLang: string;
  lowDataCalls: boolean;
  compressMediaOnCellular: boolean;
  autoDownloadWifi: MediaMatrix;
  autoDownloadCellular: MediaMatrix;
  highContrast: boolean;
  reducedMotion: boolean;
  screenReaderHints: boolean;
  fontSize: FontSizeOption;
  voicePlaybackSpeed: PlaybackSpeedOption;
  cacheMb: number;
}

interface ReportRecord {
  id: string;
  target: string;
  reason: string;
  type: string;
  status: string;
  timestamp: string;
}

const STORAGE_KEY = 'vela_utilities_prefs_v2';
const REPORTS_KEY = 'vela_report_history_v2';

const DEFAULT_PREFS: UtilitiesPrefs = {
  muteAllDuration: 'off',
  priorityNotifications: true,
  previewMode: 'full',
  showBadgeCount: true,
  vibrationEnabled: true,
  inAppBanner: true,
  perType: {
    message: true,
    group: true,
    call: true,
    missedCall: true,
    mention: true,
    reply: true,
    reaction: false,
    status: true,
    channel: false,
  },
  soundId: 'chime',
  scheduledSummaryEnabled: true,
  scheduledSummaryTime: '20:00',
  language: 'English',
  inAppTranslationDefault: true,
  targetLang: 'English',
  lowDataCalls: false,
  compressMediaOnCellular: true,
  autoDownloadWifi: { photos: true, audio: true, videos: true, documents: true },
  autoDownloadCellular: { photos: true, audio: true, videos: false, documents: false },
  highContrast: false,
  reducedMotion: false,
  screenReaderHints: true,
  fontSize: 'md',
  voicePlaybackSpeed: '1x',
  cacheMb: 16,
};

const SOUNDS = [
  { id: 'chime', label: 'Vela Chime', freqs: [523.25, 659.25] },
  { id: 'pulse', label: 'Soft Pulse', freqs: [440, 554.37] },
  { id: 'drop', label: 'Crystal Drop', freqs: [783.99, 1046.5] },
  { id: 'bell', label: 'Classic Bell', freqs: [587.33, 880] },
  { id: 'silent', label: 'Silent', freqs: [] as number[] },
];

const FAQS = [
  {
    q: 'Are my messages and calls end-to-end encrypted?',
    a: 'Yes. Vela displays a verifiable safety number in Security & Devices and inside active calls.',
  },
  {
    q: 'Does Vela store any payment or banking information?',
    a: 'No. Vela is strictly a messaging, social, calling, AI, and productivity workspace with zero payment or wallet features.',
  },
  {
    q: 'How do I back up or export my data?',
    a: 'Use Back Up Now in Security & Devices for local encrypted archives, or click Export JSON below for a portable copy of your settings, contacts, and chats summary.',
  },
  {
    q: 'Why does Gemini show "Demo Mode"?',
    a: 'When GEMINI_API_KEY is not configured on the server, Vela returns structured local mock responses so every AI feature remains testable offline.',
  },
];

function loadPrefs(): UtilitiesPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UtilitiesPrefs>;
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      perType: { ...DEFAULT_PREFS.perType, ...(parsed.perType || {}) },
      autoDownloadWifi: {
        ...DEFAULT_PREFS.autoDownloadWifi,
        ...(parsed.autoDownloadWifi || {}),
      },
      autoDownloadCellular: {
        ...DEFAULT_PREFS.autoDownloadCellular,
        ...(parsed.autoDownloadCellular || {}),
      },
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function loadReports(): ReportRecord[] {
  try {
    const raw = localStorage.getItem(REPORTS_KEY);
    if (!raw) {
      return [
        {
          id: 'rep-seed-1',
          target: 'PromoBot Channel',
          reason: 'Unsolicited spam messages',
          type: 'Channel',
          status: 'Resolved',
          timestamp: new Date(Date.now() - 86400_000 * 3).toISOString(),
        },
      ];
    }
    return JSON.parse(raw) as ReportRecord[];
  } catch {
    return [];
  }
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 flex-shrink-0 rounded-full transition ${
        checked ? 'bg-vela-teal' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
          checked ? 'left-5' : 'left-0.5'
        }`}
      />
    </button>
  );
}

const FONT_SCALE: Record<FontSizeOption, string> = {
  sm: '12px',
  md: '14px',
  lg: '16px',
  xl: '18px',
};

export function UtilitiesNotificationsPanel() {
  const me = useVelaStore((s) => s.me);
  const contacts = useVelaStore((s) => s.contacts);
  const chats = useVelaStore((s) => s.chats);
  const moments = useVelaStore((s) => s.moments);
  const showToast = useVelaStore((s) => s.showToast);

  const [prefs, setPrefs] = useState<UtilitiesPrefs>(loadPrefs);
  const [reports, setReports] = useState<ReportRecord[]>(loadReports);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage errors
    }
    document.documentElement.dataset.velaFont = prefs.fontSize;
    document.documentElement.dataset.velaContrast = prefs.highContrast ? 'high' : 'normal';
    document.documentElement.dataset.velaMotion = prefs.reducedMotion ? 'reduced' : 'full';
  }, [prefs]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDeleteOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const patch = <K extends keyof UtilitiesPrefs>(key: K, value: UtilitiesPrefs[K]) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
  };

  const togglePerType = (key: keyof UtilitiesPrefs['perType'], val: boolean) => {
    setPrefs((prev) => ({ ...prev, perType: { ...prev.perType, [key]: val } }));
  };

  const toggleMedia = (
    network: 'autoDownloadWifi' | 'autoDownloadCellular',
    kind: keyof MediaMatrix
  ) => {
    setPrefs((prev) => ({
      ...prev,
      [network]: { ...prev[network], [kind]: !prev[network][kind] },
    }));
  };

  const playSoundPreview = (soundId: string) => {
    const sound = SOUNDS.find((s) => s.id === soundId);
    if (!sound || sound.freqs.length === 0) {
      showToast('Silent mode selected');
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        showToast(`Preview: ${sound.label}`);
        return;
      }
      const ctx = new AudioCtx();
      sound.freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.08, ctx.currentTime + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.12 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.12);
        osc.stop(ctx.currentTime + idx * 0.12 + 0.26);
      });
      showToast(`Playing ${sound.label}`);
    } catch {
      showToast(`Preview: ${sound.label}`);
    }
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile: { name: me.name, handle: me.handle, bio: me.bio, mood: me.mood },
      contactsCount: contacts.length,
      contacts: contacts.map((c) => ({ name: c.name, handle: c.handle, bio: c.bio })),
      chatsCount: chats.length,
      chats: chats.map((c) => ({ name: c.name, type: c.type, lastMessage: c.lastMessage })),
      momentsCount: moments.length,
      preferences: prefs,
      reports,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vela-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported Vela data as JSON');
  };

  const totalUsedMb = 98 + 28 + 18 + prefs.cacheMb;

  return (
    <div className="space-y-6">
      {/* Notifications Master & Per-Type Toggles */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              {prefs.muteAllDuration === 'off' ? (
                <Bell className="h-4 w-4 text-vela-teal" aria-hidden="true" />
              ) : (
                <BellOff className="h-4 w-4 text-amber-500" aria-hidden="true" />
              )}
              Notifications & Mute Controls
            </h3>
            <select
              value={prefs.muteAllDuration}
              onChange={(e) => patch('muteAllDuration', e.target.value as MuteDuration)}
              aria-label="Mute all notifications"
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
            >
              <option value="off">Active (Unmuted)</option>
              <option value="1h">Mute 1 hour</option>
              <option value="8h">Mute 8 hours</option>
              <option value="24h">Mute 24 hours</option>
              <option value="always">Mute all</option>
            </select>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(
              [
                ['message', 'Messages'],
                ['group', 'Group Chats'],
                ['call', 'Incoming Calls'],
                ['missedCall', 'Missed Calls'],
                ['mention', '@Mentions'],
                ['reply', 'Replies'],
                ['reaction', 'Reactions'],
                ['status', 'Status Updates'],
                ['channel', 'Channels'],
              ] as const
            ).map(([key, label]) => (
              <div
                key={key}
                className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-vela-deep/70"
              >
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {label}
                </span>
                <Toggle
                  checked={prefs.perType[key]}
                  onChange={(v) => togglePerType(key, v)}
                  label={`Toggle ${label} notifications`}
                />
              </div>
            ))}
          </div>

          <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Priority Notifications
              </span>
              <Toggle
                checked={prefs.priorityNotifications}
                onChange={(v) => patch('priorityNotifications', v)}
                label="Toggle priority notifications"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Notification Preview Mode
              </span>
              <select
                value={prefs.previewMode}
                onChange={(e) => patch('previewMode', e.target.value as PreviewMode)}
                aria-label="Notification preview mode"
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              >
                <option value="full">Sender & message</option>
                <option value="name">Sender name only</option>
                <option value="hidden">Hidden content</option>
              </select>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                In-App Banners & Badges
              </span>
              <div className="flex items-center gap-3">
                <Toggle
                  checked={prefs.inAppBanner}
                  onChange={(v) => patch('inAppBanner', v)}
                  label="Toggle in-app banners"
                />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Vibration Feedback
              </span>
              <Toggle
                checked={prefs.vibrationEnabled}
                onChange={(v) => patch('vibrationEnabled', v)}
                label="Toggle vibration feedback"
              />
            </div>
          </div>
        </section>

        {/* Sound & Scheduled Summary + Language */}
        <section className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Volume2 className="h-4 w-4 text-vela-teal" aria-hidden="true" />
            Sounds, Summaries & Language
          </h3>

          <div className="flex items-center gap-2 rounded-2xl bg-slate-50 p-3 dark:bg-vela-deep/70">
            <select
              value={prefs.soundId}
              onChange={(e) => patch('soundId', e.target.value)}
              aria-label="Custom notification sound"
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-vela-slate dark:text-white"
            >
              {SOUNDS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => playSoundPreview(prefs.soundId)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-vela-teal px-3 py-2 text-xs font-semibold text-vela-deep hover:bg-vela-teal-light"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Test Tone
            </button>
          </div>

          <div className="space-y-2.5 rounded-2xl bg-slate-50 p-3 dark:bg-vela-deep/70">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Clock className="h-3.5 w-3.5 text-vela-teal" aria-hidden="true" />
                Scheduled Notification Summary
              </span>
              <Toggle
                checked={prefs.scheduledSummaryEnabled}
                onChange={(v) => patch('scheduledSummaryEnabled', v)}
                label="Toggle scheduled notification summary"
              />
            </div>
            {prefs.scheduledSummaryEnabled && (
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Daily digest delivery time
                </span>
                <input
                  type="time"
                  value={prefs.scheduledSummaryTime}
                  onChange={(e) => patch('scheduledSummaryTime', e.target.value)}
                  aria-label="Scheduled summary time"
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-vela-slate dark:text-white"
                />
              </div>
            )}
          </div>

          <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                <Globe className="h-3.5 w-3.5 text-vela-teal" aria-hidden="true" />
                App Language
              </span>
              <select
                value={prefs.language}
                onChange={(e) => {
                  patch('language', e.target.value);
                  showToast(`Language set to ${e.target.value}`);
                }}
                aria-label="App language"
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              >
                <option>English</option>
                <option>Español</option>
                <option>Français</option>
                <option>Deutsch</option>
                <option>日本語</option>
                <option>中文</option>
                <option>العربية</option>
              </select>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                In-App Translation Default
              </span>
              <Toggle
                checked={prefs.inAppTranslationDefault}
                onChange={(v) => patch('inAppTranslationDefault', v)}
                label="Toggle in-app translation default"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Default Voice Playback Speed
              </span>
              <div className="flex gap-1">
                {(['1x', '1.25x', '1.5x', '2x'] as const).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => patch('voicePlaybackSpeed', sp)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      prefs.voicePlaybackSpeed === sp
                        ? 'bg-vela-midnight text-white'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Data Usage, Storage Breakdown & Auto-Download Matrix */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <HardDrive className="h-4 w-4 text-vela-teal" aria-hidden="true" />
            Storage Usage Breakdown
          </h3>

          <div>
            <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-200">
              <span>{totalUsedMb} MB used</span>
              <span className="text-slate-500 dark:text-slate-400">2,048 MB quota</span>
            </div>
            <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div className="bg-vela-midnight" style={{ width: '24%' }} title="Media & Photos" />
              <div className="bg-vela-teal" style={{ width: '10%' }} title="Voice Notes" />
              <div className="bg-sky-500" style={{ width: '7%' }} title="Stickers & Packs" />
              <div className="bg-amber-400" style={{ width: prefs.cacheMb > 0 ? '6%' : '0%' }} title="Cache" />
            </div>
            <div className="mt-2.5 flex flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-vela-midnight" /> Media 98 MB
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-vela-teal" /> Voice 28 MB
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-sky-500" /> Stickers 18 MB
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-400" /> Cache {prefs.cacheMb} MB
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              patch('cacheMb', 0);
              showToast('Cleared temporary media cache');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear Cache ({prefs.cacheMb} MB)
          </button>

          <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                <Wifi className="h-3.5 w-3.5 text-vela-teal" aria-hidden="true" />
                Low Data Mode for Calls
              </span>
              <Toggle
                checked={prefs.lowDataCalls}
                onChange={(v) => patch('lowDataCalls', v)}
                label="Toggle low data mode for calls"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Compress Media on Cellular
              </span>
              <Toggle
                checked={prefs.compressMediaOnCellular}
                onChange={(v) => patch('compressMediaOnCellular', v)}
                label="Toggle compress media on cellular"
              />
            </div>
          </div>
        </section>

        {/* Automatic Media Download Matrix */}
        <section className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Automatic Media Download
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 font-semibold">Media Type</th>
                  <th className="py-2 text-center font-semibold">Wi-Fi</th>
                  <th className="py-2 text-center font-semibold">Cellular</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(['photos', 'audio', 'videos', 'documents'] as const).map((kind) => (
                  <tr key={kind}>
                    <td className="py-2.5 font-medium capitalize text-slate-800 dark:text-slate-200">
                      {kind}
                    </td>
                    <td className="py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={prefs.autoDownloadWifi[kind]}
                        onChange={() => toggleMedia('autoDownloadWifi', kind)}
                        aria-label={`Auto download ${kind} on Wi-Fi`}
                        className="h-4 w-4 accent-teal-500"
                      />
                    </td>
                    <td className="py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={prefs.autoDownloadCellular[kind]}
                        onChange={() => toggleMedia('autoDownloadCellular', kind)}
                        aria-label={`Auto download ${kind} on Cellular`}
                        className="h-4 w-4 accent-teal-500"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Accessibility & Font Size */}
      <section className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <Accessibility className="h-4 w-4 text-vela-teal" aria-hidden="true" />
          Accessibility & Display Density
        </h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                High Contrast Mode
              </span>
              <Toggle
                checked={prefs.highContrast}
                onChange={(v) => patch('highContrast', v)}
                label="Toggle high contrast mode"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Reduced Motion
              </span>
              <Toggle
                checked={prefs.reducedMotion}
                onChange={(v) => patch('reducedMotion', v)}
                label="Toggle reduced motion"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Enhanced Screen Reader Hints
              </span>
              <Toggle
                checked={prefs.screenReaderHints}
                onChange={(v) => patch('screenReaderHints', v)}
                label="Toggle screen reader hints"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 p-4 dark:bg-vela-deep/70">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Message Font Size
              </span>
              <span className="rounded-full bg-vela-teal/15 px-2 py-0.5 text-[10px] font-bold uppercase text-vela-teal-dark dark:text-vela-teal-light">
                {prefs.fontSize}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={3}
              step={1}
              value={['sm', 'md', 'lg', 'xl'].indexOf(prefs.fontSize)}
              onChange={(e) => {
                const sizes: FontSizeOption[] = ['sm', 'md', 'lg', 'xl'];
                patch('fontSize', sizes[Number(e.target.value)] || 'md');
              }}
              aria-label="Message font size slider"
              className="mt-3 w-full accent-teal-500"
            />
            <p
              className="mt-2 rounded-xl bg-white p-2.5 text-slate-700 shadow-sm dark:bg-vela-slate dark:text-slate-200"
              style={{ fontSize: FONT_SCALE[prefs.fontSize] }}
            >
              Hey! Vela looks super crisp at this reading size.
            </p>
          </div>
        </div>
      </section>

      {/* Report History & Help FAQ */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Flag className="h-4 w-4 text-vela-teal" aria-hidden="true" />
              Report History
            </h3>
            <button
              type="button"
              onClick={() => setReports(loadReports())}
              className="text-[11px] font-semibold text-vela-teal hover:underline"
            >
              Refresh
            </button>
          </div>
          {reports.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No reports submitted yet.
            </p>
          ) : (
            <div className="space-y-2">
              {reports.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-2xl bg-slate-50 px-3 py-2.5 dark:bg-vela-deep/70"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {r.target} · <span className="font-normal text-slate-500">{r.type}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{r.reason}</p>
                  </div>
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-2.5 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <HelpCircle className="h-4 w-4 text-vela-teal" aria-hidden="true" />
            Help & Support FAQ
          </h3>
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="overflow-hidden rounded-2xl border border-slate-100 dark:border-slate-800"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  <span>{item.q}</span>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  )}
                </button>
                {isOpen && (
                  <p className="border-t border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-vela-deep/50 dark:text-slate-300">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </section>
      </div>

      {/* Data Export & Account Deletion */}
      <section className="flex flex-col gap-3 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Data Portability & Account Lifecycle
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Download a portable JSON copy of your profile and preferences, or review account deletion.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl bg-vela-midnight px-4 py-2 text-xs font-semibold text-white hover:bg-vela-navy"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteConfirmText('');
              setDeleteOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete Account
          </button>
        </div>
      </section>

      {/* Safe Account Deletion Modal */}
      {deleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm account deletion"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-vela-slate">
            <h3 className="text-base font-bold text-rose-600 dark:text-rose-400">
              Delete Vela Account?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              This action is simulated safely in local demo mode. Type{' '}
              <strong className="font-mono">DELETE</strong> below to confirm.
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="Type DELETE"
              aria-label="Type DELETE to confirm account deletion"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-vela-deep dark:text-white"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                className="flex-1 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteConfirmText !== 'DELETE'}
                onClick={() => {
                  setDeleteOpen(false);
                  showToast('Account deletion request simulated (no local data erased)');
                }}
                className="flex-1 rounded-xl bg-rose-600 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-40"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default UtilitiesNotificationsPanel;

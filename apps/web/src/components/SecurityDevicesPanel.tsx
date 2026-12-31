import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Laptop,
  Link2,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { useVelaStore } from '../store/useVelaStore';

type VisibilityScope = 'everyone' | 'contacts' | 'nobody';
type AutoLockDelay = 'immediate' | '1m' | '5m' | '15m';
type DisappearingDefault = 'off' | '24h' | '7d' | '90d';

interface LocalDevice {
  id: string;
  name: string;
  platform: string;
  location: string;
  lastActive: string;
  current?: boolean;
}

interface SecurityPrefs {
  twoFactorEnabled: boolean;
  twoFactorPin: string;
  twoFactorHint: string;
  appLockEnabled: boolean;
  appLockPin: string;
  autoLockDelay: AutoLockDelay;
  biometricEnabled: boolean;
  profilePhotoVisibility: VisibilityScope;
  onlineStatusVisibility: VisibilityScope;
  statusUpdatesVisibility: VisibilityScope;
  groupInvitesVisibility: VisibilityScope;
  typingIndicators: boolean;
  viewOnceDefault: boolean;
  privacyNotifications: boolean;
  disappearingDefault: DisappearingDefault;
  silenceUnknownCallers: boolean;
  hidePhoneNumber: boolean;
  messagePermissions: VisibilityScope;
  spamDetection: boolean;
  suspiciousLinkWarning: boolean;
  securityAlerts: boolean;
  recoveryEmail: string;
  recoveryPhrase: string;
  backupEncryption: boolean;
  backupPassphrase: string;
  includeVideosInBackup: boolean;
  lastBackupAt: string;
  lastSyncAt: string;
  autoSyncContacts: boolean;
  syncThemeAcrossDevices: boolean;
  sessionExpiryDays: number;
}

const STORAGE_KEY = 'vela_security_prefs_v2';
const REPORTS_KEY = 'vela_report_history_v2';

const DEFAULT_PREFS: SecurityPrefs = {
  twoFactorEnabled: false,
  twoFactorPin: '',
  twoFactorHint: '',
  appLockEnabled: false,
  appLockPin: '2468',
  autoLockDelay: '5m',
  biometricEnabled: false,
  profilePhotoVisibility: 'contacts',
  onlineStatusVisibility: 'contacts',
  statusUpdatesVisibility: 'contacts',
  groupInvitesVisibility: 'contacts',
  typingIndicators: true,
  viewOnceDefault: false,
  privacyNotifications: true,
  disappearingDefault: 'off',
  silenceUnknownCallers: false,
  hidePhoneNumber: true,
  messagePermissions: 'everyone',
  spamDetection: true,
  suspiciousLinkWarning: true,
  securityAlerts: true,
  recoveryEmail: 'alex.rivera@example.com',
  recoveryPhrase:
    'velvet harbor pulse orbit prism anchor cedar lumen spark drift coral ridge',
  backupEncryption: true,
  backupPassphrase: '',
  includeVideosInBackup: false,
  lastBackupAt: 'Today, 09:42 AM',
  lastSyncAt: 'Just now',
  autoSyncContacts: true,
  syncThemeAcrossDevices: true,
  sessionExpiryDays: 30,
};

function loadPrefs(): SecurityPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<SecurityPrefs>) };
  } catch {
    return DEFAULT_PREFS;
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

function generateSafetyDigits(): string[] {
  return Array.from({ length: 6 }, () =>
    String(Math.floor(10000 + Math.random() * 89999))
  );
}

export function SecurityDevicesPanel() {
  const me = useVelaStore((s) => s.me);
  const contacts = useVelaStore((s) => s.contacts);
  const updatePrivacy = useVelaStore((s) => s.updatePrivacy);
  const toggleBlockContact = useVelaStore((s) => s.toggleBlockContact);
  const showToast = useVelaStore((s) => s.showToast);

  const [prefs, setPrefs] = useState<SecurityPrefs>(loadPrefs);
  const [devices, setDevices] = useState<LocalDevice[]>(() =>
    me.linkedDevices.map((d) => ({
      ...d,
      location: d.current ? 'San Francisco, US (This device)' : 'San Francisco, US',
    }))
  );

  // Dialogs & transient UI
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [safetyDigits, setSafetyDigits] = useState<string[]>([
    '48291',
    '73044',
    '19562',
    '84209',
    '31755',
    '60418',
  ]);
  const [twoFaModalOpen, setTwoFaModalOpen] = useState(false);
  const [pinDraft, setPinDraft] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [hintDraft, setHintDraft] = useState(prefs.twoFactorHint);
  const [lockPreviewOpen, setLockPreviewOpen] = useState(false);
  const [lockAttempt, setLockAttempt] = useState('');
  const [showPhrase, setShowPhrase] = useState(false);
  const [linkDeviceOpen, setLinkDeviceOpen] = useState(false);
  const [newDeviceName, setNewDeviceName] = useState('');
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('Spam or unsolicited messages');
  const [backupBusy, setBackupBusy] = useState<'backup' | 'restore' | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [biometricStatus, setBiometricStatus] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage errors
    }
  }, [prefs]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSafetyOpen(false);
        setTwoFaModalOpen(false);
        setLockPreviewOpen(false);
        setLinkDeviceOpen(false);
        setReportTargetId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const patch = <K extends keyof SecurityPrefs>(key: K, value: SecurityPrefs[K]) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave2FA = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pinDraft)) {
      showToast('Enter a 6-digit numeric PIN');
      return;
    }
    if (pinDraft !== pinConfirm) {
      showToast('PIN entries do not match');
      return;
    }
    setPrefs((prev) => ({
      ...prev,
      twoFactorEnabled: true,
      twoFactorPin: pinDraft,
      twoFactorHint: hintDraft.trim(),
    }));
    setPinDraft('');
    setPinConfirm('');
    setTwoFaModalOpen(false);
    showToast('Two-step verification enabled');
  };

  const handleBiometricToggle = (next: boolean) => {
    if (!next) {
      patch('biometricEnabled', false);
      setBiometricStatus(null);
      showToast('Biometric unlock disabled');
      return;
    }
    const supported =
      typeof window !== 'undefined' && 'PublicKeyCredential' in window;
    patch('biometricEnabled', true);
    setBiometricStatus(
      supported
        ? 'WebAuthn authenticator detected (demo verified)'
        : 'Demo mode enabled (biometric hardware not detected in browser)'
    );
    showToast('Fingerprint / Face Auth enabled');
  };

  const handleRevokeDevice = (id: string) => {
    setDevices((prev) => prev.filter((d) => d.id !== id));
    showToast('Device session revoked');
  };

  const handleRevokeAllOthers = () => {
    setDevices((prev) => prev.filter((d) => d.current));
    showToast('Signed out from all other devices');
  };

  const handleLinkDevice = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newDeviceName.trim() || 'Vela Tablet (Web)';
    setDevices((prev) => [
      ...prev,
      {
        id: `dev-${Date.now()}`,
        name: label,
        platform: 'Linked Browser',
        location: 'Local network',
        lastActive: 'Just linked',
      },
    ]);
    setNewDeviceName('');
    setLinkDeviceOpen(false);
    showToast(`Linked ${label}`);
  };

  const handleBackupAction = (mode: 'backup' | 'restore') => {
    setBackupBusy(mode);
    setTimeout(() => {
      setBackupBusy(null);
      if (mode === 'backup') {
        const stamp = `Today, ${new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })}`;
        patch('lastBackupAt', stamp);
        showToast(
          prefs.backupEncryption
            ? 'Encrypted backup completed'
            : 'Local backup completed'
        );
      } else {
        showToast('Messages & media restored from latest backup');
      }
    }, 900);
  };

  const handleSyncNow = () => {
    setSyncBusy(true);
    setTimeout(() => {
      setSyncBusy(false);
      patch(
        'lastSyncAt',
        `Synced at ${new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })}`
      );
      showToast('All linked devices are in sync');
    }, 700);
  };

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const contact = contacts.find((c) => c.id === reportTargetId);
    if (!contact) return;
    try {
      const existing = JSON.parse(localStorage.getItem(REPORTS_KEY) || '[]') as Array<{
        id: string;
        target: string;
        reason: string;
        type: string;
        status: string;
        timestamp: string;
      }>;
      existing.unshift({
        id: `rep-${Date.now()}`,
        target: contact.name,
        reason: reportReason,
        type: 'Contact',
        status: 'Submitted',
        timestamp: new Date().toISOString(),
      });
      localStorage.setItem(REPORTS_KEY, JSON.stringify(existing.slice(0, 20)));
    } catch {
      // ignore storage errors
    }
    setReportTargetId(null);
    showToast(`Reported ${contact.name} for review`);
  };

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => undefined);
    showToast(`${label} copied`);
  };

  const humanContacts = contacts.filter((c) => !c.isAI);

  return (
    <div className="space-y-6">
      {/* E2EE & Protection Banner */}
      <section className="rounded-3xl border border-vela-teal/30 bg-gradient-to-br from-vela-midnight/95 to-vela-deep p-5 text-white shadow-lg">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-vela-teal/20 text-vela-teal-light">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold">End-to-End Encryption Active</h2>
              <p className="mt-0.5 text-xs text-slate-300">
                Messages, voice notes, and calls use device-verified keys. Only you and
                your recipients can read them.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSafetyOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-vela-teal px-4 py-2 text-xs font-semibold text-vela-deep transition hover:bg-vela-teal-light"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Verify Safety Number
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Account Security: 2FA, App Lock, Biometric */}
        <section className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <KeyRound className="h-4 w-4 text-vela-teal" aria-hidden="true" />
            Authentication & App Lock
          </h3>

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-vela-deep/70">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                Two-Step Verification (2FA)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {prefs.twoFactorEnabled
                  ? '6-digit PIN active for new device sign-ins'
                  : 'Protect your account with an extra PIN'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                prefs.twoFactorEnabled
                  ? (patch('twoFactorEnabled', false), showToast('2FA disabled'))
                  : setTwoFaModalOpen(true)
              }
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                prefs.twoFactorEnabled
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-vela-midnight text-white hover:bg-vela-navy'
              }`}
            >
              {prefs.twoFactorEnabled ? 'Enabled' : 'Set up'}
            </button>
          </div>

          <div className="space-y-2.5 rounded-2xl bg-slate-50 p-3 dark:bg-vela-deep/70">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  App Lock (PIN)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Require a PIN when returning to Vela
                </p>
              </div>
              <Toggle
                checked={prefs.appLockEnabled}
                onChange={(v) => {
                  patch('appLockEnabled', v);
                  showToast(v ? 'App Lock enabled' : 'App Lock disabled');
                }}
                label="Toggle App Lock"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <select
                value={prefs.autoLockDelay}
                onChange={(e) =>
                  patch('autoLockDelay', e.target.value as AutoLockDelay)
                }
                aria-label="Auto lock delay"
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-vela-slate dark:text-white"
              >
                <option value="immediate">Lock immediately</option>
                <option value="1m">After 1 minute</option>
                <option value="5m">After 5 minutes</option>
                <option value="15m">After 15 minutes</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  setLockAttempt('');
                  setLockPreviewOpen(true);
                }}
                className="rounded-full border border-vela-teal/40 px-3 py-1 text-[11px] font-semibold text-vela-teal-dark hover:bg-vela-teal/10 dark:text-vela-teal-light"
              >
                Preview Lock Screen
              </button>
            </div>
          </div>

          <div className="space-y-2 rounded-2xl bg-slate-50 p-3 dark:bg-vela-deep/70">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Fingerprint className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Fingerprint / Face Auth
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Quick biometric unlock via WebAuthn
                  </p>
                </div>
              </div>
              <Toggle
                checked={prefs.biometricEnabled}
                onChange={handleBiometricToggle}
                label="Toggle biometric authentication"
              />
            </div>
            {biometricStatus && (
              <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                {biometricStatus}
              </p>
            )}
          </div>
        </section>

        {/* Visibility & Contact Privacy */}
        <section className="space-y-3.5 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Shield className="h-4 w-4 text-vela-teal" aria-hidden="true" />
            Privacy & Visibility Controls
          </h3>

          {(
            [
              {
                label: 'Profile Photo',
                value: prefs.profilePhotoVisibility,
                onChange: (v: VisibilityScope) => patch('profilePhotoVisibility', v),
              },
              {
                label: 'Last Seen',
                value: me.privacy.lastSeen,
                onChange: (v: VisibilityScope) => updatePrivacy({ lastSeen: v }),
              },
              {
                label: 'Online Status',
                value: prefs.onlineStatusVisibility,
                onChange: (v: VisibilityScope) => patch('onlineStatusVisibility', v),
              },
              {
                label: 'Status Updates',
                value: prefs.statusUpdatesVisibility,
                onChange: (v: VisibilityScope) => patch('statusUpdatesVisibility', v),
              },
              {
                label: 'Group Invites',
                value: prefs.groupInvitesVisibility,
                onChange: (v: VisibilityScope) => patch('groupInvitesVisibility', v),
              },
              {
                label: 'Who Can Message Me',
                value: prefs.messagePermissions,
                onChange: (v: VisibilityScope) => patch('messagePermissions', v),
              },
            ] as const
          ).map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {row.label}
              </span>
              <select
                value={row.value}
                onChange={(e) => row.onChange(e.target.value as VisibilityScope)}
                aria-label={`${row.label} visibility`}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              >
                <option value="everyone">Everyone</option>
                <option value="contacts">Contacts</option>
                <option value="nobody">Nobody</option>
              </select>
            </div>
          ))}

          <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Read Receipts
              </span>
              <Toggle
                checked={me.privacy.readReceipts}
                onChange={(v) => updatePrivacy({ readReceipts: v })}
                label="Toggle read receipts"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Typing Indicators
              </span>
              <Toggle
                checked={prefs.typingIndicators}
                onChange={(v) => patch('typingIndicators', v)}
                label="Toggle typing indicators"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                View-Once Media Default
              </span>
              <Toggle
                checked={prefs.viewOnceDefault}
                onChange={(v) => patch('viewOnceDefault', v)}
                label="Toggle view-once media default"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Privacy Notifications (screenshot/change alerts)
              </span>
              <Toggle
                checked={prefs.privacyNotifications}
                onChange={(v) => patch('privacyNotifications', v)}
                label="Toggle privacy notifications"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Default Disappearing Timer
              </span>
              <select
                value={prefs.disappearingDefault}
                onChange={(e) =>
                  patch('disappearingDefault', e.target.value as DisappearingDefault)
                }
                aria-label="Default disappearing messages timer"
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              >
                <option value="off">Off</option>
                <option value="24h">24 hours</option>
                <option value="7d">7 days</option>
                <option value="90d">90 days</option>
              </select>
            </div>
          </div>
        </section>

        {/* Threat Protection & Recovery */}
        <section className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <ShieldAlert className="h-4 w-4 text-vela-teal" aria-hidden="true" />
            Spam, Safety & Account Recovery
          </h3>

          <div className="space-y-2.5">
            {(
              [
                {
                  key: 'spamDetection',
                  label: 'Spam Detection & Auto-Filter',
                  desc: 'Flag suspicious unknown senders',
                },
                {
                  key: 'suspiciousLinkWarning',
                  label: 'Suspicious-Link Warning',
                  desc: 'Warn before opening untrusted URLs',
                },
                {
                  key: 'securityAlerts',
                  label: 'Security & New Login Alerts',
                  desc: 'Notify when a new device links',
                },
                {
                  key: 'silenceUnknownCallers',
                  label: 'Silence Unknown Callers',
                  desc: 'Send non-contacts straight to call log',
                },
                {
                  key: 'hidePhoneNumber',
                  label: 'Hide Phone Number in Groups',
                  desc: 'Show @handle instead of number',
                },
              ] as const
            ).map((item) => (
              <div key={item.key} className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    {item.label}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {item.desc}
                  </p>
                </div>
                <Toggle
                  checked={prefs[item.key]}
                  onChange={(v) => patch(item.key, v)}
                  label={item.label}
                />
              </div>
            ))}
          </div>

          <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Account Recovery Email
              <input
                type="email"
                value={prefs.recoveryEmail}
                onChange={(e) => patch('recoveryEmail', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              />
            </label>

            <div className="rounded-2xl bg-slate-50 p-3 dark:bg-vela-deep/70">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Recovery Phrase (12 words)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowPhrase((v) => !v)}
                    aria-label={showPhrase ? 'Hide recovery phrase' : 'Show recovery phrase'}
                    className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                  >
                    {showPhrase ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(prefs.recoveryPhrase, 'Recovery phrase')}
                    aria-label="Copy recovery phrase"
                    className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="mt-2 font-mono text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                {showPhrase
                  ? prefs.recoveryPhrase
                  : '••••• ••••• ••••• ••••• ••••• ••••• ••••• ••••• ••••• ••••• ••••• •••••'}
              </p>
            </div>
          </div>
        </section>

        {/* Block & Report Manager */}
        <section className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <UserX className="h-4 w-4 text-rose-500" aria-hidden="true" />
              Blocked & Reported Contacts
            </h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {me.privacy.blockedIds.length} blocked
            </span>
          </div>

          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-100 dark:divide-slate-800 dark:border-slate-800">
            {humanContacts.map((c) => {
              const blocked = me.privacy.blockedIds.includes(c.id);
              return (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                      {c.name}
                    </p>
                    <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                      {c.handle}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleBlockContact(c.id)}
                      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                        blocked
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {blocked ? 'Unblock' : 'Block'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportTargetId(c.id)}
                      className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                    >
                      Report
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Linked Devices & Active Sessions + Multi-Device Sync */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Laptop className="h-4 w-4 text-vela-teal" aria-hidden="true" />
              Linked Devices & Active Sessions ({devices.length})
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLinkDeviceOpen(true)}
                className="inline-flex items-center gap-1 rounded-full bg-vela-teal px-3 py-1 text-[11px] font-semibold text-vela-deep hover:bg-vela-teal-light"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                Link Device
              </button>
              {devices.length > 1 && (
                <button
                  type="button"
                  onClick={handleRevokeAllOthers}
                  className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-3 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-500/25 dark:text-rose-400"
                >
                  <LogOut className="h-3 w-3" aria-hidden="true" />
                  Revoke All
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2">
            {devices.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3.5 py-2.5 dark:bg-vela-deep/70"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-vela-midnight/10 text-vela-midnight dark:bg-slate-800 dark:text-vela-teal-light">
                    {d.platform.toLowerCase().includes('ios') ||
                    d.platform.toLowerCase().includes('android') ? (
                      <Smartphone className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Laptop className="h-4 w-4" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                      {d.name}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {d.platform} · {d.location} · {d.lastActive}
                    </p>
                  </div>
                </div>
                {d.current ? (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    Current
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleRevokeDevice(d.id)}
                    aria-label={`Revoke session on ${d.name}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Auto-expire inactive sessions
              </span>
              <select
                value={prefs.sessionExpiryDays}
                onChange={(e) =>
                  patch('sessionExpiryDays', Number(e.target.value))
                }
                aria-label="Session expiry days"
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              >
                <option value={7}>7 days</option>
                <option value={30}>30 days</option>
                <option value={90}>90 days</option>
              </select>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Sync Contacts Across Devices
              </span>
              <Toggle
                checked={prefs.autoSyncContacts}
                onChange={(v) => patch('autoSyncContacts', v)}
                label="Sync contacts across devices"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Sync Theme & Preferences
              </span>
              <Toggle
                checked={prefs.syncThemeAcrossDevices}
                onChange={(v) => patch('syncThemeAcrossDevices', v)}
                label="Sync theme across devices"
              />
            </div>
          </div>
        </section>

        {/* Backup Encryption, Message/Media Backup & Sync */}
        <section className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Cloud className="h-4 w-4 text-vela-teal" aria-hidden="true" />
              Backup, Restore & Chat Sync
            </h3>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              In Sync
            </span>
          </div>

          <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-vela-deep/70">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Chat Sync Status
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Last synced: {prefs.lastSyncAt} · Local SQLite + Web Cache
                </p>
              </div>
              <button
                type="button"
                onClick={handleSyncNow}
                disabled={syncBusy}
                className="inline-flex items-center gap-1.5 rounded-full bg-vela-midnight px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-vela-navy disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3 w-3 ${syncBusy ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                {syncBusy ? 'Syncing…' : 'Sync Now'}
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  End-to-End Encrypted Backups
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Encrypt chat archives before saving
                </p>
              </div>
              <Toggle
                checked={prefs.backupEncryption}
                onChange={(v) => patch('backupEncryption', v)}
                label="Toggle backup encryption"
              />
            </div>

            {prefs.backupEncryption && (
              <input
                type="password"
                value={prefs.backupPassphrase}
                onChange={(e) => patch('backupPassphrase', e.target.value)}
                placeholder="Optional backup passphrase"
                aria-label="Backup passphrase"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              />
            )}

            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Include Videos in Backup
              </span>
              <Toggle
                checked={prefs.includeVideosInBackup}
                onChange={(v) => patch('includeVideosInBackup', v)}
                label="Include videos in backup"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-100 p-3.5 dark:border-slate-800">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Last backup: <strong className="text-slate-700 dark:text-slate-200">{prefs.lastBackupAt}</strong> · 142 MB
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleBackupAction('backup')}
                disabled={backupBusy !== null}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-vela-teal px-3 py-2 text-xs font-semibold text-vela-deep hover:bg-vela-teal-light disabled:opacity-60"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {backupBusy === 'backup' ? 'Backing up…' : 'Back Up Now'}
              </button>
              <button
                type="button"
                onClick={() => handleBackupAction('restore')}
                disabled={backupBusy !== null}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-vela-deep dark:text-slate-200 disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {backupBusy === 'restore' ? 'Restoring…' : 'Restore Backup'}
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* E2EE Safety Number Dialog */}
      {safetyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="End-to-end encryption safety number"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-2xl dark:border-slate-700 dark:bg-vela-slate">
            <Lock className="mx-auto h-8 w-8 text-vela-teal" aria-hidden="true" />
            <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
              E2EE Safety Number
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Compare these 30 digits with your contact to confirm encryption keys match.
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-slate-100 p-4 font-mono text-xs font-semibold text-vela-midnight dark:bg-vela-deep dark:text-vela-teal-light">
              {safetyDigits.map((d, i) => (
                <span key={`${d}-${i}`}>{d}</span>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => copyText(safetyDigits.join(' '), 'Safety number')}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </button>
              <button
                type="button"
                onClick={() => {
                  setSafetyDigits(generateSafetyDigits());
                  showToast('Keys rotated (demo)');
                }}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-vela-teal/40 py-2 text-xs font-semibold text-vela-teal-dark dark:text-vela-teal-light"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Rotate
              </button>
            </div>
            <button
              type="button"
              onClick={() => setSafetyOpen(false)}
              className="mt-3 w-full rounded-xl bg-vela-midnight py-2 text-xs font-semibold text-white hover:bg-vela-navy"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* 2FA Setup Modal */}
      {twoFaModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Set up two-step verification"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleSave2FA}
            className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-vela-slate"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Enable 2FA PIN
              </h3>
              <button
                type="button"
                onClick={() => setTwoFaModalOpen(false)}
                aria-label="Close 2FA modal"
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinDraft}
              onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, ''))}
              placeholder="Enter 6-digit PIN"
              aria-label="6-digit 2FA PIN"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm tracking-widest dark:border-slate-700 dark:bg-vela-deep dark:text-white"
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinConfirm}
              onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, ''))}
              placeholder="Confirm 6-digit PIN"
              aria-label="Confirm 6-digit 2FA PIN"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm tracking-widest dark:border-slate-700 dark:bg-vela-deep dark:text-white"
            />
            <input
              type="text"
              value={hintDraft}
              onChange={(e) => setHintDraft(e.target.value)}
              placeholder="Optional recovery hint"
              aria-label="Recovery hint"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-vela-teal py-2.5 text-xs font-semibold text-vela-deep hover:bg-vela-teal-light"
            >
              Activate Two-Step Verification
            </button>
          </form>
        </div>
      )}

      {/* App Lock Preview Modal */}
      {lockPreviewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="App lock preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-vela-deep/95 p-4 backdrop-blur-md"
        >
          <div className="w-full max-w-xs space-y-4 rounded-3xl border border-slate-700 bg-vela-slate p-6 text-center text-white shadow-2xl">
            <Lock className="mx-auto h-10 w-10 text-vela-teal" aria-hidden="true" />
            <h3 className="text-lg font-bold">Vela is Locked</h3>
            <p className="text-xs text-slate-400">
              Preview PIN: <span className="font-mono text-vela-teal-light">{prefs.appLockPin}</span>
            </p>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={lockAttempt}
              onChange={(e) => setLockAttempt(e.target.value)}
              placeholder="Enter PIN to unlock"
              aria-label="Unlock PIN"
              className="w-full rounded-xl border border-slate-700 bg-vela-deep px-3 py-2.5 text-center text-sm tracking-widest text-white"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (lockAttempt === prefs.appLockPin) {
                    setLockPreviewOpen(false);
                    showToast('Unlocked successfully');
                  } else {
                    showToast('Incorrect PIN');
                  }
                }}
                className="flex-1 rounded-xl bg-vela-teal py-2 text-xs font-semibold text-vela-deep"
              >
                Unlock
              </button>
              <button
                type="button"
                onClick={() => setLockPreviewOpen(false)}
                className="rounded-xl border border-slate-600 px-3 py-2 text-xs text-slate-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Link Device Modal */}
      {linkDeviceOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Link new device"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleLinkDevice}
            className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-vela-slate"
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Link2 className="h-4 w-4 text-vela-teal" />
                Link New Device
              </h3>
              <button
                type="button"
                onClick={() => setLinkDeviceOpen(false)}
                aria-label="Close link device modal"
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Give this simulated companion session a friendly name.
            </p>
            <input
              type="text"
              value={newDeviceName}
              onChange={(e) => setNewDeviceName(e.target.value)}
              placeholder="e.g., iPad Pro (Safari)"
              aria-label="Device name"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-vela-midnight py-2.5 text-xs font-semibold text-white hover:bg-vela-navy"
            >
              Pair Device
            </button>
          </form>
        </div>
      )}

      {/* Report Contact Modal */}
      {reportTargetId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Report contact"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleReportSubmit}
            className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-vela-slate"
          >
            <div className="flex items-center gap-2 text-rose-500">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Report Contact
              </h3>
            </div>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              aria-label="Report reason"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
            >
              <option>Spam or unsolicited messages</option>
              <option>Impersonation or fake account</option>
              <option>Harassment or abuse</option>
              <option>Suspicious link or phishing</option>
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setReportTargetId(null)}
                className="flex-1 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-rose-600 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Subtle status footer */}
      <div className="flex flex-wrap items-center gap-3 px-1 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1">
          <UserCheck className="h-3.5 w-3.5 text-vela-teal" aria-hidden="true" />
          Profile verified locally
        </span>
        <span className="inline-flex items-center gap-1">
          <Bell className="h-3.5 w-3.5 text-vela-teal" aria-hidden="true" />
          Security alerts {prefs.securityAlerts ? 'on' : 'off'}
        </span>
        <span className="inline-flex items-center gap-1">
          <Check className="h-3.5 w-3.5 text-vela-teal" aria-hidden="true" />
          No payment services linked
        </span>
      </div>
    </div>
  );
}

export default SecurityDevicesPanel;

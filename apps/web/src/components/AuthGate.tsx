import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { api, ApiError, type AuthUserDto } from '../lib/api';
import { useVelaStore } from '../store/useVelaStore';

export interface AuthSession {
  token: string;
  user: AuthUserDto;
}

interface AuthGateProps {
  onAuthenticated?: (session: AuthSession) => void;
}

type AuthTab = 'signin' | 'register' | 'qr';

const AVATAR_COLORS = [
  '#1E3A8A',
  '#0D9488',
  '#0284C7',
  '#4F46E5',
  '#0F766E',
  '#7C3AED',
  '#334155',
];

function hashCode(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function QrMatrixSvg({ payload }: { payload: string }) {
  const cells = useMemo(() => {
    const size = 21;
    const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
    const safePayload = payload || 'VELA:LINK:LOADING';
    const seed = hashCode(safePayload);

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
          (seed ^
            (r * 73856093) ^
            (c * 19349663) ^
            safePayload.charCodeAt((r + c) % safePayload.length)) >>>
          0;
        grid[r][c] = val % 2 === 0;
      }
    }
    return grid;
  }, [payload]);

  return (
    <svg
      viewBox="0 0 21 21"
      className="h-44 w-44 rounded-2xl bg-white p-3 shadow-lg ring-1 ring-white/20"
      role="img"
      aria-label="QR login code for Vela"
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

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'V'
  );
}

export const AuthGate: React.FC<AuthGateProps> = ({ onAuthenticated }) => {
  const setSession = useVelaStore((s) => s.setSession);
  const showToast = useVelaStore((s) => s.showToast);

  const [tab, setTab] = useState<AuthTab>('signin');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sign In form state
  const [identifier, setIdentifier] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [showSignInPw, setShowSignInPw] = useState(false);

  // Register form state
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[0]);

  // Real QR Login state
  const [qrSessionId, setQrSessionId] = useState<string | null>(null);
  const [qrPayload, setQrPayload] = useState<string>('');
  const [qrStatus, setQrStatus] = useState<'idle' | 'loading' | 'pending' | 'approved' | 'expired' | 'error'>('idle');
  const [qrExpiresAt, setQrExpiresAt] = useState<number | null>(null);
  const [qrSecondsLeft, setQrSecondsLeft] = useState<number>(0);
  const [qrCopied, setQrCopied] = useState(false);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const completeAuth = useCallback(
    (token: string, user: AuthUserDto) => {
      setSession(token, user);
      onAuthenticated?.({ token, user });
    },
    [setSession, onAuthenticated]
  );

  // Create real QR login session on backend
  const createQrSession = useCallback(async () => {
    setQrStatus('loading');
    setError(null);
    setQrSessionId(null);
    setQrPayload('');
    try {
      const res = await api.createQrLogin();
      if (!mountedRef.current) return;
      const id = res.id || res.sessionId;
      setQrSessionId(id);
      setQrPayload(res.qrPayload || `VELA:LINK:${id}`);
      const expMs = res.expiresAt
        ? Date.parse(res.expiresAt)
        : Date.now() + (res.expiresInSec || 180) * 1000;
      setQrExpiresAt(expMs);
      setQrSecondsLeft(Math.max(0, Math.round((expMs - Date.now()) / 1000)));
      setQrStatus('pending');
    } catch (err) {
      if (!mountedRef.current) return;
      setQrStatus('error');
      setError(err instanceof Error ? err.message : 'Unable to reach server for QR login.');
    }
  }, []);

  // Initiate QR session when switching to QR tab
  useEffect(() => {
    if (tab === 'qr' && qrStatus === 'idle') {
      void createQrSession();
    }
  }, [tab, qrStatus, createQrSession]);

  // Countdown timer for QR expiration
  useEffect(() => {
    if (tab !== 'qr' || qrStatus !== 'pending' || !qrExpiresAt) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.round((qrExpiresAt - Date.now()) / 1000));
      setQrSecondsLeft(left);
      if (left <= 0) {
        setQrStatus('expired');
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [tab, qrStatus, qrExpiresAt]);

  // Poll real backend every 2 seconds for QR login approval
  useEffect(() => {
    if (tab !== 'qr' || qrStatus !== 'pending' || !qrSessionId) return;
    let cancelled = false;

    const poll = async () => {
      try {
        const res = await api.pollQrLogin(qrSessionId);
        if (cancelled || !mountedRef.current) return;
        if (res.status === 'approved' && res.token && res.user) {
          setQrStatus('approved');
          showToast('QR login approved!');
          completeAuth(res.token, res.user);
        } else if (res.status === 'expired') {
          setQrStatus('expired');
        }
      } catch {
        // Keep polling gently on transient errors while not expired
      }
    };

    const interval = window.setInterval(() => {
      void poll();
    }, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [tab, qrStatus, qrSessionId, completeAuth, showToast]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const idTrimmed = identifier.trim();
    if (!idTrimmed) {
      setError('Enter your @handle, email, or phone number.');
      return;
    }
    if (!signInPassword) {
      setError('Enter your password.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.login({
        identifier: idTrimmed,
        password: signInPassword,
        deviceLabel: 'Vela Web Client',
      });
      if (!res.ok || !res.token || !res.user) {
        setError(res.error || 'Sign in failed. Please check your credentials.');
        return;
      }
      completeAuth(res.token, res.user);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError(err.message || 'Invalid credentials. Please check your identifier and password.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const nameTrimmed = displayName.trim();
    const rawHandle = handle.trim().replace(/^@+/, '').toLowerCase();
    const phoneTrimmed = phone.trim();
    const emailTrimmed = email.trim();

    if (nameTrimmed.length < 2) {
      setError('Display name must be at least 2 characters.');
      return;
    }
    if (!/^[a-z0-9._-]{3,32}$/.test(rawHandle)) {
      setError('Handle must be 3–32 characters using letters, numbers, dots, underscores, or hyphens.');
      return;
    }
    if (emailTrimmed && !emailTrimmed.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (regPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.register({
        displayName: nameTrimmed,
        handle: `@${rawHandle}`,
        password: regPassword,
        phone: phoneTrimmed || undefined,
        email: emailTrimmed || undefined,
        avatarColor,
        deviceLabel: 'Vela Web Client',
      });
      if (!res.ok || !res.token || !res.user) {
        setError(res.error || 'Could not create your account.');
        return;
      }
      showToast(`Welcome to Vela, ${res.user.displayName}!`);
      completeAuth(res.token, res.user);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError(err.message || 'That handle, email, or phone number is already registered.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to create account right now.');
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const handleCopyQrPayload = () => {
    if (!qrPayload) return;
    navigator.clipboard?.writeText(qrPayload).catch(() => {});
    setQrCopied(true);
    showToast('Login QR code copied');
    window.setTimeout(() => {
      if (mountedRef.current) setQrCopied(false);
    }, 1800);
  };

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setError(null);
  };

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#0B1120] via-[#0F172A] to-[#1E3A8A] text-white flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 rounded-3xl overflow-hidden shadow-2xl border border-white/10 bg-[#0F172A]/90 backdrop-blur-xl">
        {/* Left Brand Showcase */}
        <div className="md:col-span-5 p-6 sm:p-7 md:p-8 bg-gradient-to-br from-[#1E3A8A] via-[#0F172A] to-[#0D9488] flex flex-col justify-between gap-5">
          <div>
            <BrandLogo size={40} showText className="[&_span:first-child]:text-white" />
            <h1 className="mt-5 text-xl sm:text-2xl md:text-3xl font-bold tracking-tight leading-tight">
              Real-time messaging, calls & moments — together.
            </h1>
            <p className="mt-2.5 text-xs sm:text-sm text-white/80 leading-relaxed">
              Every Vela account is securely persisted and authenticated with real-time Socket.IO sync and WebRTC calling.
            </p>
          </div>

          <div className="hidden sm:flex flex-col gap-2.5 text-xs text-white/85">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#5EEAD4] shrink-0" />
              <span>Authenticated multi-user SQLite sessions</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-[#5EEAD4] shrink-0" />
              <span>Salted scrypt passwords & revocable device tokens</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[#5EEAD4] shrink-0" />
              <span>Link additional browsers via real QR approval</span>
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="md:col-span-7 p-5 sm:p-7 md:p-8 flex flex-col justify-center">
          {/* Mode Tabs */}
          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-800/80 border border-white/5 mb-5"
            role="tablist"
            aria-label="Authentication mode"
          >
            {(
              [
                { id: 'signin', label: 'Sign In', icon: LogIn },
                { id: 'register', label: 'Create', icon: UserPlus },
                { id: 'qr', label: 'Link QR', icon: QrCode },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => switchTab(id)}
                className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  tab === id
                    ? 'bg-[#14B8A6] text-[#0F172A] shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>

          {/* Inline Error Alert */}
          {error && (
            <div
              role="alert"
              className="mb-4 px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* SIGN IN TAB */}
          {tab === 'signin' && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold tracking-tight">Welcome back</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Sign in with your <span className="text-slate-200">@handle</span>, email, or phone number.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label htmlFor="vela-login-id" className="block text-xs font-medium text-slate-300 mb-1">
                    Phone, Email, or @handle
                  </label>
                  <input
                    id="vela-login-id"
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="@alex or alex@example.com"
                    autoComplete="username"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800/80 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:border-[#14B8A6] focus:ring-1 focus:ring-[#14B8A6]/40 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="vela-login-pw" className="block text-xs font-medium text-slate-300 mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="vela-login-pw"
                      type={showSignInPw ? 'text' : 'password'}
                      value={signInPassword}
                      onChange={(e) => setSignInPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      required
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-800/80 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:border-[#14B8A6] focus:ring-1 focus:ring-[#14B8A6]/40 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignInPw((v) => !v)}
                      aria-label={showSignInPw ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                    >
                      {showSignInPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-[#14B8A6] hover:bg-[#5EEAD4] text-[#0F172A] font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                Sign In
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-center text-xs text-slate-400">
                New to Vela?{' '}
                <button
                  type="button"
                  onClick={() => switchTab('register')}
                  className="text-[#5EEAD4] hover:underline font-semibold"
                >
                  Create an account
                </button>
              </p>
            </form>
          )}

          {/* CREATE ACCOUNT TAB */}
          {tab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <h2 className="text-xl font-bold tracking-tight">Create your account</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Pick a unique @handle so friends can search and message you.
                </p>
              </div>

              {/* Live Avatar Preview + Color Picker */}
              <div className="flex items-center gap-3">
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0 ring-2 ring-[#14B8A6]/60 transition-colors"
                  style={{ backgroundColor: avatarColor }}
                >
                  {getInitials(displayName)}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {AVATAR_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setAvatarColor(color)}
                      aria-label={`Select avatar color ${color}`}
                      className={`w-6 h-6 rounded-full transition-transform ${
                        avatarColor === color
                          ? 'scale-110 ring-2 ring-white'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="vela-reg-name" className="block text-xs font-medium text-slate-300 mb-1">
                    Display Name *
                  </label>
                  <input
                    id="vela-reg-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Maya Lin"
                    autoComplete="name"
                    required
                    className="w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:border-[#14B8A6] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="vela-reg-handle" className="block text-xs font-medium text-slate-300 mb-1">
                    Unique @handle *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[#5EEAD4] font-semibold">
                      @
                    </span>
                    <input
                      id="vela-reg-handle"
                      type="text"
                      value={handle.replace(/^@+/, '')}
                      onChange={(e) =>
                        setHandle(e.target.value.replace(/^@+/, '').replace(/\s+/g, '').toLowerCase())
                      }
                      placeholder="maya_lin"
                      autoComplete="username"
                      required
                      className="w-full pl-7 pr-3 py-2 rounded-xl bg-slate-800/80 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:border-[#14B8A6] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="vela-reg-email" className="block text-xs font-medium text-slate-300 mb-1">
                    Email <span className="text-slate-500">(optional)</span>
                  </label>
                  <input
                    id="vela-reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="maya@example.com"
                    autoComplete="email"
                    className="w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:border-[#14B8A6] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="vela-reg-phone" className="block text-xs font-medium text-slate-300 mb-1">
                    Phone <span className="text-slate-500">(optional)</span>
                  </label>
                  <input
                    id="vela-reg-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 555 0100"
                    autoComplete="tel"
                    className="w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:border-[#14B8A6] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="vela-reg-pw" className="block text-xs font-medium text-slate-300 mb-1">
                    Password (min 6) *
                  </label>
                  <div className="relative">
                    <input
                      id="vela-reg-pw"
                      type={showRegPw ? 'text' : 'password'}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="••••••"
                      autoComplete="new-password"
                      minLength={6}
                      required
                      className="w-full px-3 py-2 pr-9 rounded-xl bg-slate-800/80 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:border-[#14B8A6] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPw((v) => !v)}
                      aria-label={showRegPw ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                    >
                      {showRegPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="vela-reg-cpw" className="block text-xs font-medium text-slate-300 mb-1">
                    Confirm Password *
                  </label>
                  <input
                    id="vela-reg-cpw"
                    type={showRegPw ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••"
                    autoComplete="new-password"
                    minLength={6}
                    required
                    className="w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:border-[#14B8A6] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-[#14B8A6] hover:bg-[#5EEAD4] text-[#0F172A] font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                Create Account
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-center text-xs text-slate-400">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchTab('signin')}
                  className="text-[#5EEAD4] hover:underline font-semibold"
                >
                  Sign in
                </button>
              </p>
            </form>
          )}

          {/* LINK WITH QR TAB */}
          {tab === 'qr' && (
            <div className="flex flex-col items-center text-center space-y-4">
              <div>
                <h2 className="text-xl font-bold tracking-tight">Link this device with QR</h2>
                <p className="text-xs text-slate-400 mt-1 max-w-sm">
                  Sign in on another browser/device → <span className="text-slate-200 font-medium">Contacts → My QR &amp; Link → Approve Login QR</span>
                </p>
              </div>

              <div className="relative">
                {qrStatus === 'loading' ? (
                  <div className="h-44 w-44 rounded-2xl bg-slate-800/80 border border-white/10 flex flex-col items-center justify-center gap-2">
                    <Loader2 className="w-6 h-6 animate-spin text-[#14B8A6]" />
                    <span className="text-[11px] text-slate-400">Generating QR...</span>
                  </div>
                ) : (
                  <div className={qrStatus === 'expired' ? 'opacity-30 blur-[1px]' : ''}>
                    <QrMatrixSvg payload={qrPayload} />
                  </div>
                )}

                {qrStatus === 'approved' && (
                  <div className="absolute inset-0 rounded-2xl bg-[#0F172A]/85 flex flex-col items-center justify-center gap-2">
                    <CheckCircle2 className="w-10 h-10 text-[#14B8A6]" />
                    <span className="text-xs font-semibold text-[#5EEAD4]">Approved! Signing in...</span>
                  </div>
                )}

                {qrStatus === 'expired' && (
                  <div className="absolute inset-0 rounded-2xl flex flex-col items-center justify-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-rose-600/90 text-xs font-semibold text-white shadow">
                      QR Expired
                    </span>
                  </div>
                )}
              </div>

              {qrPayload && (
                <div className="w-full max-w-xs flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-800/80 border border-white/10">
                  <code className="flex-1 min-w-0 truncate text-[11px] font-mono text-[#5EEAD4]">
                    {qrPayload}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyQrPayload}
                    aria-label="Copy login QR code"
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
                  >
                    {qrCopied ? <CheckCircle2 className="w-3.5 h-3.5 text-[#5EEAD4]" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-400">
                {qrStatus === 'pending' && (
                  <span className="inline-flex items-center gap-1.5 text-[#5EEAD4]">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Waiting for approval ({formatCountdown(qrSecondsLeft)})
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void createQrSession()}
                  disabled={qrStatus === 'loading'}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh QR
                </button>
              </div>
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#14B8A6]" />
              Persistent SQLite authentication
            </span>
            <span>Real accounts only</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthGate;

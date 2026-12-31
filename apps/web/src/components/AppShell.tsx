import React, { useState } from 'react';
import {
  Briefcase,
  Compass,
  Lock,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  Phone,
  Settings,
  Smile,
  Sparkles,
  Sun,
  Users,
  Video,
  X,
} from 'lucide-react';
import { NavTab, useVelaStore } from '../store/useVelaStore';
import { BrandLogo } from './BrandLogo';

interface AppShellProps {
  children: React.ReactNode;
  onSignOut?: () => void;
}

const DESKTOP_NAV_ITEMS: {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'chats', label: 'Chats', icon: MessageCircle },
  { id: 'calls', label: 'Calls', icon: Phone },
  { id: 'social', label: 'Social', icon: Video },
  { id: 'discover', label: 'Discover', icon: Compass },
  { id: 'business', label: 'Business', icon: Briefcase },
  { id: 'contacts', label: 'Contacts', icon: Users },
  { id: 'ai', label: 'Vela AI', icon: Sparkles },
];

const MOBILE_PRIMARY_TABS: {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'chats', label: 'Chats', icon: MessageCircle },
  { id: 'calls', label: 'Calls', icon: Phone },
  { id: 'social', label: 'Social', icon: Video },
  { id: 'discover', label: 'Discover', icon: Compass },
  { id: 'ai', label: 'AI', icon: Sparkles },
];

export const AppShell: React.FC<AppShellProps> = ({ children, onSignOut }) => {
  const {
    activeTab,
    setActiveTab,
    theme,
    toggleTheme,
    chats,
    contactRequests,
    callHistory,
    me,
    toast,
    serverConnected,
    utilities,
    setStickerStudioOpen,
    appLocked,
    setAppLocked,
    showToast,
    logout,
  } = useVelaStore();

  const [moreOpen, setMoreOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');

  const totalUnread = chats
    .filter((c) => !c.archived)
    .reduce((acc, c) => acc + c.unreadCount, 0);

  const pendingRequests = contactRequests?.incoming?.length || 0;

  const missedCalls = callHistory.filter((c) => c.direction === 'missed').length;

  const handleSignOutClick = () => {
    if (onSignOut) {
      onSignOut();
    } else {
      void logout();
    }
  };

  const fontClass = `vela-font-${utilities.fontSize || 'md'}`;
  const a11yClasses = [
    fontClass,
    utilities.highContrast ? 'vela-high-contrast' : '',
    utilities.reducedMotion ? 'vela-reduced-motion' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const isMoreActive = activeTab === 'business' || activeTab === 'contacts' || activeTab === 'me';

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    const expected = me.privacy.appLockPin || '1234';
    if (!me.privacy.appLockPin || pinInput === expected) {
      setAppLocked(false);
      setPinInput('');
      showToast('Vela unlocked');
    } else {
      showToast('Incorrect PIN');
      setPinInput('');
    }
  };

  return (
    <div
      className={`h-screen w-screen overflow-hidden flex flex-col md:flex-row bg-slate-100 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 ${a11yClasses}`}
    >
      {/* Desktop Left Navigation Rail */}
      <aside
        aria-label="Primary navigation"
        className="hidden md:flex flex-col items-center justify-between w-[72px] shrink-0 py-4 bg-gradient-to-b from-[#0F172A] via-[#131E3A] to-[#0F172A] text-slate-300 border-r border-white/10"
      >
        <div className="flex flex-col items-center gap-4 w-full">
          <button
            type="button"
            onClick={() => setActiveTab('chats')}
            aria-label="Go to Vela Chats"
            className="hover:scale-105 transition-transform rounded-xl"
          >
            <BrandLogo size={40} />
          </button>

          <nav className="flex flex-col items-center gap-1.5 w-full px-2">
            {DESKTOP_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  title={item.label}
                  className={`relative w-full h-11 rounded-xl flex items-center justify-center transition-all ${
                    isActive
                      ? 'bg-[#14B8A6]/20 text-[#5EEAD4] shadow-inner ring-1 ring-[#14B8A6]/40'
                      : 'text-slate-400 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {item.id === 'chats' && totalUnread > 0 && (
                    <span className="absolute top-1.5 right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#14B8A6] text-[#0F172A] text-[10px] font-bold flex items-center justify-center">
                      {totalUnread > 99 ? '99+' : totalUnread}
                    </span>
                  )}
                  {item.id === 'calls' && missedCalls > 0 && (
                    <span className="absolute top-1.5 right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                      {missedCalls}
                    </span>
                  )}
                  {item.id === 'contacts' && pendingRequests > 0 && (
                    <span className="absolute top-1.5 right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-amber-400 text-[#0F172A] text-[9px] font-bold flex items-center justify-center">
                      {pendingRequests}
                    </span>
                  )}
                  {item.id === 'ai' && (
                    <span className="absolute bottom-1.5 right-2 w-1.5 h-1.5 rounded-full bg-[#5EEAD4] animate-pulse" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-2.5 w-full px-2">
          <div
            title={serverConnected ? 'Connected live to Vela server' : 'Reconnecting to Vela server...'}
            className="flex items-center gap-1.5 text-[10px] text-slate-400"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                serverConnected ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            <span className="sr-only">
              {serverConnected ? 'Server connected' : 'Reconnecting'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setStickerStudioOpen(true)}
            aria-label="Open Sticker Studio"
            title="Sticker & Theme Studio"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Smile className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('me')}
            aria-label="Me, Profile and Settings"
            title="Me — Profile, Security, Devices & Utilities"
            className={`relative w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold text-white transition-transform hover:scale-105 ${
              activeTab === 'me'
                ? 'ring-2 ring-[#14B8A6] ring-offset-2 ring-offset-[#0F172A]'
                : ''
            }`}
            style={{ backgroundColor: me.avatarColor }}
          >
            {me.name
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
            <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#0F172A]" />
          </button>

          <button
            type="button"
            onClick={handleSignOutClick}
            aria-label="Sign out"
            title="Sign out"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex min-w-0 min-h-0 overflow-hidden pb-16 md:pb-0">
        {children}
      </main>

      {/* Mobile Bottom Tab Bar (<768px) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 pb-safe bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-lg border-t border-slate-200 dark:border-white/10"
      >
        <div className="grid grid-cols-6 h-16 px-1">
          {MOBILE_PRIMARY_TABS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMoreOpen(false);
                }}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                  isActive
                    ? 'text-[#1E3A8A] dark:text-[#5EEAD4]'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
                {item.id === 'chats' && totalUnread > 0 && (
                  <span className="absolute top-1.5 right-3 min-w-[16px] h-4 px-1 rounded-full bg-[#14B8A6] text-[#0F172A] text-[9px] font-bold flex items-center justify-center">
                    {totalUnread > 9 ? '9+' : totalUnread}
                  </span>
                )}
                {item.id === 'calls' && missedCalls > 0 && (
                  <span className="absolute top-1.5 right-3 min-w-[14px] h-3.5 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {missedCalls}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-label="More navigation options"
            aria-expanded={moreOpen}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              isMoreActive || moreOpen
                ? 'text-[#1E3A8A] dark:text-[#5EEAD4]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {moreOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Mobile More Drawer */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-white dark:bg-[#0F172A] border-t border-slate-200 dark:border-white/10 p-5 pb-8 animate-vela-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <BrandLogo size={28} />
                <span className="font-semibold text-base">More in Vela</span>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close drawer"
                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-4">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('business');
                  setMoreOpen(false);
                }}
                className={`p-3 rounded-2xl border flex flex-col items-center gap-2 text-xs font-medium ${
                  activeTab === 'business'
                    ? 'bg-[#14B8A6]/15 border-[#14B8A6] text-[#0D9488] dark:text-[#5EEAD4]'
                    : 'border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5'
                }`}
              >
                <Briefcase className="w-5 h-5" />
                Business
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('contacts');
                  setMoreOpen(false);
                }}
                className={`p-3 rounded-2xl border flex flex-col items-center gap-2 text-xs font-medium ${
                  activeTab === 'contacts'
                    ? 'bg-[#14B8A6]/15 border-[#14B8A6] text-[#0D9488] dark:text-[#5EEAD4]'
                    : 'border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5'
                }`}
              >
                <Users className="w-5 h-5" />
                Contacts
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('me');
                  setMoreOpen(false);
                }}
                className={`p-3 rounded-2xl border flex flex-col items-center gap-2 text-xs font-medium ${
                  activeTab === 'me'
                    ? 'bg-[#14B8A6]/15 border-[#14B8A6] text-[#0D9488] dark:text-[#5EEAD4]'
                    : 'border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5'
                }`}
              >
                <Settings className="w-5 h-5" />
                Me & Settings
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setStickerStudioOpen(true);
                  setMoreOpen(false);
                }}
                className="flex-1 py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-white/10 flex items-center justify-center gap-2 text-xs font-medium"
              >
                <Smile className="w-4 h-4 text-[#14B8A6]" />
                Sticker Studio
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="flex-1 py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-white/10 flex items-center justify-center gap-2 text-xs font-medium"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-[#1E3A8A]" />
                )}
                {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                handleSignOutClick();
              }}
              className="mt-2.5 w-full py-2.5 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 dark:text-rose-400 flex items-center justify-center gap-2 text-xs font-semibold transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* App Lock Overlay */}
      {appLocked && (
        <div className="fixed inset-0 z-[90] bg-[#0B1120]/95 backdrop-blur-xl flex items-center justify-center p-6">
          <form
            onSubmit={handleUnlock}
            className="w-full max-w-xs rounded-3xl bg-slate-900 border border-white/10 p-6 text-center text-white shadow-2xl"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#14B8A6]/20 text-[#5EEAD4] flex items-center justify-center mx-auto mb-3">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-semibold mb-1">Vela is Locked</h2>
            <p className="text-xs text-slate-400 mb-4">
              Enter your App Lock PIN{me.privacy.appLockPin ? '' : ' (demo: any / 1234)'}
            </p>
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="••••"
              className="w-full text-center tracking-[0.5em] text-lg px-4 py-2.5 rounded-xl bg-white/10 border border-white/15 mb-4 focus:outline-none"
              autoFocus
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#14B8A6] text-[#0F172A] font-semibold text-sm hover:bg-[#5EEAD4] transition-colors"
            >
              Unlock Vela
            </button>
          </form>
        </div>
      )}

      {/* Global Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-full bg-[#0F172A] dark:bg-[#14B8A6] text-white dark:text-[#0F172A] text-sm font-medium shadow-xl border border-white/10 animate-vela-in"
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export default AppShell;

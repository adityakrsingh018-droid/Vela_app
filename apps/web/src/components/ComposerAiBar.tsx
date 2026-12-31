import React, { useEffect, useState } from 'react';
import {
  Bold,
  CalendarClock,
  Globe,
  Loader2,
  PenTool,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { useVelaStore } from '../store/useVelaStore';

interface ComposerAiBarProps {
  draft?: string;
  recentMessages?: string[];
  onApplyText?: (text: string) => void;
  onQuickSend?: (text: string) => void;
  onOpenCatchUp?: () => void;
  onToggleFormatting?: () => void;
  formattingOpen?: boolean;
  onOpenSchedule?: () => void;
}

const TONES: {
  id: 'professional' | 'casual' | 'short' | 'friendly' | 'translate';
  label: string;
}[] = [
  { id: 'professional', label: 'Professional' },
  { id: 'casual', label: 'Casual' },
  { id: 'short', label: 'Short' },
  { id: 'friendly', label: 'Friendly' },
  { id: 'translate', label: 'Translate' },
];

export const ComposerAiBar: React.FC<ComposerAiBarProps> = ({
  draft = '',
  recentMessages = [],
  onApplyText = () => {},
  onQuickSend = () => {},
  onOpenCatchUp,
  onToggleFormatting,
  formattingOpen,
  onOpenSchedule,
}) => {
  const { aiDemoMode, setAiDemoMode, showToast } = useVelaStore();
  const [replies, setReplies] = useState<string[]>([]);
  const [showToneMenu, setShowToneMenu] = useState(false);
  const [showWriteAssist, setShowWriteAssist] = useState(false);
  const [assistPrompt, setAssistPrompt] = useState('');
  const [rewriting, setRewriting] = useState(false);
  const [assisting, setAssisting] = useState(false);
  const [detectedLang, setDetectedLang] = useState<{
    language: string;
    code: string;
  } | null>(null);

  const lastKey = recentMessages.slice(-2).join('|');

  useEffect(() => {
    let active = true;
    void api.smartReplies(recentMessages).then((res) => {
      if (!active) return;
      setReplies(res.data.slice(0, 3));
      setAiDemoMode(res.demoMode);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastKey]);

  // Debounced AI language detection pill when user types
  useEffect(() => {
    const clean = draft.trim();
    if (clean.length < 4) {
      setDetectedLang(null);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      void api.detectLanguage(clean).then((res) => {
        if (!active) return;
        setDetectedLang({ language: res.data.language, code: res.data.code });
      });
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [draft]);

  const handleRewrite = async (
    tone: 'professional' | 'casual' | 'short' | 'friendly' | 'translate'
  ) => {
    if (!draft.trim()) {
      showToast('Type a draft first to rewrite');
      setShowToneMenu(false);
      return;
    }
    setRewriting(true);
    const res = await api.rewriteTone(draft, tone);
    setAiDemoMode(res.demoMode);
    onApplyText(res.data);
    setRewriting(false);
    setShowToneMenu(false);
  };

  const handleWriteAssist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assistPrompt.trim()) return;
    setAssisting(true);
    const res = await api.aiWriteAssist(assistPrompt.trim());
    setAiDemoMode(res.demoMode);
    onApplyText(res.data);
    setAssisting(false);
    setAssistPrompt('');
    setShowWriteAssist(false);
  };

  return (
    <div className="px-3 md:px-4 pt-2 pb-1.5 flex flex-col gap-1.5 relative border-b border-slate-100/70 dark:border-white/5">
      {/* Row 1: Gemini Smart Replies (horizontally scrollable, never overlaps buttons) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <div className="inline-flex items-center gap-1 shrink-0 text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded-full bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#5EEAD4]">
          <Sparkles className="w-3 h-3" />
          <span>AI</span>
          {aiDemoMode && (
            <span className="ml-0.5 text-[9px] px-1 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 normal-case tracking-normal">
              demo
            </span>
          )}
        </div>

        {detectedLang && (
          <span
            title={`Detected language: ${detectedLang.language}`}
            className="inline-flex items-center gap-1 shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border border-indigo-500/20"
          >
            <Globe className="w-2.5 h-2.5" />
            {detectedLang.code.toUpperCase()}
          </span>
        )}

        {replies.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => onQuickSend(chip)}
            className="shrink-0 px-2.5 py-1 rounded-full text-xs whitespace-nowrap bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10 hover:border-[#14B8A6] hover:text-[#0D9488] dark:hover:text-[#5EEAD4] transition-colors"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Row 2: Composer & AI Action Toolbar (separate clean row, zero overlap) */}
      <div className="flex items-center justify-between gap-2 relative">
        <div className="flex items-center gap-1">
          {onToggleFormatting && (
            <button
              type="button"
              onClick={onToggleFormatting}
              aria-label="Toggle formatting toolbar"
              title="Rich formatting"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                formattingOpen
                  ? 'bg-[#14B8A6]/20 text-[#0D9488] dark:text-[#5EEAD4]'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Bold className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Format</span>
            </button>
          )}

          {onOpenSchedule && (
            <button
              type="button"
              onClick={onOpenSchedule}
              aria-label="Schedule message"
              title="Schedule message"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <CalendarClock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Schedule</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 relative">
          {onOpenCatchUp && (
            <button
              type="button"
              onClick={onOpenCatchUp}
              aria-label="Summarize conversation"
              title="Catch me up digest"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-[#14B8A6] border border-transparent transition-colors"
            >
              <Sparkles className="w-3 h-3 text-[#14B8A6]" />
              <span>Digest</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setShowWriteAssist((v) => !v);
              setShowToneMenu(false);
            }}
            aria-label="AI writing assistant"
            title="AI Writing Assist"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#5EEAD4] hover:bg-[#14B8A6]/25 transition-colors"
          >
            <PenTool className="w-3 h-3" />
            <span>Assist</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowToneMenu((v) => !v);
              setShowWriteAssist(false);
            }}
            aria-expanded={showToneMenu}
            aria-label="Rewrite draft with Gemini tone options"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#1E3A8A]/10 dark:bg-[#1E3A8A]/45 text-[#1E3A8A] dark:text-[#93C5FD] hover:bg-[#1E3A8A]/20 transition-colors"
          >
            {rewriting ? (
              <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Wand2 className="w-3 h-3" />
          )}
          <span>Rewrite</span>
        </button>

        {showToneMenu && (
          <div
            role="menu"
            aria-label="Tone rewrite options"
            className="fixed md:absolute right-4 md:right-0 bottom-28 md:bottom-9 z-40 w-44 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/15 shadow-xl p-1.5 space-y-0.5 animate-vela-in"
          >
            {TONES.map((t) => (
              <button
                key={t.id}
                type="button"
                role="menuitem"
                onClick={() => void handleRewrite(t.id)}
                className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-[#14B8A6]/15 hover:text-[#0D9488] dark:hover:text-[#5EEAD4] transition-colors"
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {showWriteAssist && (
          <form
            onSubmit={handleWriteAssist}
            className="fixed md:absolute right-4 md:right-0 bottom-28 md:bottom-9 z-40 w-72 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/15 shadow-2xl p-3 space-y-2 animate-vela-in"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#14B8A6]" />
                AI Writing Assist
              </span>
              <button
                type="button"
                onClick={() => setShowWriteAssist(false)}
                aria-label="Close writing assist"
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              value={assistPrompt}
              onChange={(e) => setAssistPrompt(e.target.value)}
              placeholder="e.g., polite update moving meeting to 5pm"
              className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={!assistPrompt.trim() || assisting}
              className="w-full py-1.5 rounded-lg text-xs font-semibold bg-[#1E3A8A] dark:bg-[#14B8A6] text-white dark:text-[#0F172A] disabled:opacity-50 inline-flex items-center justify-center gap-1"
            >
              {assisting && <Loader2 className="w-3 h-3 animate-spin" />}
              Draft with AI
            </button>
          </form>
        )}
        </div>
      </div>
    </div>
  );
};

export default ComposerAiBar;

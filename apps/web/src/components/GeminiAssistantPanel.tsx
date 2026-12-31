import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  Languages,
  MessageSquare,
  Mic,
  PenLine,
  Plane,
  Search,
  Send,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useVelaStore, AiChatMessage } from '../store/useVelaStore';
import { api } from '../lib/api';

type AiWorkspaceTab = 'chat' | 'tools' | 'search' | 'creative';

const QUICK_LAUNCHERS: Array<{
  label: string;
  desc: string;
  prompt: string;
  feature: AiChatMessage['feature'];
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    label: 'Summarize',
    desc: 'Catch up on unread chats',
    prompt: 'Summarize my unread chats and highlight action items.',
    feature: 'summarize',
    icon: FileText,
  },
  {
    label: 'Translate',
    desc: 'Clean bilingual translation',
    prompt: 'Translate "¡Nos vemos mañana en la cafetería!" to English.',
    feature: 'translate',
    icon: Languages,
  },
  {
    label: 'Draft Message',
    desc: 'Polish tone & clarity',
    prompt: 'Draft a friendly message inviting the team to a 4 PM demo.',
    feature: 'draft',
    icon: PenLine,
  },
  {
    label: 'Plan Trip',
    desc: 'Quick weekend itinerary',
    prompt: 'Plan a relaxed 3-day Kyoto itinerary with food highlights.',
    feature: 'plan',
    icon: Plane,
  },
];

function detectLanguage(text: string): string {
  if (/[\u3040-\u30ff]/.test(text)) return 'Japanese';
  if (/[\u4e00-\u9fff]/.test(text)) return 'Chinese';
  if (/[\u0600-\u06ff]/.test(text)) return 'Arabic';
  if (/[¡¿ñáéíóú]/i.test(text) || /\b(hola|gracias|mañana|ramen)\b/i.test(text))
    return 'Spanish';
  if (/\b(bonjour|merci|demain|café)\b/i.test(text)) return 'French';
  return 'English';
}

export function GeminiAssistantPanel() {
  const aiMessages = useVelaStore((s) => s.aiMessages);
  const aiDemoMode = useVelaStore((s) => s.aiDemoMode);
  const setAiDemoMode = useVelaStore((s) => s.setAiDemoMode);
  const sendAiPrompt = useVelaStore((s) => s.sendAiPrompt);
  const clearAiMessages = useVelaStore((s) => s.clearAiMessages);
  const chats = useVelaStore((s) => s.chats);
  const messages = useVelaStore((s) => s.messages);
  const contacts = useVelaStore((s) => s.contacts);
  const moments = useVelaStore((s) => s.moments);
  const selectChat = useVelaStore((s) => s.selectChat);
  const setActiveTab = useVelaStore((s) => s.setActiveTab);
  const updateProfile = useVelaStore((s) => s.updateProfile);
  const showToast = useVelaStore((s) => s.showToast);

  const [tab, setTab] = useState<AiWorkspaceTab>('chat');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  // Smart Reply tester
  const [smartInput, setSmartInput] = useState('Are you free for the design review at 4 PM?');
  const [smartReplies, setSmartReplies] = useState<string[]>([]);

  // Rewrite / Tone Adjuster
  const [rewriteInput, setRewriteInput] = useState('Hey can we push the demo to tomorrow because I need more polish!');
  const [rewriteTone, setRewriteTone] = useState<'professional' | 'casual' | 'short' | 'translate'>('professional');
  const [rewriteOutput, setRewriteOutput] = useState('');

  // Translate & Language Detection
  const [translateInput, setTranslateInput] = useState('¡Hola! ¿Nos vemos mañana en la cafetería?');
  const [targetLang, setTargetLang] = useState('English');
  const [translateOutput, setTranslateOutput] = useState('');

  // Chat Catch-Up / Summary
  const [summaryChatId, setSummaryChatId] = useState(chats[0]?.id || 'chat-launch-team');
  const [summaryResult, setSummaryResult] = useState<{ summary: string; actionItems: string[] } | null>(null);

  // Voice Note Transcription
  const [voiceDuration, setVoiceDuration] = useState(18);
  const [transcriptResult, setTranscriptResult] = useState<{ transcript: string; summary: string } | null>(null);

  // AI Search
  const [aiQuery, setAiQuery] = useState('');

  // AI Creative (Caption + Avatar/Sticker)
  const [captionContext, setCaptionContext] = useState('Evening coastal walk under a neon-teal sky');
  const [captionResult, setCaptionResult] = useState('');
  const [avatarPrompt, setAvatarPrompt] = useState('Minimalist midnight blue explorer emblem');
  const [avatarSvg, setAvatarSvg] = useState<string | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [aiMessages.length]);

  const handleSend = async (prompt: string, feature: AiChatMessage['feature'] = 'chat') => {
    const clean = prompt.trim();
    if (!clean || sending) return;
    setSending(true);
    setInput('');
    try {
      await sendAiPrompt(clean, feature);
    } finally {
      setSending(false);
    }
  };

  const searchHits = useMemo(() => {
    const q = aiQuery.trim().toLowerCase();
    if (!q) return { chats: [], contacts: [], moments: [] };
    return {
      chats: chats.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.lastMessage.toLowerCase().includes(q)
      ),
      contacts: contacts.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.handle.toLowerCase().includes(q) ||
          c.bio.toLowerCase().includes(q)
      ),
      moments: moments.filter(
        (m) =>
          m.text.toLowerCase().includes(q) ||
          m.authorName.toLowerCase().includes(q)
      ),
    };
  }, [aiQuery, chats, contacts, moments]);

  const detectedLang = detectLanguage(translateInput);

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-vela-deep">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white/80 px-5 py-4 backdrop-blur dark:border-slate-800 dark:bg-vela-deep/80">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-vela-midnight to-vela-teal text-white shadow-md">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-slate-900 dark:text-white">
                Vela AI Workspace
              </h1>
              {aiDemoMode && (
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                  Demo Mode
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              15 Gemini-powered tools · Chat, Rewrite, Translate, Summaries, Search & Media
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'chat', label: 'AI Chat' },
              { id: 'tools', label: 'Writing & Voice' },
              { id: 'search', label: 'AI Search' },
              { id: 'creative', label: 'Creators & Media' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                tab === t.id
                  ? 'bg-vela-midnight text-white dark:bg-vela-teal dark:text-vela-deep'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
          {tab === 'chat' && (
            <button
              type="button"
              onClick={clearAiMessages}
              aria-label="Clear assistant conversation"
              className="ml-1 inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-rose-500 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
      </header>

      {/* TAB 1: Multi-Turn AI Chat */}
      {tab === 'chat' && (
        <>
          <div className="border-b border-slate-200/70 bg-white/50 px-5 py-3 dark:border-slate-800/70 dark:bg-vela-slate/30">
            <div className="mx-auto grid max-w-3xl grid-cols-2 gap-2.5 sm:grid-cols-4">
              {QUICK_LAUNCHERS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => void handleSend(item.prompt, item.feature)}
                    className="flex flex-col items-start rounded-2xl border border-slate-200/80 bg-white p-3 text-left shadow-sm transition hover:border-vela-teal/70 hover:shadow dark:border-slate-800 dark:bg-vela-slate"
                  >
                    <Icon className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                    <span className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                      {item.label}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">{item.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-5 md:px-6">
            <div className="mx-auto max-w-3xl space-y-4">
              {aiMessages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[85%] rounded-3xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                        isUser
                          ? 'rounded-br-md bg-gradient-to-br from-vela-midnight to-vela-navy text-white'
                          : 'rounded-bl-md border border-slate-200/80 bg-white text-slate-800 dark:border-slate-800 dark:bg-vela-slate dark:text-slate-100'
                      }`}
                    >
                      {!isUser && (
                        <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold text-vela-teal-dark dark:text-vela-teal-light">
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          Vela AI
                        </div>
                      )}
                      <p className="whitespace-pre-line">{msg.text}</p>
                    </div>
                  </div>
                );
              })}
              {sending && (
                <div className="flex justify-start">
                  <div className="rounded-3xl border border-slate-200/80 bg-white px-4 py-3 text-xs text-slate-500 shadow-sm dark:border-slate-800 dark:bg-vela-slate dark:text-slate-300">
                    Vela AI is thinking…
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>
          </div>

          <div className="border-t border-slate-200/80 bg-white/90 px-4 py-3 pb-20 backdrop-blur dark:border-slate-800 dark:bg-vela-deep/90 md:pb-4">
            <div className="mx-auto max-w-3xl space-y-2.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend(input, 'chat');
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask Vela AI anything…"
                  aria-label="Prompt for Vela AI Assistant"
                  className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-vela-teal focus:outline-none dark:border-slate-700 dark:bg-vela-slate dark:text-white"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || sending}
                  aria-label="Send prompt to Vela AI"
                  className="flex h-10 w-10 items-center justify-center rounded-2xl bg-vela-teal text-vela-deep shadow transition hover:bg-vela-teal-light disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </>
      )}

      {/* TAB 2: Writing, Replies, Translation, Catch-Up & Voice Transcription */}
      {tab === 'tools' && (
        <div className="flex-1 overflow-y-auto px-4 py-6 pb-24 md:px-8">
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Smart Reply Tester */}
            <section className="space-y-3 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <MessageSquare className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                Smart Reply Tester
              </h2>
              <input
                type="text"
                value={smartInput}
                onChange={(e) => setSmartInput(e.target.value)}
                aria-label="Incoming message for smart replies"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              />
              <button
                type="button"
                onClick={async () => {
                  const res = await api.smartReplies([smartInput]);
                  setSmartReplies(res.data);
                  setAiDemoMode(res.demoMode);
                }}
                className="rounded-xl bg-vela-midnight px-4 py-2 text-xs font-semibold text-white hover:bg-vela-navy"
              >
                Generate Suggestions
              </button>
              {smartReplies.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {smartReplies.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(r).catch(() => undefined);
                        showToast('Copied smart reply');
                      }}
                      className="rounded-full border border-vela-teal/40 bg-vela-teal/10 px-3 py-1.5 text-xs font-medium text-vela-teal-dark dark:text-vela-teal-light"
                    >
                      {r}
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* AI Rewrite / Tone Adjuster */}
            <section className="space-y-3 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Wand2 className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                AI Rewrite & Tone Adjuster
              </h2>
              <textarea
                rows={2}
                value={rewriteInput}
                onChange={(e) => setRewriteInput(e.target.value)}
                aria-label="Draft text to rewrite"
                className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              />
              <div className="flex flex-wrap items-center gap-2">
                {(['professional', 'casual', 'short', 'translate'] as const).map((tone) => (
                  <button
                    key={tone}
                    type="button"
                    onClick={() => setRewriteTone(tone)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize ${
                      rewriteTone === tone
                        ? 'bg-vela-teal text-vela-deep'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {tone}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.rewriteTone(rewriteInput, rewriteTone);
                    setRewriteOutput(res.data);
                    setAiDemoMode(res.demoMode);
                  }}
                  className="ml-auto rounded-xl bg-vela-midnight px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  Rewrite
                </button>
              </div>
              {rewriteOutput && (
                <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-vela-deep dark:text-slate-200">
                  {rewriteOutput}
                </p>
              )}
            </section>

            {/* AI Translation & Language Detection */}
            <section className="space-y-3 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <Languages className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                  Translation & Language Detection
                </h2>
                <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                  Detected: {detectedLang}
                </span>
              </div>
              <textarea
                rows={2}
                value={translateInput}
                onChange={(e) => setTranslateInput(e.target.value)}
                aria-label="Text to translate"
                className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              />
              <div className="flex items-center gap-2">
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  aria-label="Target language"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                >
                  <option>English</option>
                  <option>Spanish</option>
                  <option>French</option>
                  <option>Japanese</option>
                  <option>Chinese</option>
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.translateMessage(translateInput, targetLang);
                    setTranslateOutput(res.data);
                    setAiDemoMode(res.demoMode);
                  }}
                  className="rounded-xl bg-vela-teal px-4 py-1.5 text-xs font-semibold text-vela-deep"
                >
                  Translate
                </button>
              </div>
              {translateOutput && (
                <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-vela-deep dark:text-slate-200">
                  {translateOutput}
                </p>
              )}
            </section>

            {/* Chat Catch-Up & Voice Transcription */}
            <section className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
              <div className="space-y-2.5">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <FileText className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                  Chat Catch-Up / Summary
                </h2>
                <div className="flex gap-2">
                  <select
                    value={summaryChatId}
                    onChange={(e) => setSummaryChatId(e.target.value)}
                    aria-label="Select chat to summarize"
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                  >
                    {chats.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      const chat = chats.find((c) => c.id === summaryChatId);
                      const list = (messages[summaryChatId] || []).map((m) => ({
                        senderName: m.senderName,
                        text: m.text,
                      }));
                      const res = await api.catchMeUp(chat?.name || 'Chat', list);
                      setSummaryResult(res.data);
                      setAiDemoMode(res.demoMode);
                    }}
                    className="rounded-xl bg-vela-midnight px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    Summarize
                  </button>
                </div>
                {summaryResult && (
                  <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-vela-deep dark:text-slate-200">
                    <p>{summaryResult.summary}</p>
                    <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-slate-500 dark:text-slate-400">
                      {summaryResult.actionItems.map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <Mic className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                  Voice Note Transcription Launcher
                </h2>
                <div className="flex items-center gap-2">
                  <select
                    value={voiceDuration}
                    onChange={(e) => setVoiceDuration(Number(e.target.value))}
                    aria-label="Sample voice note duration"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                  >
                    <option value={12}>12s sample note</option>
                    <option value={18}>18s team update</option>
                    <option value={45}>45s meeting recap</option>
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await api.transcribeVoice(voiceDuration);
                      setTranscriptResult(res.data);
                      setAiDemoMode(res.demoMode);
                    }}
                    className="rounded-xl bg-vela-teal px-3.5 py-1.5 text-xs font-semibold text-vela-deep"
                  >
                    Transcribe
                  </button>
                </div>
                {transcriptResult && (
                  <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-vela-deep">
                    <p className="text-slate-700 dark:text-slate-200">{transcriptResult.transcript}</p>
                    <p className="mt-1 text-[11px] font-medium text-vela-teal-dark dark:text-vela-teal-light">
                      Summary: {transcriptResult.summary}
                    </p>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: AI-Powered Search Across Chats, Contacts & Moments */}
      {tab === 'search' && (
        <div className="flex-1 overflow-y-auto px-4 py-6 pb-24 md:px-8">
          <div className="mx-auto max-w-3xl space-y-5">
            <div className="relative">
              <Search
                className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-vela-teal"
                aria-hidden="true"
              />
              <input
                type="search"
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                placeholder="Search across chats, accounts, contacts, and Moments posts…"
                aria-label="AI-powered search"
                className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm dark:border-slate-800 dark:bg-vela-slate dark:text-white"
              />
            </div>

            {!aiQuery.trim() ? (
              <div className="rounded-3xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Try searching for <strong className="text-vela-teal">demo</strong>,{' '}
                <strong className="text-vela-teal">Maya</strong>, or{' '}
                <strong className="text-vela-teal">Kyoto</strong>.
              </div>
            ) : (
              <div className="space-y-4">
                {searchHits.chats.length > 0 && (
                  <section className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Chats ({searchHits.chats.length})
                    </h3>
                    {searchHits.chats.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          selectChat(c.id);
                          setActiveTab('chats');
                        }}
                        className="block w-full rounded-2xl border border-slate-200/80 bg-white p-3.5 text-left hover:border-vela-teal dark:border-slate-800 dark:bg-vela-slate"
                      >
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {c.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{c.lastMessage}</p>
                      </button>
                    ))}
                  </section>
                )}

                {searchHits.contacts.length > 0 && (
                  <section className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Accounts & Contacts ({searchHits.contacts.length})
                    </h3>
                    {searchHits.contacts.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-2xl border border-slate-200/80 bg-white p-3.5 dark:border-slate-800 dark:bg-vela-slate"
                      >
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {c.name} <span className="font-normal text-slate-500">{c.handle}</span>
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{c.bio}</p>
                      </div>
                    ))}
                  </section>
                )}

                {searchHits.moments.length > 0 && (
                  <section className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Moments Posts ({searchHits.moments.length})
                    </h3>
                    {searchHits.moments.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setActiveTab('social')}
                        className="block w-full rounded-2xl border border-slate-200/80 bg-white p-3.5 text-left hover:border-vela-teal dark:border-slate-800 dark:bg-vela-slate"
                      >
                        <p className="text-xs font-semibold text-vela-teal-dark dark:text-vela-teal-light">
                          {m.authorName}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-200">{m.text}</p>
                      </button>
                    ))}
                  </section>
                )}

                {searchHits.chats.length === 0 &&
                  searchHits.contacts.length === 0 &&
                  searchHits.moments.length === 0 && (
                    <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                      No results found for “{aiQuery}”.
                    </p>
                  )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: AI Content Assistance, Avatar & Sticker Generator */}
      {tab === 'creative' && (
        <div className="flex-1 overflow-y-auto px-4 py-6 pb-24 md:px-8">
          <div className="mx-auto grid max-w-4xl grid-cols-1 gap-5 md:grid-cols-2">
            <section className="space-y-3 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <PenLine className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                AI Content & Caption Assistant
              </h2>
              <textarea
                rows={3}
                value={captionContext}
                onChange={(e) => setCaptionContext(e.target.value)}
                placeholder="Describe your photo, video, or Moment idea…"
                aria-label="Moment context for AI caption"
                className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              />
              <button
                type="button"
                onClick={async () => {
                  const res = await api.aiCaption(captionContext);
                  setCaptionResult(res.data);
                  setAiDemoMode(res.demoMode);
                }}
                className="w-full rounded-xl bg-vela-midnight py-2 text-xs font-semibold text-white hover:bg-vela-navy"
              >
                Generate Post Caption
              </button>
              {captionResult && (
                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-vela-deep dark:text-slate-200">
                  <p>{captionResult}</p>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(captionResult).catch(() => undefined);
                      showToast('Caption copied');
                    }}
                    className="mt-2 text-[11px] font-semibold text-vela-teal hover:underline"
                  >
                    Copy caption
                  </button>
                </div>
              )}
            </section>

            <section className="space-y-3 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Sparkles className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                AI Avatar & Sticker Generator
              </h2>
              <textarea
                rows={3}
                value={avatarPrompt}
                onChange={(e) => setAvatarPrompt(e.target.value)}
                placeholder="Describe an avatar or sticker emblem…"
                aria-label="AI avatar or sticker prompt"
                className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              />
              <button
                type="button"
                onClick={async () => {
                  const res = await api.aiAvatar(avatarPrompt);
                  setAvatarSvg(res.data.svg);
                  setAiDemoMode(res.demoMode);
                }}
                className="w-full rounded-xl bg-vela-teal py-2 text-xs font-semibold text-vela-deep hover:bg-vela-teal-light"
              >
                Generate Avatar / Sticker
              </button>
              {avatarSvg && (
                <div className="flex flex-col items-center gap-2 rounded-2xl bg-slate-50 p-4 dark:bg-vela-deep">
                  <img
                    src={`data:image/svg+xml;utf8,${encodeURIComponent(avatarSvg)}`}
                    alt="Generated AI avatar or sticker"
                    className="h-24 w-24 rounded-3xl shadow-md"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      updateProfile({
                        avatar: `data:image/svg+xml;utf8,${encodeURIComponent(avatarSvg)}`,
                      });
                      showToast('Applied as profile avatar');
                    }}
                    className="rounded-full bg-vela-midnight px-4 py-1.5 text-[11px] font-semibold text-white"
                  >
                    Use as Profile Avatar
                  </button>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

export default GeminiAssistantPanel;

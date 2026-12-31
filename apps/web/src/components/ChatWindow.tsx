import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart2,
  Bold,
  CalendarClock,
  Check,
  CheckCheck,
  CheckSquare,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  Film,
  Flag,
  Forward,
  Image as ImageIcon,
  Info,
  Italic,
  Languages,
  Link2,
  List,
  ListOrdered,
  MapPin,
  Mic,
  MicOff,
  MoreVertical,
  Navigation,
  Palette,
  Paperclip,
  Pencil,
  Phone,
  Pin,
  QrCode,
  Reply,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShoppingBag,
  Smile,
  Sparkles,
  Square,
  Star,
  Strikethrough,
  Trash2,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';
import {
  GIF_LIBRARY,
  Message,
  QUICK_EMOJIS,
  STICKER_PACK,
  WALLPAPER_PRESETS,
  useVelaStore,
} from '../store/useVelaStore';
import { ComposerAiBar } from './ComposerAiBar';

const SUSPICIOUS_URL_REGEX =
  /(https?:\/\/[^\s]*(?:bit\.ly|tinyurl\.com|free-gift|login-verify|claim-prize|http:\/\/\d+\.\d+)[^\s]*)/i;
const ANY_URL_REGEX = /(https?:\/\/[^\s]+)/gi;

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function renderInlineFormatting(line: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|~~[^~]+~~|https?:\/\/[^\s]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const tok = match[0];
    if (tok.startsWith('**') && tok.endsWith('**')) {
      parts.push(
        <strong key={`${keyPrefix}-b-${idx}`} className="font-bold">
          {tok.slice(2, -2)}
        </strong>
      );
    } else if (tok.startsWith('*') && tok.endsWith('*')) {
      parts.push(
        <em key={`${keyPrefix}-i-${idx}`} className="italic">
          {tok.slice(1, -1)}
        </em>
      );
    } else if (tok.startsWith('~~') && tok.endsWith('~~')) {
      parts.push(
        <del key={`${keyPrefix}-s-${idx}`} className="line-through opacity-80">
          {tok.slice(2, -2)}
        </del>
      );
    } else if (tok.startsWith('http')) {
      parts.push(
        <a
          key={`${keyPrefix}-u-${idx}`}
          href={tok}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 text-[#5EEAD4] hover:opacity-90 break-all"
        >
          {tok}
        </a>
      );
    }
    lastIndex = match.index + tok.length;
    idx += 1;
  }
  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }
  return parts;
}

function RichMessageText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1 leading-relaxed break-words">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (/^[-•]\s+/.test(trimmed)) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-2 w-1.5 h-1.5 rounded-full bg-current opacity-70 shrink-0" />
              <span>{renderInlineFormatting(trimmed.replace(/^[-•]\s+/, ''), `li-${i}`)}</span>
            </div>
          );
        }
        if (/^\d+\.\s+/.test(trimmed)) {
          const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
          return (
            <div key={i} className="flex items-start gap-1.5 pl-1">
              <span className="font-semibold opacity-80 shrink-0">{numMatch?.[1]}</span>
              <span>{renderInlineFormatting(numMatch?.[2] || trimmed, `ol-${i}`)}</span>
            </div>
          );
        }
        return (
          <p key={i} className="whitespace-pre-wrap">
            {renderInlineFormatting(line, `p-${i}`)}
          </p>
        );
      })}
    </div>
  );
}

export const ChatWindow: React.FC = () => {
  const {
    chats,
    contacts,
    messages,
    scheduledMessages,
    selectedChatId,
    selectChat,
    me,
    replyToMessage,
    setReplyToMessage,
    updateDraft,
    sendMessage,
    scheduleMessage,
    cancelScheduledMessage,
    editMessage,
    deleteMessage,
    forwardMessage,
    togglePinMessage,
    toggleStarMessage,
    openViewOnceMessage,
    toggleReaction,
    recallMessage,
    votePoll,
    translateMessage,
    transcribeVoiceMessage,
    setDisappearingTimer,
    setChatWallpaper,
    updateGroupInfo,
    globalWallpaper,
    openDirectChat,
    startCall,
    submitReport,
    typingChats,
    aiDemoMode,
    setAiDemoMode,
    setStickerStudioOpen,
    showToast,
  } = useVelaStore();

  const chat = chats.find((c) => c.id === selectedChatId) || null;
  const chatMessages = useMemo(
    () => (chat ? (messages[chat.id] || []).filter((m) => !m.deletedForMe) : []),
    [chat, messages]
  );
  const chatScheduled = useMemo(
    () => (chat ? scheduledMessages.filter((s) => s.chatId === chat.id) : []),
    [chat, scheduledMessages]
  );

  const [draft, setDraft] = useState(chat?.draft || '');
  const [drawerOpen, setDrawerOpen] = useState<
    'none' | 'emoji' | 'poll' | 'contact' | 'attach' | 'location' | 'schedule'
  >('none');
  const [emojiTab, setEmojiTab] = useState<'emoji' | 'sticker' | 'gif'>('emoji');
  const [formattingOpen, setFormattingOpen] = useState(false);
  const [viewOnceNext, setViewOnceNext] = useState(false);

  // Voice & video note recording
  const [recording, setRecording] = useState(false);
  const [recordSecs, setRecordSecs] = useState(0);
  const [voiceSpeed, setVoiceSpeed] = useState<1 | 1.5 | 2>(1);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [videoNoteRecording, setVideoNoteRecording] = useState(false);

  // Header tools & drawers
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [searchFilter, setSearchFilter] = useState<'all' | 'media' | 'starred' | 'pinned'>('all');
  const [searchSender, setSearchSender] = useState('');
  const [searchDate, setSearchDate] = useState('');

  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [groupInfoOpen, setGroupInfoOpen] = useState(false);
  const [wallpaperOpen, setWallpaperOpen] = useState(false);
  const [qrInviteOpen, setQrInviteOpen] = useState(false);

  // Catch Me Up modal
  const [catchUpOpen, setCatchUpOpen] = useState(false);
  const [catchUpLoading, setCatchUpLoading] = useState(false);
  const [catchUpData, setCatchUpData] = useState<{
    summary: string;
    actionItems: string[];
    demoMode: boolean;
  } | null>(null);

  // Message actions state
  const [reactionMenuMsgId, setReactionMenuMsgId] = useState<string | null>(null);
  const [moreMsgId, setMoreMsgId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [forwardMsg, setForwardMsg] = useState<Message | null>(null);
  const [reportMsg, setReportMsg] = useState<Message | null>(null);
  const [reportReason, setReportReason] = useState('Spam or misleading content');
  const [multiSelect, setMultiSelect] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState<string[]>([]);

  // Poll modal inputs
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOpts, setPollOpts] = useState(['', '']);

  // Location inputs
  const [locLabel, setLocLabel] = useState('Ferry Building Marketplace');
  const [locAddress, setLocAddress] = useState('1 Ferry Building, San Francisco, CA');
  const [locLive, setLocLive] = useState(false);

  // Schedule input
  const [scheduleAt, setScheduleAt] = useState(() => {
    const d = new Date(Date.now() + 3600_000);
    return d.toISOString().slice(0, 16);
  });

  // Group announcement editor
  const [announcementDraft, setAnnouncementDraft] = useState('');

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const typingStopTimerRef = useRef<number | null>(null);
  const isTypingRef = useRef(false);
  const lastTypingChatIdRef = useRef<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [filePickType, setFilePickType] = useState<'image' | 'video' | 'document'>('image');
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const emitTypingStop = (targetChatId?: string | null) => {
    const cid = targetChatId ?? lastTypingChatIdRef.current;
    if (typingStopTimerRef.current) {
      window.clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    if (isTypingRef.current && cid) {
      getSocket()?.emit('typing:stop', { chatId: cid });
    }
    isTypingRef.current = false;
  };

  const notifyTyping = (targetChatId: string, nextValue: string) => {
    lastTypingChatIdRef.current = targetChatId;
    if (!nextValue.trim()) {
      emitTypingStop(targetChatId);
      return;
    }
    if (!isTypingRef.current) {
      getSocket()?.emit('typing:start', { chatId: targetChatId });
      isTypingRef.current = true;
    }
    if (typingStopTimerRef.current) {
      window.clearTimeout(typingStopTimerRef.current);
    }
    typingStopTimerRef.current = window.setTimeout(() => {
      emitTypingStop(targetChatId);
    }, 2000);
  };

  useEffect(() => {
    return () => {
      emitTypingStop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (lastTypingChatIdRef.current && lastTypingChatIdRef.current !== chat?.id) {
      emitTypingStop(lastTypingChatIdRef.current);
    }
    setDraft(chat?.draft || '');
    setDrawerOpen('none');
    setReactionMenuMsgId(null);
    setMoreMsgId(null);
    setEditingMsgId(null);
    setMultiSelect(false);
    setSelectedMsgIds([]);
    setSearchOpen(false);
    setHeaderMenuOpen(false);
    setAnnouncementDraft(chat?.announcement || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat?.id]);

  useEffect(() => {
    if (!searchOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages.length, chat?.id, searchOpen]);

  useEffect(() => {
    if (!recording && !videoNoteRecording) {
      if (timerRef.current) window.clearInterval(timerRef.current);
      setRecordSecs(0);
      return;
    }
    timerRef.current = window.setInterval(() => setRecordSecs((s) => s + 1), 1000);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [recording, videoNoteRecording]);

  const pinnedMessages = useMemo(
    () => chatMessages.filter((m) => m.pinned && !m.recalled),
    [chatMessages]
  );

  const visibleMessages = useMemo(() => {
    return chatMessages.filter((m) => {
      if (searchFilter === 'media') {
        if (!['image', 'video', 'video_note', 'document', 'voice', 'gif', 'sticker'].includes(m.type)) {
          return false;
        }
      }
      if (searchFilter === 'starred' && !m.starred) return false;
      if (searchFilter === 'pinned' && !m.pinned) return false;
      if (searchSender && !m.senderName.toLowerCase().includes(searchSender.toLowerCase())) {
        return false;
      }
      if (searchDate) {
        const msgDate = new Date(m.timestamp).toISOString().slice(0, 10);
        if (msgDate !== searchDate) return false;
      }
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        return (
          m.text.toLowerCase().includes(q) ||
          m.senderName.toLowerCase().includes(q) ||
          (m.document?.name || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [chatMessages, searchFilter, searchSender, searchDate, searchText]);

  const galleryMedia = useMemo(
    () =>
      chatMessages.filter((m) =>
        ['image', 'video', 'video_note', 'document', 'gif'].includes(m.type)
      ),
    [chatMessages]
  );

  if (!chat) {
    return (
      <section className="hidden md:flex flex-1 flex-col items-center justify-center bg-slate-50 dark:bg-[#0B1120] text-center p-8">
        <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-[#1E3A8A] to-[#14B8A6] flex items-center justify-center text-white shadow-lg mb-4">
          <Sparkles className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Welcome to Vela</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mt-2">
          Select a conversation or add a friend to start chatting
        </p>
      </section>
    );
  }

  const peerContactId =
    chat.participants.find((id) => id !== me.id) || '';
  const activeWallpaperCss = chat.wallpaper ?? globalWallpaper ?? '';
  const typingWho = typingChats[chat.id];

  const handleSend = (textToSend?: string) => {
    const clean = (textToSend ?? draft).trim();
    if (!clean) return;
    emitTypingStop(chat.id);
    sendMessage(chat.id, {
      text: clean,
      type: 'text',
      viewOnce: viewOnceNext || undefined,
    });
    setDraft('');
    setViewOnceNext(false);
    updateDraft(chat.id, '');
  };

  const applyFormatWrap = (prefix: string, suffix = prefix) => {
    setDraft((prev) => {
      const next = prev ? `${prev} ${prefix}text${suffix}` : `${prefix}text${suffix}`;
      updateDraft(chat.id, next);
      return next;
    });
  };

  const toggleRecording = async () => {
    if (recording) {
      setRecording(false);
      const duration = Math.max(1, recordSecs);
      const recorder = mediaRecorderRef.current;
      mediaRecorderRef.current = null;
      if (recorder && recorder.state !== 'inactive') {
        const stopDone = new Promise<Blob | null>((resolve) => {
          recorder.addEventListener(
            'stop',
            () => {
              const chunks = audioChunksRef.current;
              audioChunksRef.current = [];
              if (chunks.length > 0) {
                resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));
              } else {
                resolve(null);
              }
            },
            { once: true }
          );
        });
        try {
          recorder.stop();
        } catch {
          // ignore stop error
        }
        const blob = await stopDone;
        let uploadedUrl: string | undefined;
        let mimeType = 'audio/webm';
        if (blob && blob.size > 0) {
          mimeType = blob.type || 'audio/webm';
          setUploadingMedia(true);
          try {
            const uploaded = await api.uploadFile(blob, `voice-${Date.now()}.webm`);
            uploadedUrl = uploaded.url;
          } catch (err) {
            showToast((err as Error).message || 'Voice upload failed');
          } finally {
            setUploadingMedia(false);
          }
        }
        sendMessage(chat.id, {
          type: 'voice',
          text: `Voice note (${duration}s)`,
          mediaUrl: uploadedUrl,
          document: uploadedUrl
            ? {
                name: `voice-${duration}s.webm`,
                size: blob ? `${Math.max(1, Math.round(blob.size / 1024))} KB` : 'Audio',
                mimeType,
              }
            : undefined,
          voiceMeta: { duration },
          viewOnce: viewOnceNext || undefined,
        });
      } else {
        sendMessage(chat.id, {
          type: 'voice',
          text: `Voice note (${duration}s)`,
          voiceMeta: { duration },
          viewOnce: viewOnceNext || undefined,
        });
      }
      setViewOnceNext(false);
      return;
    }

    audioChunksRef.current = [];
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        showToast('Microphone API unavailable in this browser');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };
      recorder.addEventListener('stop', () => {
        stream.getTracks().forEach((t) => t.stop());
      });
      recorder.start();
      setRecording(true);
    } catch {
      showToast('Microphone permission denied — unable to record voice note');
    }
  };

  const toggleVideoNote = () => {
    if (videoNoteRecording) {
      const duration = Math.max(3, recordSecs);
      setVideoNoteRecording(false);
      sendMessage(chat.id, {
        type: 'video_note',
        text: `Video message (${duration}s)`,
        videoNoteMeta: {
          duration,
          thumbnailGradient: 'from-[#1E3A8A] via-[#0EA5E9] to-[#14B8A6]',
        },
        viewOnce: viewOnceNext || undefined,
      });
      setViewOnceNext(false);
      return;
    }
    setVideoNoteRecording(true);
    showToast('Recording circular video message...');
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    const sizeLabel = sizeKb > 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`;
    setDrawerOpen('none');
    setUploadingMedia(true);
    try {
      const uploaded = await api.uploadFile(file, file.name);
      const url = uploaded.url;
      if (filePickType === 'image' || file.type.startsWith('image/')) {
        sendMessage(chat.id, {
          type: 'image',
          text: file.name,
          mediaUrl: url,
          document: { name: uploaded.originalName || file.name, size: sizeLabel, mimeType: uploaded.mimeType || file.type || 'image/png' },
          mediaGradient: 'from-[#1E3A8A] to-[#14B8A6]',
          viewOnce: viewOnceNext || undefined,
        });
      } else if (filePickType === 'video' || file.type.startsWith('video/')) {
        sendMessage(chat.id, {
          type: 'video',
          text: file.name,
          mediaUrl: url,
          mediaGradient: 'from-[#0F172A] via-[#1E3A8A] to-[#0D9488]',
          document: { name: uploaded.originalName || file.name, size: sizeLabel, mimeType: uploaded.mimeType || file.type || 'video/mp4' },
          viewOnce: viewOnceNext || undefined,
        });
      } else if (file.type.startsWith('audio/')) {
        sendMessage(chat.id, {
          type: 'voice',
          text: file.name,
          mediaUrl: url,
          voiceMeta: { duration: 0 },
          document: { name: uploaded.originalName || file.name, size: sizeLabel, mimeType: uploaded.mimeType || file.type },
        });
      } else {
        sendMessage(chat.id, {
          type: 'document',
          text: file.name,
          mediaUrl: url,
          document: {
            name: uploaded.originalName || file.name,
            size: sizeLabel,
            mimeType: uploaded.mimeType || file.type || 'application/octet-stream',
          },
        });
      }
      setViewOnceNext(false);
    } catch (err) {
      showToast((err as Error).message || 'Upload failed — please try a smaller file');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleCatchUp = async () => {
    setCatchUpOpen(true);
    setCatchUpLoading(true);
    const res = await api.catchMeUp(
      chat.name,
      chatMessages.map((m) => ({ senderName: m.senderName, text: m.text }))
    );
    setAiDemoMode(res.demoMode);
    setCatchUpData({ ...res.data, demoMode: res.demoMode });
    setCatchUpLoading(false);
  };

  const handleExportChat = (format: 'json' | 'txt') => {
    const filename = `vela-${chat.name.toLowerCase().replace(/\s+/g, '-')}.${format}`;
    const content =
      format === 'json'
        ? JSON.stringify({ chat: chat.name, exportedAt: new Date().toISOString(), messages: chatMessages }, null, 2)
        : chatMessages
            .map(
              (m) =>
                `[${new Date(m.timestamp).toLocaleString()}] ${m.senderName}: ${m.recalled ? '(recalled)' : m.text}`
            )
            .join('\n');
    const blob = new Blob([content], { type: format === 'json' ? 'application/json' : 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filename}`);
    setHeaderMenuOpen(false);
  };

  const cycleDisappearing = () => {
    const next =
      chat.disappearingTimer === null
        ? 86400
        : chat.disappearingTimer === 86400
          ? 604800
          : null;
    setDisappearingTimer(chat.id, next);
    showToast(
      next === 86400
        ? 'Disappearing messages: 24h'
        : next === 604800
          ? 'Disappearing messages: 7 days'
          : 'Disappearing messages off'
    );
  };

  const canRecall = (msg: Message) => {
    if (msg.senderId !== me.id || msg.recalled) return false;
    return Date.now() - new Date(msg.timestamp).getTime() <= 120_000;
  };

  const toggleSelectMsg = (id: string) => {
    setSelectedMsgIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkCopy = () => {
    const text = chatMessages
      .filter((m) => selectedMsgIds.includes(m.id))
      .map((m) => `${m.senderName}: ${m.text}`)
      .join('\n');
    void navigator.clipboard?.writeText(text);
    showToast(`Copied ${selectedMsgIds.length} messages`);
    setMultiSelect(false);
    setSelectedMsgIds([]);
  };

  const handleBulkStar = () => {
    selectedMsgIds.forEach((id) => toggleStarMessage(chat.id, id));
    showToast(`Toggled star on ${selectedMsgIds.length} messages`);
    setMultiSelect(false);
    setSelectedMsgIds([]);
  };

  const handleBulkDelete = () => {
    selectedMsgIds.forEach((id) => deleteMessage(chat.id, id, false));
    showToast(`Deleted ${selectedMsgIds.length} messages`);
    setMultiSelect(false);
    setSelectedMsgIds([]);
  };

  const cycleVoiceSpeed = () => {
    setVoiceSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1));
  };

  return (
    <section
      aria-label={`Conversation with ${chat.name}`}
      className={`flex-1 flex flex-col min-w-0 h-full bg-slate-50 dark:bg-[#0B1120] relative ${activeWallpaperCss}`}
    >
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={
          filePickType === 'image'
            ? 'image/*'
            : filePickType === 'video'
              ? 'video/*'
              : '*/*'
        }
        className="hidden"
        onChange={handleFileSelected}
      />

      {/* Header */}
      <header className="px-3 md:px-5 py-2.5 flex items-center justify-between gap-2 bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-md border-b border-slate-200 dark:border-white/10 shrink-0 relative z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => selectChat(null)}
            aria-label="Back to chats"
            className="md:hidden p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setGroupInfoOpen(true)}
            className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-90 transition-opacity"
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-sm font-bold shrink-0 shadow-sm"
              style={{ backgroundColor: chat.avatarColor }}
            >
              {chat.type === 'ai' ? (
                <Sparkles className="w-5 h-5" />
              ) : (
                chat.name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()
              )}
            </div>

            <div className="min-w-0">
              <h2 className="text-sm md:text-base font-semibold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                <span className="truncate">{chat.name}</span>
                {chat.disappearingTimer && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#5EEAD4]">
                    <Clock className="w-2.5 h-2.5" />
                    {chat.disappearingTimer === 86400 ? '24h' : '7d'}
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {typingWho
                  ? `${typingWho} is typing...`
                  : chat.type === 'group' || chat.type === 'community'
                    ? `${chat.participants.length} members`
                    : chat.type === 'ai'
                      ? `Gemini Assistant ${aiDemoMode ? '(demo mode)' : '(live)'}`
                      : 'Online'}
              </p>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void handleCatchUp()}
            aria-label="Catch me up AI digest"
            title="Catch me up with Gemini"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium bg-[#14B8A6]/15 text-[#0D9488] dark:text-[#5EEAD4] hover:bg-[#14B8A6]/25 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Catch up</span>
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search in chat"
            title="Search messages"
            className={`p-2 rounded-lg transition-colors ${
              searchOpen
                ? 'bg-[#14B8A6]/15 text-[#14B8A6]'
                : 'text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Search className="w-4 h-4" />
          </button>

          {chat.type !== 'ai' && (
            <>
              <button
                type="button"
                onClick={() =>
                  startCall(peerContactId, 'audio', chat.type === 'group' || chat.type === 'community')
                }
                aria-label="Start audio call"
                title="Audio call"
                className="p-2 rounded-lg text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Phone className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  startCall(peerContactId, 'video', chat.type === 'group' || chat.type === 'community')
                }
                aria-label="Start video call"
                title="Video call"
                className="p-2 rounded-lg text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Video className="w-4 h-4" />
              </button>
            </>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setHeaderMenuOpen((v) => !v)}
              aria-label="Chat options"
              className="p-2 rounded-lg text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {headerMenuOpen && (
              <div className="absolute right-0 top-10 z-40 w-52 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/15 shadow-2xl p-1.5 text-xs space-y-0.5 animate-vela-in">
                <button
                  type="button"
                  onClick={() => {
                    setGroupInfoOpen(true);
                    setHeaderMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Info className="w-3.5 h-3.5" />
                  {chat.type === 'group' ? 'Group Info & Admins' : 'Chat Info'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGalleryOpen(true);
                    setHeaderMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  Media Gallery ({galleryMedia.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWallpaperOpen(true);
                    setHeaderMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Palette className="w-3.5 h-3.5" />
                  Wallpaper & Theme
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cycleDisappearing();
                    setHeaderMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Clock className="w-3.5 h-3.5" />
                  Disappearing Timer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMultiSelect(true);
                    setHeaderMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  Select Messages
                </button>
                <div className="border-t border-slate-100 dark:border-white/10 my-1" />
                <button
                  type="button"
                  onClick={() => handleExportChat('json')}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Chat (JSON)
                </button>
                <button
                  type="button"
                  onClick={() => handleExportChat('txt')}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Export Chat (TXT)
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Collapsible In-Chat Search Bar */}
      {searchOpen && (
        <div className="px-3 md:px-5 py-2.5 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-white/10 space-y-2 animate-vela-in">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search text in conversation..."
              className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg text-xs bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-transparent focus:border-[#14B8A6]"
            />
            <input
              value={searchSender}
              onChange={(e) => setSearchSender(e.target.value)}
              placeholder="Sender..."
              className="w-28 px-2.5 py-1.5 rounded-lg text-xs bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white"
            />
            <input
              type="date"
              value={searchDate}
              onChange={(e) => setSearchDate(e.target.value)}
              className="px-2 py-1.5 rounded-lg text-xs bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={() => {
                setSearchText('');
                setSearchSender('');
                setSearchDate('');
                setSearchFilter('all');
                setSearchOpen(false);
              }}
              aria-label="Close in-chat search"
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            {(['all', 'media', 'starred', 'pinned'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setSearchFilter(f)}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium capitalize ${
                  searchFilter === f
                    ? 'bg-[#14B8A6] text-[#0F172A]'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {f}
              </button>
            ))}
            <span className="ml-auto text-[11px] text-slate-400">
              {visibleMessages.length} results
            </span>
          </div>
        </div>
      )}

      {/* Pinned Message Banner */}
      {pinnedMessages.length > 0 && (
        <div className="px-3 md:px-5 py-1.5 bg-[#1E3A8A]/10 dark:bg-[#14B8A6]/10 border-b border-[#14B8A6]/25 flex items-center gap-2 text-xs">
          <Pin className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
          <div className="flex-1 min-w-0 flex items-center gap-1 overflow-hidden">
            <span className="font-semibold text-[#1E3A8A] dark:text-[#5EEAD4] shrink-0">
              Pinned ({pinnedMessages.length}):
            </span>
            <span className="text-slate-700 dark:text-slate-200 truncate">
              {pinnedMessages[0].text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/~~([^~]+)~~/g, '$1').replace(/\*([^*]+)\*/g, '$1')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => togglePinMessage(chat.id, pinnedMessages[0].id)}
            aria-label="Unpin message"
            className="p-1 shrink-0 rounded text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Multi-Select Bulk Action Bar */}
      {multiSelect && (
        <div className="px-4 py-2 bg-[#1E3A8A] text-white flex items-center justify-between gap-2 text-xs shrink-0">
          <span className="font-medium">{selectedMsgIds.length} selected</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={selectedMsgIds.length === 0}
              onClick={handleBulkCopy}
              className="px-2 py-1 rounded bg-white/15 hover:bg-white/25 inline-flex items-center gap-1 disabled:opacity-40"
            >
              <Copy className="w-3 h-3" /> Copy
            </button>
            <button
              type="button"
              disabled={selectedMsgIds.length === 0}
              onClick={handleBulkStar}
              className="px-2 py-1 rounded bg-white/15 hover:bg-white/25 inline-flex items-center gap-1 disabled:opacity-40"
            >
              <Star className="w-3 h-3" /> Star
            </button>
            <button
              type="button"
              disabled={selectedMsgIds.length === 0}
              onClick={() => {
                const first = chatMessages.find((m) => selectedMsgIds.includes(m.id));
                if (first) setForwardMsg(first);
              }}
              className="px-2 py-1 rounded bg-white/15 hover:bg-white/25 inline-flex items-center gap-1 disabled:opacity-40"
            >
              <Forward className="w-3 h-3" /> Forward
            </button>
            <button
              type="button"
              disabled={selectedMsgIds.length === 0}
              onClick={handleBulkDelete}
              className="px-2 py-1 rounded bg-rose-500/80 hover:bg-rose-500 inline-flex items-center gap-1 disabled:opacity-40"
            >
              <Trash2 className="w-3 h-3" /> Delete
            </button>
            <button
              type="button"
              onClick={() => {
                setMultiSelect(false);
                setSelectedMsgIds([]);
              }}
              className="px-2 py-1 rounded hover:bg-white/15"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Scheduled Messages Strip */}
      {chatScheduled.length > 0 && (
        <div className="px-4 py-1.5 bg-amber-500/10 border-b border-amber-500/20 flex items-center gap-2 text-xs overflow-x-auto">
          <CalendarClock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <span className="font-medium text-amber-700 dark:text-amber-300 shrink-0">
            Scheduled ({chatScheduled.length}):
          </span>
          {chatScheduled.map((s) => (
            <span
              key={s.id}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-900/80 text-slate-700 dark:text-slate-200 border border-amber-500/30 shrink-0"
            >
              <span className="truncate max-w-[140px]">{s.text}</span>
              <span className="text-[10px] text-amber-600">
                {new Date(s.sendAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
              <button
                type="button"
                onClick={() => cancelScheduledMessage(s.id)}
                aria-label="Cancel scheduled message"
                className="text-slate-400 hover:text-rose-500"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Message Stream */}
      <div className="flex-1 overflow-y-auto px-3 md:px-6 py-4 space-y-3">
        {visibleMessages.map((msg) => {
          const isMe = msg.senderId === me.id;
          const isSelected = selectedMsgIds.includes(msg.id);
          const totalPollVotes = msg.poll
            ? msg.poll.options.reduce((sum, o) => sum + o.votes.length, 0)
            : 0;
          const hasSuspiciousLink =
            msg.suspiciousLink || (!msg.recalled && SUSPICIOUS_URL_REGEX.test(msg.text));
          const isEditingThis = editingMsgId === msg.id;

          return (
            <div
              key={msg.id}
              onClick={() => {
                if (multiSelect) toggleSelectMsg(msg.id);
              }}
              className={`group flex flex-col ${isMe ? 'items-end' : 'items-start'} ${
                multiSelect ? 'cursor-pointer' : ''
              } ${isSelected ? 'ring-2 ring-[#14B8A6] rounded-2xl p-1 -m-1' : ''}`}
            >
              {!isMe && (chat.type === 'group' || chat.type === 'community') && (
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1 ml-1">
                  {msg.senderName}
                </span>
              )}

              <div
                className={`flex items-end gap-2 max-w-[88%] md:max-w-[72%] ${
                  isMe ? 'flex-row-reverse' : 'flex-row'
                }`}
              >
                {multiSelect && (
                  <span className="text-[#14B8A6] shrink-0 mb-2">
                    {isSelected ? (
                      <CheckSquare className="w-4 h-4" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400" />
                    )}
                  </span>
                )}

                {/* Bubble */}
                <div
                  className={`relative rounded-2xl px-3.5 py-2.5 text-sm shadow-sm ${
                    msg.recalled
                      ? 'italic bg-slate-200/70 dark:bg-slate-800/60 text-slate-500'
                      : msg.type === 'sticker' || msg.type === 'gif'
                        ? 'bg-transparent shadow-none p-1'
                        : isMe
                          ? 'bg-gradient-to-br from-[#1E3A8A] to-[#172554] text-white rounded-br-sm'
                          : 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 border border-slate-200/80 dark:border-white/10 rounded-bl-sm'
                  }`}
                >
                  {/* Forwarded Label */}
                  {msg.forwardedFrom && !msg.recalled && (
                    <p className="text-[10px] italic opacity-75 mb-1 flex items-center gap-1">
                      <Forward className="w-3 h-3" /> Forwarded from {msg.forwardedFrom}
                    </p>
                  )}

                  {/* Reply Preview */}
                  {msg.replyTo && !msg.recalled && (
                    <div
                      className={`mb-2 px-2.5 py-1.5 rounded-lg text-xs border-l-2 ${
                        isMe
                          ? 'bg-white/10 border-[#5EEAD4] text-slate-200'
                          : 'bg-slate-100 dark:bg-slate-800 border-[#14B8A6] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <p className="font-semibold text-[10px] opacity-90">
                        {msg.replyTo.senderName}
                        {msg.replyTo.isPrivate ? ' (private reply)' : ''}
                      </p>
                      <p className="truncate">{msg.replyTo.text}</p>
                    </div>
                  )}

                  {/* Suspicious Link / Spam Banner */}
                  {hasSuspiciousLink && (
                    <div className="mb-2 px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-100 dark:text-amber-200 text-[11px] flex items-start gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      <span>
                        <strong>Suspicious link warning:</strong> verify this URL before opening.
                      </span>
                    </div>
                  )}

                  {/* Message Content by Type */}
                  {msg.recalled ? (
                    <p>This message was recalled</p>
                  ) : msg.viewOnce && !msg.viewOnceOpened && !isMe ? (
                    <button
                      type="button"
                      onClick={() => openViewOnceMessage(chat.id, msg.id)}
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#14B8A6]/15 border border-[#14B8A6]/40 text-xs font-medium text-[#0D9488] dark:text-[#5EEAD4]"
                    >
                      <Eye className="w-4 h-4" />
                      <span>View-once media • Tap to reveal</span>
                    </button>
                  ) : msg.viewOnce && msg.viewOnceOpened ? (
                    <div className="inline-flex items-center gap-1.5 text-xs opacity-70 italic">
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>View-once message opened</span>
                    </div>
                  ) : isEditingThis ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (editingText.trim()) editMessage(chat.id, msg.id, editingText.trim());
                        setEditingMsgId(null);
                      }}
                      className="space-y-2 min-w-[220px]"
                    >
                      <input
                        autoFocus
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white text-slate-900 border border-[#14B8A6]"
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingMsgId(null)}
                          className="px-2 py-0.5 rounded text-[11px] bg-white/15"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[#14B8A6] text-[#0F172A]"
                        >
                          Save
                        </button>
                      </div>
                    </form>
                  ) : msg.type === 'voice' ? (
                    <div className="space-y-2 min-w-[220px]">
                      {msg.mediaUrl ? (
                        <audio
                          controls
                          src={msg.mediaUrl}
                          preload="metadata"
                          onPlay={(e) => {
                            e.currentTarget.playbackRate = voiceSpeed;
                            setPlayingVoiceId(msg.id);
                          }}
                          onPause={() => setPlayingVoiceId((id) => (id === msg.id ? null : id))}
                          onEnded={() => setPlayingVoiceId((id) => (id === msg.id ? null : id))}
                          className="w-full max-w-[240px] h-9"
                        />
                      ) : null}
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setPlayingVoiceId((id) => (id === msg.id ? null : msg.id))
                          }
                          aria-label={playingVoiceId === msg.id ? 'Pause voice note' : 'Play voice note'}
                          className={`w-8 h-8 rounded-full flex items-center justify-center ${
                            isMe
                              ? 'bg-[#14B8A6] text-[#0F172A]'
                              : 'bg-[#1E3A8A]/15 text-[#1E3A8A] dark:text-[#5EEAD4]'
                          }`}
                        >
                          <Mic className="w-4 h-4" />
                        </button>
                        <div className="flex-1">
                          <div className="flex items-center gap-0.5 h-4">
                            {[40, 75, 55, 90, 45, 80, 60, 100, 50, 70, 35, 65].map((h, i) => (
                              <span
                                key={i}
                                className={`w-1 rounded-full transition-all ${
                                  playingVoiceId === msg.id ? 'animate-pulse' : ''
                                } ${isMe ? 'bg-[#5EEAD4]/80' : 'bg-[#14B8A6]'}`}
                                style={{ height: `${h}%` }}
                              />
                            ))}
                          </div>
                          <span className="text-[11px] opacity-75">
                            0:{String(msg.voiceMeta?.duration || 0).padStart(2, '0')}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={cycleVoiceSpeed}
                          aria-label={`Voice playback speed ${voiceSpeed}x`}
                          title="Playback speed"
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            isMe
                              ? 'bg-white/15 text-[#5EEAD4]'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {voiceSpeed}x
                        </button>
                      </div>

                      {msg.voiceMeta?.transcript ? (
                        <div
                          className={`rounded-xl p-2 text-xs ${
                            isMe ? 'bg-white/10' : 'bg-slate-100 dark:bg-slate-800/80'
                          }`}
                        >
                          <p className="opacity-95">{msg.voiceMeta.transcript}</p>
                          {msg.voiceMeta.summary && (
                            <p className="mt-1 text-[11px] font-medium text-[#14B8A6] dark:text-[#5EEAD4]">
                              Summary: {msg.voiceMeta.summary}
                            </p>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void transcribeVoiceMessage(chat.id, msg.id)}
                          className={`text-[11px] font-medium inline-flex items-center gap-1 underline-offset-2 hover:underline ${
                            isMe ? 'text-[#5EEAD4]' : 'text-[#14B8A6]'
                          }`}
                        >
                          <Sparkles className="w-3 h-3" />
                          Transcribe with Gemini
                        </button>
                      )}
                    </div>
                  ) : msg.type === 'video_note' ? (
                    <div className="flex flex-col items-center gap-1.5">
                      <div
                        className={`w-36 h-36 rounded-full bg-gradient-to-br ${
                          msg.videoNoteMeta?.thumbnailGradient ||
                          'from-[#1E3A8A] via-[#0EA5E9] to-[#14B8A6]'
                        } border-4 border-[#14B8A6]/70 flex flex-col items-center justify-center text-white shadow-lg`}
                      >
                        <Film className="w-8 h-8 mb-1 opacity-90" />
                        <span className="text-xs font-semibold">
                          0:{String(msg.videoNoteMeta?.duration || 8).padStart(2, '0')}
                        </span>
                      </div>
                      <span className="text-[11px] opacity-80">Video message</span>
                    </div>
                  ) : msg.type === 'image' ? (
                    <div className="space-y-1.5 max-w-[260px]">
                      {msg.mediaUrl ? (
                        <img
                          src={msg.mediaUrl}
                          alt={msg.text}
                          className="rounded-xl max-h-60 w-full object-cover"
                        />
                      ) : (
                        <div
                          className={`h-40 w-56 rounded-xl bg-gradient-to-br ${
                            msg.mediaGradient || 'from-[#1E3A8A] to-[#14B8A6]'
                          } flex items-center justify-center text-white`}
                        >
                          <ImageIcon className="w-8 h-8 opacity-80" />
                        </div>
                      )}
                      {msg.text && <p className="text-xs opacity-90">{msg.text}</p>}
                    </div>
                  ) : msg.type === 'video' ? (
                    <div className="space-y-1.5 max-w-[260px]">
                      {msg.mediaUrl ? (
                        <video
                          controls
                          src={msg.mediaUrl}
                          preload="metadata"
                          className="rounded-xl max-h-56 w-full bg-black"
                        />
                      ) : (
                        <div
                          className={`h-36 w-56 rounded-xl bg-gradient-to-br ${
                            msg.mediaGradient || 'from-[#0F172A] to-[#0D9488]'
                          } flex flex-col items-center justify-center text-white`}
                        >
                          <Video className="w-8 h-8 mb-1" />
                          <span className="text-[11px] font-medium">{msg.document?.size || 'Video clip'}</span>
                        </div>
                      )}
                      <p className="text-xs truncate max-w-[240px]">{msg.text}</p>
                    </div>
                  ) : msg.type === 'document' && msg.document ? (
                    <div className="flex items-center gap-2.5 min-w-[210px]">
                      <div className="w-10 h-10 rounded-xl bg-[#14B8A6]/20 text-[#14B8A6] flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold truncate">{msg.document.name}</p>
                        <p className="text-[10px] opacity-75">{msg.document.size}</p>
                      </div>
                      {msg.mediaUrl && (
                        <a
                          href={msg.mediaUrl}
                          download={msg.document.name}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Download ${msg.document.name}`}
                          title="Download file"
                          className="p-1.5 rounded-lg bg-[#14B8A6]/20 hover:bg-[#14B8A6]/35 text-[#0D9488] dark:text-[#5EEAD4]"
                        >
                          <Download className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  ) : (msg.type === 'location' || msg.type === 'live_location') && msg.location ? (
                    <div className="min-w-[220px] space-y-1.5">
                      <div className="h-24 rounded-xl bg-gradient-to-br from-[#0C4A6E] to-[#0D9488] flex items-center justify-center relative text-white">
                        {msg.type === 'live_location' ? (
                          <Navigation className="w-7 h-7 animate-pulse text-[#99F6E4]" />
                        ) : (
                          <MapPin className="w-7 h-7 text-[#99F6E4]" />
                        )}
                        {msg.type === 'live_location' && (
                          <span className="absolute top-2 right-2 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-400 text-[#0F172A]">
                            LIVE
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold">{msg.location.label}</p>
                      <p className="text-[11px] opacity-75">{msg.location.address}</p>
                    </div>
                  ) : msg.type === 'product_inquiry' && msg.productInquiry ? (
                    <div className="min-w-[220px] rounded-xl bg-black/15 p-2.5 space-y-1.5 border border-white/10">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-10 h-10 rounded-lg flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: msg.productInquiry.svgColor }}
                        >
                          <ShoppingBag className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] uppercase tracking-wider text-[#5EEAD4] font-semibold">
                            Product Inquiry
                          </p>
                          <p className="text-xs font-semibold truncate">
                            {msg.productInquiry.productName}
                          </p>
                          <p className="text-[10px] opacity-75">{msg.productInquiry.category}</p>
                        </div>
                      </div>
                      {msg.productInquiry.note && (
                        <p className="text-xs opacity-90">{msg.productInquiry.note}</p>
                      )}
                    </div>
                  ) : msg.type === 'poll' && msg.poll ? (
                    <div className="min-w-[230px] space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold opacity-90">
                        <BarChart2 className="w-3.5 h-3.5 text-[#14B8A6]" />
                        <span>{msg.poll.question}</span>
                      </div>
                      <div className="space-y-1.5">
                        {msg.poll.options.map((opt) => {
                          const voted = opt.votes.includes(me.id);
                          const pct = totalPollVotes
                            ? Math.round((opt.votes.length / totalPollVotes) * 100)
                            : 0;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => votePoll(chat.id, msg.id, opt.id)}
                              className={`relative w-full text-left rounded-lg px-2.5 py-1.5 text-xs overflow-hidden border transition-colors ${
                                voted
                                  ? 'border-[#14B8A6] font-semibold'
                                  : isMe
                                    ? 'border-white/20 hover:border-white/40'
                                    : 'border-slate-200 dark:border-white/10 hover:border-[#14B8A6]/60'
                              }`}
                            >
                              <span
                                className="absolute inset-y-0 left-0 bg-[#14B8A6]/20 transition-all"
                                style={{ width: `${pct}%` }}
                              />
                              <span className="relative flex justify-between gap-2">
                                <span>{opt.text}</span>
                                <span className="opacity-75">{opt.votes.length}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[10px] opacity-65">{totalPollVotes} votes</p>
                    </div>
                  ) : msg.type === 'contact' && msg.contactCard ? (
                    <div className="flex items-center gap-2.5 min-w-[190px]">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-xs font-bold"
                        style={{ backgroundColor: msg.contactCard.avatarColor }}
                      >
                        {msg.contactCard.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-semibold">{msg.contactCard.name}</p>
                        <p className="text-[11px] opacity-75">{msg.contactCard.handle}</p>
                      </div>
                    </div>
                  ) : msg.type === 'sticker' && msg.sticker ? (
                    msg.sticker.svg ? (
                      <div
                        className={`w-28 h-28 ${msg.sticker.animated ? 'animate-bounce' : ''}`}
                        dangerouslySetInnerHTML={{ __html: msg.sticker.svg }}
                      />
                    ) : (
                      <div
                        className={`w-28 h-28 rounded-2xl bg-gradient-to-br ${msg.sticker.bg} flex flex-col items-center justify-center text-white shadow ${
                          msg.sticker.animated ? 'animate-pulse' : ''
                        }`}
                      >
                        <span className="text-4xl">{msg.sticker.emoji}</span>
                        <span className="text-xs font-semibold mt-1">{msg.sticker.label}</span>
                      </div>
                    )
                  ) : msg.type === 'gif' && msg.gif ? (
                    <div
                      className={`w-44 h-28 rounded-2xl bg-gradient-to-br ${msg.gif.bg} flex flex-col items-center justify-center text-white shadow-md relative overflow-hidden`}
                    >
                      <span className="absolute top-1.5 left-2 text-[9px] font-bold px-1.5 py-0.5 rounded bg-black/40">
                        GIF
                      </span>
                      <span className="text-4xl animate-bounce">{msg.gif.emoji}</span>
                      <span className="text-xs font-semibold mt-1">{msg.gif.title}</span>
                    </div>
                  ) : (
                    <RichMessageText text={msg.text} />
                  )}

                  {/* Inline Translation Output */}
                  {msg.translatedText && (
                    <div
                      className={`mt-2 pt-2 border-t text-xs ${
                        isMe
                          ? 'border-white/20 text-[#99F6E4]'
                          : 'border-slate-200 dark:border-white/10 text-[#0D9488] dark:text-[#5EEAD4]'
                      }`}
                    >
                      <span className="font-semibold">Translation: </span>
                      {msg.translatedText}
                    </div>
                  )}

                  {/* Meta Row */}
                  <div
                    className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                      msg.type === 'sticker' || msg.type === 'gif'
                        ? 'text-slate-400'
                        : isMe
                          ? 'text-white/70'
                          : 'text-slate-400'
                    }`}
                  >
                    {msg.starred && <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400" />}
                    {msg.pinned && <Pin className="w-2.5 h-2.5 text-[#5EEAD4]" />}
                    {msg.edited && <span>edited</span>}
                    {msg.viewOnce && <span>view-once</span>}
                    {msg.demoMode && <span className="opacity-75">demo</span>}
                    <span>{formatTime(msg.timestamp)}</span>
                    {isMe && !msg.recalled && (() => {
                      const ext = msg as Message & { deliveredTo?: string[]; readBy?: string[] };
                      const otherRead = (ext.readBy || []).some((id) => id !== me.id);
                      const otherDelivered = (ext.deliveredTo || []).some((id) => id !== me.id);
                      const effectiveStatus = otherRead
                        ? 'read'
                        : otherDelivered
                          ? 'delivered'
                          : msg.status;
                      if (effectiveStatus === 'read') {
                        return (
                          <span title="Read" aria-label="Read">
                            <CheckCheck className="w-3.5 h-3.5 text-[#5EEAD4]" />
                          </span>
                        );
                      }
                      if (effectiveStatus === 'delivered') {
                        return (
                          <span title="Delivered" aria-label="Delivered">
                            <CheckCheck className="w-3.5 h-3.5 text-slate-300" />
                          </span>
                        );
                      }
                      return (
                        <span title="Sent" aria-label="Sent">
                          <Check className="w-3.5 h-3.5 text-slate-400" />
                        </span>
                      );
                    })()}
                  </div>
                </div>

                {/* Hover / Tap Message Actions */}
                {!msg.recalled && !multiSelect && (
                  <div
                    className={`${
                      reactionMenuMsgId === msg.id || moreMsgId === msg.id
                        ? 'flex'
                        : 'flex opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100'
                    } transition-opacity items-center gap-0.5 bg-white dark:bg-[#0F172A] rounded-full px-1 py-0.5 shadow border border-slate-200 dark:border-white/10 relative shrink-0`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setReactionMenuMsgId((id) => (id === msg.id ? null : msg.id))
                      }
                      aria-label="Add reaction"
                      title="React"
                      className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300"
                    >
                      <Smile className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplyToMessage(msg)}
                      aria-label="Reply to message"
                      title="Reply"
                      className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300"
                    >
                      <Reply className="w-3.5 h-3.5" />
                    </button>
                    {msg.type === 'text' && (
                      <button
                        type="button"
                        onClick={() => void translateMessage(chat.id, msg.id)}
                        aria-label="Translate message"
                        title="Translate"
                        className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300"
                      >
                        <Languages className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setMoreMsgId((id) => (id === msg.id ? null : msg.id))}
                      aria-label="More message actions"
                      title="More actions"
                      className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300"
                    >
                      <MoreVertical className="w-3.5 h-3.5" />
                    </button>

                    {reactionMenuMsgId === msg.id && (
                      <div
                        className={`absolute bottom-8 ${
                          isMe ? 'right-0' : 'left-0'
                        } z-30 flex items-center gap-1 p-1.5 rounded-full bg-white dark:bg-[#0F172A] shadow-xl border border-slate-200 dark:border-white/15`}
                      >
                        {QUICK_EMOJIS.slice(0, 6).map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => {
                              toggleReaction(chat.id, msg.id, em);
                              setReactionMenuMsgId(null);
                            }}
                            className="w-7 h-7 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-sm flex items-center justify-center"
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                    )}

                    {moreMsgId === msg.id && (
                      <div
                        className={`absolute bottom-8 ${
                          isMe ? 'right-0' : 'left-0'
                        } z-30 w-44 rounded-xl bg-white dark:bg-[#0F172A] shadow-2xl border border-slate-200 dark:border-white/15 p-1 text-xs space-y-0.5`}
                      >
                        {!isMe && (chat.type === 'group' || chat.type === 'community') && (
                          <button
                            type="button"
                            onClick={() => {
                              openDirectChat(msg.senderId);
                              setReplyToMessage({ ...msg });
                              setMoreMsgId(null);
                            }}
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                          >
                            <Reply className="w-3.5 h-3.5" /> Reply privately
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(msg.text);
                            showToast('Message copied');
                            setMoreMsgId(null);
                          }}
                          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                        >
                          <Copy className="w-3.5 h-3.5" /> Copy text
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setForwardMsg(msg);
                            setMoreMsgId(null);
                          }}
                          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                        >
                          <Forward className="w-3.5 h-3.5" /> Forward
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            togglePinMessage(chat.id, msg.id);
                            setMoreMsgId(null);
                          }}
                          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                        >
                          <Pin className="w-3.5 h-3.5" /> {msg.pinned ? 'Unpin' : 'Pin message'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            toggleStarMessage(chat.id, msg.id);
                            setMoreMsgId(null);
                          }}
                          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                        >
                          <Star className="w-3.5 h-3.5" /> {msg.starred ? 'Unstar' : 'Star message'}
                        </button>
                        {isMe && msg.type === 'text' && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(msg.id);
                              setEditingText(msg.text);
                              setMoreMsgId(null);
                            }}
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                          >
                            <Pencil className="w-3.5 h-3.5" /> Edit
                          </button>
                        )}
                        {canRecall(msg) && (
                          <button
                            type="button"
                            onClick={() => {
                              recallMessage(chat.id, msg.id);
                              setMoreMsgId(null);
                            }}
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950 text-rose-500"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Recall (2m)
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            deleteMessage(chat.id, msg.id, false);
                            setMoreMsgId(null);
                          }}
                          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950 text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete for me
                        </button>
                        {isMe && (
                          <button
                            type="button"
                            onClick={() => {
                              deleteMessage(chat.id, msg.id, true);
                              setMoreMsgId(null);
                            }}
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950 text-rose-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete for everyone
                          </button>
                        )}
                        {!isMe && (
                          <button
                            type="button"
                            onClick={() => {
                              setReportMsg(msg);
                              setMoreMsgId(null);
                            }}
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-500"
                          >
                            <Flag className="w-3.5 h-3.5" /> Report message
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Reactions pills */}
              {Object.keys(msg.reactions).length > 0 && (
                <div
                  className={`flex flex-wrap gap-1 mt-1 ${
                    isMe ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {Object.entries(msg.reactions).map(([em, users]) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => toggleReaction(chat.id, msg.id, em)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors ${
                        users.includes(me.id)
                          ? 'bg-[#14B8A6]/15 border-[#14B8A6]/50 text-[#0D9488] dark:text-[#5EEAD4]'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span>{em}</span>
                      <span className="text-[10px] font-medium">{users.length}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {/* Typing Indicator Bubble */}
        {typingWho && (
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <span className="px-3 py-2 rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-white/10 inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#14B8A6] animate-bounce" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#14B8A6] animate-bounce [animation-delay:120ms]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#14B8A6] animate-bounce [animation-delay:240ms]" />
            </span>
            <span>{typingWho} is typing...</span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Composer Footer */}
      <footer className="bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-t border-slate-200 dark:border-white/10 shrink-0">
        {aiDemoMode && (
          <div className="px-3 md:px-4 pt-1.5 text-[10px] text-amber-600 dark:text-amber-300/90 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 shrink-0" />
            <span>AI features are in demo mode — configure GEMINI_API_KEY on the server for live responses.</span>
          </div>
        )}
        {/* Gemini Smart Reply & Rewrite Bar */}
        <ComposerAiBar
          draft={draft}
          recentMessages={chatMessages.slice(-4).map((m) => m.text)}
          onApplyText={(t) => {
            setDraft(t);
            updateDraft(chat.id, t);
          }}
          onQuickSend={(t) => handleSend(t)}
          onOpenCatchUp={() => void handleCatchUp()}
          onToggleFormatting={() => setFormattingOpen((v) => !v)}
          formattingOpen={formattingOpen}
          onOpenSchedule={() =>
            setDrawerOpen((d) => (d === 'schedule' ? 'none' : 'schedule'))
          }
        />

        {/* Formatting Toolbar */}
        {formattingOpen && (
          <div className="mx-3 md:mx-4 mb-1.5 px-2 py-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 flex items-center gap-1 text-slate-600 dark:text-slate-300 animate-vela-in">
            <button
              type="button"
              onClick={() => applyFormatWrap('**')}
              title="Bold"
              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => applyFormatWrap('*')}
              title="Italic"
              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => applyFormatWrap('~~')}
              title="Strikethrough"
              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700"
            >
              <Strikethrough className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft((p) => (p ? `${p}\n- ` : '- '));
              }}
              title="Bullet list"
              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft((p) => (p ? `${p}\n1. ` : '1. '));
              }}
              title="Numbered list"
              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700"
            >
              <ListOrdered className="w-3.5 h-3.5" />
            </button>
            <div className="ml-auto flex items-center gap-1.5 text-[10px]">
              <button
                type="button"
                onClick={() => setViewOnceNext((v) => !v)}
                className={`px-2 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                  viewOnceNext
                    ? 'bg-[#14B8A6] text-[#0F172A] border-[#14B8A6] font-semibold'
                    : 'border-slate-300 dark:border-white/15'
                }`}
              >
                <Eye className="w-3 h-3" />
                View once
              </button>
            </div>
          </div>
        )}

        {/* Reply Banner */}
        {replyToMessage && (
          <div className="mx-3 md:mx-4 mb-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border-l-2 border-[#14B8A6] flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <span className="font-semibold text-[#14B8A6]">
                Replying to {replyToMessage.senderName}
              </span>
              <p className="truncate text-slate-600 dark:text-slate-300">{replyToMessage.text}</p>
            </div>
            <button
              type="button"
              onClick={() => setReplyToMessage(null)}
              aria-label="Cancel reply"
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Interactive Attachment Drawer */}
        {drawerOpen !== 'none' && (
          <div className="mx-3 md:mx-4 mb-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-white/10 animate-vela-in">
            {drawerOpen === 'emoji' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex gap-1">
                    {(['emoji', 'sticker', 'gif'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setEmojiTab(tab)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize ${
                          emojiTab === tab
                            ? 'bg-[#14B8A6] text-[#0F172A]'
                            : 'text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {tab}s
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setStickerStudioOpen(true)}
                    className="text-[11px] font-medium text-[#14B8A6] hover:underline"
                  >
                    Open Sticker Studio
                  </button>
                </div>

                {emojiTab === 'emoji' && (
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setDraft((d) => d + em)}
                        className="w-9 h-9 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 text-lg flex items-center justify-center"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}

                {emojiTab === 'sticker' && (
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {STICKER_PACK.map((stk) => (
                      <button
                        key={stk.id}
                        type="button"
                        onClick={() => {
                          sendMessage(chat.id, { type: 'sticker', text: stk.label, sticker: stk });
                          setDrawerOpen('none');
                        }}
                        className={`p-2 rounded-xl bg-gradient-to-br ${stk.bg} text-white flex flex-col items-center hover:scale-105 transition-transform`}
                      >
                        <span className="text-2xl">{stk.emoji}</span>
                        <span className="text-[10px] font-medium mt-0.5">{stk.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {emojiTab === 'gif' && (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {GIF_LIBRARY.map((gif) => (
                      <button
                        key={gif.id}
                        type="button"
                        onClick={() => {
                          sendMessage(chat.id, { type: 'gif', text: gif.title, gif });
                          setDrawerOpen('none');
                        }}
                        className={`p-2 rounded-xl bg-gradient-to-br ${gif.bg} text-white flex flex-col items-center hover:scale-105 transition-transform`}
                      >
                        <span className="text-2xl">{gif.emoji}</span>
                        <span className="text-[10px] font-medium mt-0.5">{gif.title}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {drawerOpen === 'attach' && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setFilePickType('image');
                    fileInputRef.current?.click();
                  }}
                  className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 hover:border-[#14B8A6]"
                >
                  <ImageIcon className="w-5 h-5 text-sky-500" />
                  <span>Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilePickType('video');
                    fileInputRef.current?.click();
                  }}
                  className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 hover:border-[#14B8A6]"
                >
                  <Video className="w-5 h-5 text-indigo-500" />
                  <span>Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilePickType('document');
                    fileInputRef.current?.click();
                  }}
                  className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 hover:border-[#14B8A6]"
                >
                  <FileText className="w-5 h-5 text-emerald-500" />
                  <span>Document</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen('location')}
                  className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 hover:border-[#14B8A6]"
                >
                  <MapPin className="w-5 h-5 text-rose-500" />
                  <span>Location</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen('poll')}
                  className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 hover:border-[#14B8A6]"
                >
                  <BarChart2 className="w-5 h-5 text-amber-500" />
                  <span>Poll</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen('contact')}
                  className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 hover:border-[#14B8A6]"
                >
                  <UserCheck className="w-5 h-5 text-[#14B8A6]" />
                  <span>Contact</span>
                </button>
              </div>
            )}

            {drawerOpen === 'location' && (
              <div className="space-y-2 text-xs">
                <input
                  value={locLabel}
                  onChange={(e) => setLocLabel(e.target.value)}
                  placeholder="Place name"
                  className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10"
                />
                <input
                  value={locAddress}
                  onChange={(e) => setLocAddress(e.target.value)}
                  placeholder="Address"
                  className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10"
                />
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={locLive}
                      onChange={(e) => setLocLive(e.target.checked)}
                    />
                    <span>Share live location (1h)</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      sendMessage(chat.id, {
                        type: locLive ? 'live_location' : 'location',
                        text: locLabel.trim() || 'Shared location',
                        location: {
                          label: locLabel.trim() || 'Shared location',
                          address: locAddress.trim() || 'San Francisco, CA',
                          lat: 37.7955,
                          lng: -122.3937,
                          expiresAt: locLive
                            ? new Date(Date.now() + 3600_000).toISOString()
                            : undefined,
                        },
                      });
                      setDrawerOpen('none');
                    }}
                    className="px-3 py-1 rounded-lg font-semibold bg-[#14B8A6] text-[#0F172A]"
                  >
                    Send Location
                  </button>
                </div>
              </div>
            )}

            {drawerOpen === 'schedule' && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <CalendarClock className="w-4 h-4 text-[#14B8A6]" />
                <input
                  type="datetime-local"
                  value={scheduleAt}
                  onChange={(e) => setScheduleAt(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10"
                />
                <button
                  type="button"
                  onClick={() => {
                    const text = draft.trim() || 'Scheduled check-in!';
                    scheduleMessage(chat.id, text, new Date(scheduleAt).toISOString());
                    setDraft('');
                    updateDraft(chat.id, '');
                    setDrawerOpen('none');
                  }}
                  className="px-3 py-1.5 rounded-lg font-semibold bg-[#1E3A8A] dark:bg-[#14B8A6] text-white dark:text-[#0F172A]"
                >
                  Schedule
                </button>
              </div>
            )}

            {drawerOpen === 'poll' && (
              <div className="space-y-2">
                <input
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  placeholder="Ask a question..."
                  className="w-full px-3 py-1.5 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10"
                />
                {pollOpts.map((opt, idx) => (
                  <input
                    key={idx}
                    value={opt}
                    onChange={(e) =>
                      setPollOpts((arr) => arr.map((v, i) => (i === idx ? e.target.value : v)))
                    }
                    placeholder={`Option ${idx + 1}`}
                    className="w-full px-3 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10"
                  />
                ))}
                <div className="flex justify-between items-center pt-1">
                  <button
                    type="button"
                    onClick={() => setPollOpts((arr) => [...arr, ''])}
                    className="text-xs font-medium text-[#14B8A6]"
                  >
                    + Add option
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const valid = pollOpts.map((o) => o.trim()).filter(Boolean);
                      if (!pollQuestion.trim() || valid.length < 2) return;
                      sendMessage(chat.id, {
                        type: 'poll',
                        text: pollQuestion.trim(),
                        poll: {
                          question: pollQuestion.trim(),
                          options: valid.map((text, i) => ({
                            id: `opt-${Date.now()}-${i}`,
                            text,
                            votes: [],
                          })),
                        },
                      });
                      setPollQuestion('');
                      setPollOpts(['', '']);
                      setDrawerOpen('none');
                    }}
                    className="px-3 py-1 rounded-lg text-xs font-semibold bg-[#14B8A6] text-[#0F172A]"
                  >
                    Send Poll
                  </button>
                </div>
              </div>
            )}

            {drawerOpen === 'contact' && (
              <div className="flex flex-wrap gap-2">
                {contacts
                  .filter((c) => !c.isAI)
                  .map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        sendMessage(chat.id, {
                          type: 'contact',
                          text: `Shared contact: ${c.name}`,
                          contactCard: {
                            contactId: c.id,
                            name: c.name,
                            handle: c.handle,
                            avatarColor: c.avatarColor,
                          },
                        });
                        setDrawerOpen('none');
                      }}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs font-medium hover:border-[#14B8A6]"
                    >
                      <span
                        className="w-5 h-5 rounded-md text-[10px] text-white flex items-center justify-center font-bold"
                        style={{ backgroundColor: c.avatarColor }}
                      >
                        {c.name.slice(0, 1)}
                      </span>
                      {c.name}
                    </button>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* Composer Input Bar */}
        <div className="px-3 md:px-4 py-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDrawerOpen((d) => (d === 'emoji' ? 'none' : 'emoji'))}
            aria-label="Stickers, GIFs, and emojis"
            className="p-2 rounded-xl text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Smile className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen((d) => (d === 'attach' ? 'none' : 'attach'))}
            aria-label="Attachments"
            title="Attach photo, video, doc, location, poll, contact"
            className="p-2 rounded-xl text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={toggleVideoNote}
            aria-label="Record video message"
            title="Circular video message"
            className={`hidden sm:inline-flex p-2 rounded-xl transition-colors ${
              videoNoteRecording
                ? 'bg-rose-500 text-white animate-pulse'
                : 'text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Film className="w-4 h-4" />
          </button>

          <input
            type="text"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              updateDraft(chat.id, e.target.value);
              notifyTyping(chat.id, e.target.value);
            }}
            onBlur={() => emitTypingStop(chat.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={
              uploadingMedia
                ? 'Uploading attachment...'
                : recording
                  ? `Recording voice note... 0:${String(recordSecs).padStart(2, '0')}`
                  : videoNoteRecording
                    ? `Recording video note... 0:${String(recordSecs).padStart(2, '0')}`
                    : 'Message (**bold**, *italic*, or ask AI)...'
            }
            aria-label="Message input"
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl text-sm bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 border border-transparent focus:border-[#14B8A6]/60 focus:bg-white dark:focus:bg-slate-800 transition-all"
          />

          <button
            type="button"
            onClick={() => void toggleRecording()}
            aria-label={recording ? 'Stop and send voice note' : 'Record voice note'}
            className={`p-2.5 rounded-xl transition-all ${
              recording
                ? 'bg-rose-500 text-white animate-pulse'
                : 'text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {recording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => handleSend()}
            disabled={!draft.trim()}
            aria-label="Send message"
            className="p-2.5 rounded-xl bg-gradient-to-br from-[#1E3A8A] to-[#14B8A6] text-white shadow-sm disabled:opacity-40 hover:opacity-95 transition-opacity"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </footer>

      {/* Catch Me Up Digest Modal */}
      {catchUpOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Unread digest summary"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setCatchUpOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden animate-vela-in"
          >
            <div className="px-5 py-4 bg-gradient-to-r from-[#1E3A8A] to-[#0D9488] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#99F6E4]" />
                <div>
                  <h3 className="font-semibold text-sm">Catch Me Up</h3>
                  <p className="text-[11px] text-white/80">
                    {chat.name} {catchUpData?.demoMode ? '• demo mode' : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCatchUpOpen(false)}
                aria-label="Close digest modal"
                className="p-1 rounded-lg hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {catchUpLoading ? (
                <p className="text-sm text-slate-500 animate-pulse">
                  Summarizing recent messages with Gemini...
                </p>
              ) : (
                <>
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                    {catchUpData?.summary}
                  </p>
                  {catchUpData?.actionItems && catchUpData.actionItems.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-[#14B8A6] mb-2">
                        Action Items
                      </h4>
                      <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                        {catchUpData.actionItems.map((item, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#14B8A6] shrink-0" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Forward Message Modal */}
      {forwardMsg && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Forward message"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setForwardMsg(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 shadow-2xl p-4 space-y-3 animate-vela-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                <Forward className="w-4 h-4 text-[#14B8A6]" /> Forward to...
              </h3>
              <button type="button" onClick={() => setForwardMsg(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-60 overflow-y-auto space-y-1">
              {chats.map((target) => (
                <button
                  key={target.id}
                  type="button"
                  onClick={() => {
                    forwardMessage(forwardMsg, target.id);
                    setForwardMsg(null);
                  }}
                  className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left text-sm"
                >
                  <span
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
                    style={{ backgroundColor: target.avatarColor }}
                  >
                    {target.name.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="truncate text-slate-900 dark:text-white">{target.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Report Message Modal */}
      {reportMsg && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Report message"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setReportMsg(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              submitReport({
                targetType: 'message',
                targetId: reportMsg.id,
                targetLabel: `${reportMsg.senderName}: ${reportMsg.text.slice(0, 40)}`,
                reason: reportReason,
              });
              setReportMsg(null);
            }}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 shadow-2xl p-5 space-y-3 animate-vela-in"
          >
            <div className="flex items-center gap-2 text-amber-500">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                Report Message
              </h3>
            </div>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10"
            >
              <option>Spam or misleading content</option>
              <option>Suspicious or phishing link</option>
              <option>Harassment or hate speech</option>
              <option>Impersonation</option>
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportMsg(null)}
                className="px-3 py-1.5 rounded-lg text-xs text-slate-500"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 text-white"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Media Gallery Modal */}
      {galleryOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chat media gallery"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setGalleryOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 shadow-2xl p-5 space-y-3 animate-vela-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                Media & Documents ({galleryMedia.length})
              </h3>
              <button type="button" onClick={() => setGalleryOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            {galleryMedia.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                No shared media or documents in this chat yet.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-72 overflow-y-auto">
                {galleryMedia.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl p-3 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-white/10 text-xs space-y-1"
                  >
                    <p className="font-semibold uppercase text-[10px] text-[#14B8A6]">{m.type}</p>
                    <p className="truncate text-slate-700 dark:text-slate-200">{m.text}</p>
                    <p className="text-[10px] text-slate-400">{formatTime(m.timestamp)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Wallpaper Picker Modal */}
      {wallpaperOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose chat wallpaper"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setWallpaperOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 shadow-2xl p-5 space-y-3 animate-vela-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                Chat Wallpaper
              </h3>
              <button type="button" onClick={() => setWallpaperOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {WALLPAPER_PRESETS.map((wp) => (
                <button
                  key={wp.id}
                  type="button"
                  onClick={() => {
                    setChatWallpaper(chat.id, wp.css);
                    showToast(`Wallpaper set: ${wp.name}`);
                    setWallpaperOpen(false);
                  }}
                  className={`h-20 rounded-xl border p-2 text-left flex items-end text-xs font-medium ${
                    wp.css || 'bg-slate-100 dark:bg-[#0B1120]'
                  } ${
                    activeWallpaperCss === wp.css
                      ? 'border-[#14B8A6] ring-2 ring-[#14B8A6]/40'
                      : 'border-slate-200 dark:border-white/10'
                  }`}
                >
                  <span className="px-2 py-0.5 rounded bg-black/40 text-white">{wp.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Group Info / Chat Info Drawer Modal */}
      {groupInfoOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Group and chat info"
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-sm"
          onClick={() => setGroupInfoOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm h-full bg-white dark:bg-[#0F172A] border-l border-slate-200 dark:border-white/10 p-5 overflow-y-auto space-y-5 animate-vela-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                {chat.type === 'group' || chat.type === 'community' ? 'Group Info' : 'Chat Info'}
              </h3>
              <button
                type="button"
                onClick={() => setGroupInfoOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-center space-y-2">
              <div
                className="w-16 h-16 mx-auto rounded-2xl flex items-center justify-center text-white text-xl font-bold shadow"
                style={{ backgroundColor: chat.avatarColor }}
              >
                {chat.type === 'ai' ? <Sparkles className="w-7 h-7" /> : chat.name.slice(0, 2).toUpperCase()}
              </div>
              <p className="font-bold text-slate-900 dark:text-white">{chat.name}</p>
              <p className="text-xs text-slate-400">{chat.description || `${chat.participants.length} participants`}</p>
            </div>

            {/* Announcement */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Announcement
              </label>
              <textarea
                rows={2}
                value={announcementDraft}
                onChange={(e) => setAnnouncementDraft(e.target.value)}
                placeholder="Pin a group announcement..."
                className="w-full rounded-xl p-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10"
              />
              <button
                type="button"
                onClick={() => {
                  updateGroupInfo(chat.id, { announcement: announcementDraft.trim() });
                  showToast('Announcement updated');
                }}
                className="px-3 py-1 rounded-lg text-xs font-medium bg-[#14B8A6] text-[#0F172A]"
              >
                Save Announcement
              </button>
            </div>

            {/* Admin Controls */}
            {(chat.type === 'group' || chat.type === 'community') && (
              <div className="space-y-2.5 border-t border-slate-100 dark:border-white/10 pt-4 text-xs">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-700 dark:text-slate-200">
                    Share history with new members
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(chat.shareHistoryWithNewMembers)}
                    onChange={(e) =>
                      updateGroupInfo(chat.id, {
                        shareHistoryWithNewMembers: e.target.checked,
                      })
                    }
                  />
                </label>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const link = chat.inviteLink || `https://vela.chat/join/${chat.id}`;
                      void navigator.clipboard?.writeText(link);
                      showToast('Invite link copied');
                    }}
                    className="flex-1 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1 font-medium"
                  >
                    <Link2 className="w-3.5 h-3.5" /> Copy Link
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrInviteOpen((v) => !v)}
                    className="flex-1 py-2 rounded-xl bg-[#1E3A8A]/10 dark:bg-[#14B8A6]/15 text-[#1E3A8A] dark:text-[#5EEAD4] inline-flex items-center justify-center gap-1 font-medium"
                  >
                    <QrCode className="w-3.5 h-3.5" /> QR Invite
                  </button>
                </div>

                {qrInviteOpen && (
                  <div className="p-4 rounded-xl bg-white text-center border border-slate-200">
                    <div className="w-28 h-28 mx-auto grid grid-cols-5 gap-1 p-2 bg-slate-900 rounded-lg">
                      {Array.from({ length: 25 }).map((_, i) => (
                        <span
                          key={i}
                          className={
                            (i * 7 + chat.name.length) % 3 === 0 ? 'bg-white rounded-[1px]' : 'bg-slate-900'
                          }
                        />
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-2 font-mono">
                      vela.chat/join/{chat.id}
                    </p>
                  </div>
                )}

                <div>
                  <p className="font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> Members ({chat.participants.length})
                  </p>
                  <div className="space-y-1.5">
                    {chat.participants.map((pid) => {
                      const member =
                        pid === me.id
                          ? { name: `${me.name} (You)`, avatarColor: me.avatarColor, handle: me.handle }
                          : contacts.find((c) => c.id === pid) || {
                              name: pid,
                              avatarColor: '#64748B',
                              handle: `@${pid}`,
                            };
                      const isAdmin = (chat.admins || [me.id]).includes(pid);
                      return (
                        <div
                          key={pid}
                          className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="w-7 h-7 rounded-lg text-[10px] font-bold text-white flex items-center justify-center"
                              style={{ backgroundColor: member.avatarColor }}
                            >
                              {member.name.slice(0, 2).toUpperCase()}
                            </span>
                            <div>
                              <p className="font-medium text-slate-900 dark:text-white">
                                {member.name}
                              </p>
                              <p className="text-[10px] text-slate-400">{member.handle}</p>
                            </div>
                          </div>
                          {isAdmin && (
                            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-[#14B8A6]/20 text-[#0D9488] dark:text-[#5EEAD4]">
                              Admin
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

export default ChatWindow;

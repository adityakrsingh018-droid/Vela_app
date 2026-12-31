import { GoogleGenAI } from '@google/genai';
import { Router, type Request, type Response } from 'express';
import type {
  AiAssistantRequest,
  AiCaptionRequest,
  AiCatchUpRequest,
  AiDetectLanguageRequest,
  AiGenerateImageRequest,
  AiSearchRequest,
  AiSmartReplyRequest,
  AiStickerRequest,
  AiSummarizeConversationRequest,
  AiToneRewriteRequest,
  AiTranscribeRequest,
  AiTranslateRequest,
  AiWriteAssistRequest,
} from '@vela/shared';
import { AI_MODELS, type ServerConfig } from '../config.js';
import { createRequireAuth, type AuthenticatedRequest } from './auth.js';
import { detectSimpleLanguage, type VelaDatabase } from '../db/database.js';

function demoSvgDataUrl(kind: 'avatar' | 'sticker', prompt: string): string {
  const safeLabel = prompt.replace(/[<>&"']/g, '').trim().slice(0, 18) || (kind === 'avatar' ? 'Vela' : 'Spark');

  if (kind === 'avatar') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="av" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1E3A8A"/>
          <stop offset="100%" stop-color="#14B8A6"/>
        </linearGradient>
      </defs>
      <rect width="256" height="256" rx="64" fill="url(#av)"/>
      <circle cx="128" cy="100" r="44" fill="rgba(255,255,255,0.92)"/>
      <path d="M56 212c8-44 40-66 72-66s64 22 72 66" fill="rgba(255,255,255,0.92)"/>
      <text x="128" y="240" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="16" font-weight="600" fill="rgba(255,255,255,0.85)">${safeLabel}</text>
    </svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
    <defs>
      <linearGradient id="st" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#14B8A6"/>
        <stop offset="100%" stop-color="#1E3A8A"/>
      </linearGradient>
    </defs>
    <rect x="16" y="16" width="224" height="224" rx="56" fill="url(#st)" stroke="#ffffff" stroke-width="10"/>
    <text x="128" y="122" text-anchor="middle" font-size="72">✨</text>
    <rect x="34" y="156" width="188" height="44" rx="22" fill="rgba(255,255,255,0.95)"/>
    <text x="128" y="184" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="18" font-weight="800" fill="#1E3A8A">${safeLabel}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function extractJsonObject<T>(text: string, fallback: T): T {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    return fallback;
  }
}

export function createAiRouter(db: VelaDatabase, config: ServerConfig): Router {
  const router = Router();
  router.use(createRequireAuth(db));
  const apiKey = config.geminiApiKey;
  const aiClient = apiKey ? new GoogleGenAI({ apiKey }) : null;
  const aiTranscribeClient = apiKey ? new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1beta' } }) : null;

  router.get('/status', (_req: Request, res: Response) => {
    res.json({ configured: Boolean(aiClient), demoMode: !aiClient, models: AI_MODELS });
  });

  // 1. Smart Replies (gemini-helium)
  router.post('/smart-replies', async (req: Request, res: Response) => {
    const body = req.body as AiSmartReplyRequest;
    const messages = Array.isArray(body?.messages) ? body.messages : [];
    const tone = body?.tone ?? 'friendly';
    const lastText = messages[messages.length - 1]?.body ?? '';

    const fallback = {
      replies: lastText.includes('?')
        ? [
            'Sounds great — let me check and confirm shortly!',
            'Works for me! Want to hop on a quick call?',
            'Yep, I am in. Appreciate you asking.',
          ]
        : [
            'Love that update — looks awesome!',
            'Thanks for sharing! Let me take a quick look.',
            'Nice work! Ready whenever you are.',
          ],
      model: AI_MODELS.text,
      demoMode: true,
    };

    if (!aiClient) {
      res.json(fallback);
      return;
    }

    try {
      const transcript = messages.slice(-8).map((m) => `${m.sender}: ${m.body}`).join('\n');
      const response = await aiClient.models.generateContent({
        model: AI_MODELS.text,
        contents: `Generate exactly 3 short ${tone} smart reply suggestions for the last message in this chat. Return JSON only: {"replies": ["...", "...", "..."]}.\n\n${transcript}`,
      });
      const parsed = extractJsonObject<{ replies?: string[] }>(response.text ?? '', {});
      if (Array.isArray(parsed.replies) && parsed.replies.length > 0) {
        res.json({ replies: parsed.replies.slice(0, 3), model: AI_MODELS.text, demoMode: false });
        return;
      }
      res.json(fallback);
    } catch {
      res.json(fallback);
    }
  });

  // 2. Tone Rewrite (gemini-helium)
  router.post('/tone-rewrite', async (req: Request, res: Response) => {
    const body = req.body as AiToneRewriteRequest;
    const text = (body?.text ?? '').trim();
    const tone = body?.tone ?? 'friendly';
    if (!text) {
      res.status(400).json({ error: 'text is required' });
      return;
    }

    const demoRewrite = (() => {
      switch (tone) {
        case 'professional':
          return `Hi there — ${text.replace(/!+$/, '.')} Please let me know if you need anything else.`;
        case 'concise':
          return text.split(/[.!?]/)[0].trim() + '.';
        case 'excited':
          return `${text.replace(/[.]+$/, '')}! Super excited about this ✨`;
        case 'polite':
          return `Whenever you have a moment, ${text.charAt(0).toLowerCase()}${text.slice(1)} Thank you!`;
        case 'casual':
          return `Hey! ${text}`;
        default:
          return `${text} Let me know what you think!`;
      }
    })();

    if (!aiClient) {
      res.json({ original: text, rewritten: demoRewrite, tone, model: AI_MODELS.text, demoMode: true });
      return;
    }

    try {
      const response = await aiClient.models.generateContent({
        model: AI_MODELS.text,
        contents: `Rewrite the following message in a ${tone} tone. Return only the rewritten message text.\n\n"${text}"`,
      });
      res.json({ original: text, rewritten: response.text?.trim() || demoRewrite, tone, model: AI_MODELS.text, demoMode: false });
    } catch {
      res.json({ original: text, rewritten: demoRewrite, tone, model: AI_MODELS.text, demoMode: true });
    }
  });

  // 3. Inline Translate (gemini-helium)
  router.post('/translate', async (req: Request, res: Response) => {
    const body = req.body as AiTranslateRequest;
    const text = (body?.text ?? '').trim();
    const targetLanguage = (body?.targetLanguage ?? 'Spanish').trim();
    if (!text) {
      res.status(400).json({ error: 'text is required' });
      return;
    }

    const demoFallback = `[${targetLanguage} demo] ${text}`;
    if (!aiClient) {
      res.json({ original: text, translated: demoFallback, targetLanguage, model: AI_MODELS.text, demoMode: true });
      return;
    }

    try {
      const response = await aiClient.models.generateContent({
        model: AI_MODELS.text,
        contents: `Translate the following message into ${targetLanguage}. Return only the translated text.\n\n"${text}"`,
      });
      res.json({ original: text, translated: response.text?.trim() || demoFallback, targetLanguage, model: AI_MODELS.text, demoMode: false });
    } catch {
      res.json({ original: text, translated: demoFallback, targetLanguage, model: AI_MODELS.text, demoMode: true });
    }
  });

  // 4. Language Detection (gemini-helium)
  router.post('/detect-language', async (req: Request, res: Response) => {
    const body = req.body as AiDetectLanguageRequest;
    const text = (body?.text ?? '').trim();
    if (!text) {
      res.status(400).json({ error: 'text is required' });
      return;
    }
    const heuristic = detectSimpleLanguage(text);
    if (!aiClient) {
      res.json({ text, ...heuristic, model: AI_MODELS.text, demoMode: true });
      return;
    }
    try {
      const response = await aiClient.models.generateContent({
        model: AI_MODELS.text,
        contents: `Detect the language of this text. Return JSON only: {"language":"English","code":"en","confidence":0.95}.\n\n"${text}"`,
      });
      const parsed = extractJsonObject<{ language?: string; code?: string; confidence?: number }>(response.text ?? '', {});
      res.json({
        text,
        language: parsed.language || heuristic.language,
        code: parsed.code || heuristic.code,
        confidence: parsed.confidence ?? heuristic.confidence,
        model: AI_MODELS.text,
        demoMode: false,
      });
    } catch {
      res.json({ text, ...heuristic, model: AI_MODELS.text, demoMode: true });
    }
  });

  // 5. AI-Powered Search (gemini-helium + local integratedSearchForUser)
  router.post('/search', async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as AiSearchRequest;
    const query = (body?.query ?? '').trim();
    const results = db.integratedSearchForUser(req.userId!, query);
    const totalMatches =
      results.chats.length +
      results.messages.length +
      results.contacts.length +
      results.moments.length +
      results.officialAccounts.length +
      results.products.length;

    const fallbackAnswer = query
      ? `Found ${totalMatches} local matches across chats, messages, contacts, Moments, channels, and catalog items for "${query}".`
      : 'Showing your recent workspace highlights. Try searching for "SQLite", "Maya", "design", or "demo".';

    const suggestions = ['Catch up on Launch Crew', 'Find design tokens', 'Upcoming demo poll'];

    if (!aiClient || !query) {
      res.json({ query, answer: fallbackAnswer, suggestions, results, model: AI_MODELS.text, demoMode: true });
      return;
    }

    try {
      const response = await aiClient.models.generateContent({
        model: AI_MODELS.text,
        contents: `Provide a 1-sentence helpful search summary for the query "${query}" given ${totalMatches} matching items (${results.chats.length} chats, ${results.messages.length} messages, ${results.contacts.length} contacts, ${results.products.length} products).`,
      });
      res.json({ query, answer: response.text?.trim() || fallbackAnswer, suggestions, results, model: AI_MODELS.text, demoMode: false });
    } catch {
      res.json({ query, answer: fallbackAnswer, suggestions, results, model: AI_MODELS.text, demoMode: true });
    }
  });

  // 6. AI Writing Assistant (gemini-helium)
  router.post('/write-assist', async (req: Request, res: Response) => {
    const body = req.body as AiWriteAssistRequest;
    const prompt = (body?.prompt ?? '').trim();
    const format = body?.format ?? 'message';
    const tone = body?.tone ?? 'friendly';
    if (!prompt) {
      res.status(400).json({ error: 'prompt is required' });
      return;
    }

    const fallbackDraft =
      format === 'announcement'
        ? `Team update: ${prompt}. Please share any quick questions or feedback in this thread by end of day.`
        : format === 'bio'
          ? `${prompt} · Building calm, local-first software on Vela.`
          : `Hey! Just wanted to share a quick note about ${prompt}. Let me know what works best on your end!`;
    const alternatives = [
      `Quick update: ${prompt}. Happy to chat more whenever you're free.`,
      `${prompt} — appreciate everyone's input on this!`,
    ];

    if (!aiClient) {
      res.json({ draft: fallbackDraft, alternatives, model: AI_MODELS.text, demoMode: true });
      return;
    }

    try {
      const response = await aiClient.models.generateContent({
        model: AI_MODELS.text,
        contents: `Write a ${tone} ${format} for: "${prompt}". ${body.context ? `Context: ${body.context}` : ''} Return JSON only: {"draft":"...","alternatives":["...","..."]}.`,
      });
      const parsed = extractJsonObject<{ draft?: string; alternatives?: string[] }>(response.text ?? '', {});
      res.json({
        draft: parsed.draft || fallbackDraft,
        alternatives: Array.isArray(parsed.alternatives) && parsed.alternatives.length > 0 ? parsed.alternatives : alternatives,
        model: AI_MODELS.text,
        demoMode: false,
      });
    } catch {
      res.json({ draft: fallbackDraft, alternatives, model: AI_MODELS.text, demoMode: true });
    }
  });

  // 7. Chat Catch-Up Digest (gemini-helium)
  router.post('/catch-up', async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as AiCatchUpRequest;
    let sourceMessages = body?.messages ?? [];
    if (sourceMessages.length === 0 && body?.chatId && db.isChatMember(body.chatId, req.userId!)) {
      sourceMessages = db.listMessages(body.chatId, req.userId!).map((m) => ({
        sender: db.getUserById(m.senderId)?.displayName ?? m.senderId,
        body: m.body,
        createdAt: m.createdAt,
      }));
    }

    const title = body?.chatTitle ?? (body?.chatId ? db.getChatForUser(body.chatId, req.userId!)?.title : undefined) ?? 'this chat';
    const fallback = {
      summary: `Caught you up on ${sourceMessages.length} recent messages in ${title}. The conversation focuses on shipping progress, design polish, and scheduling the next sync.`,
      highlights: sourceMessages.slice(-3).map((m) => `${m.sender}: ${m.body.slice(0, 80)}`),
      actionItems: [
        'Reply to the latest question or voice note when ready.',
        'Confirm your preferred time slot in any open poll.',
      ],
      model: AI_MODELS.text,
      demoMode: true,
    };

    if (!aiClient || sourceMessages.length === 0) {
      res.json(fallback);
      return;
    }

    try {
      const transcript = sourceMessages.slice(-30).map((m) => `${m.sender}: ${m.body}`).join('\n');
      const response = await aiClient.models.generateContent({
        model: AI_MODELS.text,
        contents: `Summarize this chat thread concisely. Return JSON only: {"summary":"...","highlights":["..."],"actionItems":["..."]}.\n\n${transcript}`,
      });
      const parsed = extractJsonObject<{ summary?: string; highlights?: string[]; actionItems?: string[] }>(response.text ?? '', {});
      if (parsed.summary) {
        res.json({
          summary: parsed.summary,
          highlights: parsed.highlights ?? fallback.highlights,
          actionItems: parsed.actionItems ?? fallback.actionItems,
          model: AI_MODELS.text,
          demoMode: false,
        });
        return;
      }
      res.json(fallback);
    } catch {
      res.json(fallback);
    }
  });

  // 8. Full Conversation Summarization (gemini-helium)
  router.post('/summarize-conversation', async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as AiSummarizeConversationRequest;
    let sourceMessages = body?.messages ?? [];
    if (sourceMessages.length === 0 && body?.chatId && db.isChatMember(body.chatId, req.userId!)) {
      sourceMessages = db.listMessages(body.chatId, req.userId!).map((m) => ({
        sender: db.getUserById(m.senderId)?.displayName ?? m.senderId,
        body: m.body,
        createdAt: m.createdAt,
      }));
    }
    const title = body?.chatTitle ?? (body?.chatId ? db.getChatForUser(body.chatId, req.userId!)?.title : undefined) ?? 'conversation';
    const fallback = {
      summary: `${title} covers ${sourceMessages.length} messages focused on local-first engineering, UI contrast polish, and team coordination.`,
      keyPoints: sourceMessages.slice(-4).map((m) => `${m.sender}: ${m.body.slice(0, 72)}`),
      decisions: ['Keep SQLite local-first mode as the default offline engine.'],
      actionItems: ['Follow up on open voice notes and review pinned announcements.'],
      sentiment: 'positive' as const,
      model: AI_MODELS.text,
      demoMode: true,
    };

    if (!aiClient || sourceMessages.length === 0) {
      res.json(fallback);
      return;
    }

    try {
      const transcript = sourceMessages.slice(-40).map((m) => `${m.sender}: ${m.body}`).join('\n');
      const response = await aiClient.models.generateContent({
        model: AI_MODELS.text,
        contents: `Summarize this conversation. Return JSON only: {"summary":"...","keyPoints":["..."],"decisions":["..."],"actionItems":["..."],"sentiment":"positive|neutral|urgent"}.\n\n${transcript}`,
      });
      const parsed = extractJsonObject<Partial<typeof fallback>>(response.text ?? '', {});
      res.json({
        summary: parsed.summary || fallback.summary,
        keyPoints: parsed.keyPoints ?? fallback.keyPoints,
        decisions: parsed.decisions ?? fallback.decisions,
        actionItems: parsed.actionItems ?? fallback.actionItems,
        sentiment: parsed.sentiment ?? fallback.sentiment,
        model: AI_MODELS.text,
        demoMode: false,
      });
    } catch {
      res.json(fallback);
    }
  });

  // 9. Vela AI Assistant Chat (gemini-helium)
  router.post('/assistant', async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as AiAssistantRequest;
    const prompt = (body?.prompt ?? '').trim();
    if (!prompt) {
      res.status(400).json({ error: 'prompt is required' });
      return;
    }

    const demoReply = `Here's a quick take on "${prompt.slice(0, 80)}":\n\n• Everything is running local-first on SQLite right now.\n• Add GEMINI_API_KEY in apps/server/.env to switch from demoMode to live ${AI_MODELS.text} responses.\n• I can help summarize unread threads, rewrite drafts, translate messages, detect languages, or generate custom stickers.`;

    let reply = demoReply;
    let demoMode = true;

    if (aiClient) {
      try {
        const response = await aiClient.models.generateContent({
          model: AI_MODELS.text,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `You are Vela AI, a concise, warm, helpful built-in assistant inside the Vela messaging app. Respond directly and clearly.\n\nUser: ${prompt}`,
                },
              ],
            },
          ],
        });
        if (response.text?.trim()) {
          reply = response.text.trim();
          demoMode = false;
        }
      } catch {
        // graceful fallback
      }
    }

    let message;
    if (body.chatId && db.isChatMember(body.chatId, req.userId!)) {
      message = db.createMessage({
        chatId: body.chatId,
        senderId: 'u_vela_ai',
        type: 'text',
        body: reply,
        metadata: { aiGenerated: true },
      });
    }

    res.json({ reply, message, model: AI_MODELS.text, demoMode });
  });

  // 10. Moments Caption Helper (gemini-helium)
  router.post('/caption', async (req: Request, res: Response) => {
    const body = req.body as AiCaptionRequest;
    const context = (body?.context ?? 'everyday moment').trim();
    const mood = body?.mood ?? 'warm';
    const tags = body?.includeHashtags ? ' #Vela #Moments' : '';

    const fallback = {
      captions: [
        `Keeping it simple: ${context}.${tags}`,
        `A quiet ${mood} snapshot from today — ${context}.${tags}`,
        `Small wins & good light. ${context}.${tags}`,
      ],
      model: AI_MODELS.text,
      demoMode: true,
    };

    if (!aiClient) {
      res.json(fallback);
      return;
    }

    try {
      const response = await aiClient.models.generateContent({
        model: AI_MODELS.text,
        contents: `Write 3 short ${mood} social captions for this moment: "${context}". ${body.includeHashtags ? 'Include 1-2 tasteful hashtags.' : 'No hashtags.'} Return JSON only: {"captions":["...","...","..."]}.`,
      });
      const parsed = extractJsonObject<{ captions?: string[] }>(response.text ?? '', {});
      if (Array.isArray(parsed.captions) && parsed.captions.length > 0) {
        res.json({ captions: parsed.captions.slice(0, 3), model: AI_MODELS.text, demoMode: false });
        return;
      }
      res.json(fallback);
    } catch {
      res.json(fallback);
    }
  });

  // 11. Voice Note Transcription & Summary (gemini-transcribe-1, v1beta)
  router.post('/transcribe', async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as AiTranscribeRequest;
    const existingMsg = body?.messageId ? db.getMessage(body.messageId, req.userId!) : undefined;
    const allowedMsg = existingMsg && db.isChatMember(existingMsg.chatId, req.userId!) ? existingMsg : undefined;
    const fallbackTranscript =
      allowedMsg?.metadata?.voice?.transcript ||
      body?.hint ||
      'Hey! Quick voice note checking in on the Vela release — everything looks smooth on my end and I am ready to sync whenever you are free.';
    const fallbackSummary =
      allowedMsg?.metadata?.voice?.summary ||
      'Quick check-in confirming release progress and availability to sync.';

    if (!aiTranscribeClient || !body?.audioBase64) {
      res.json({ transcript: fallbackTranscript, summary: fallbackSummary, model: AI_MODELS.transcribe, demoMode: true });
      return;
    }

    try {
      const response = await aiTranscribeClient.models.generateContent({
        model: AI_MODELS.transcribe,
        contents: [
          { inlineData: { mimeType: body.mimeType || 'audio/webm', data: body.audioBase64 } },
          { text: 'Transcribe this voice note verbatim and provide a 1-sentence summary. Return JSON only: {"transcript":"...","summary":"..."}.' },
        ],
      });
      const parsed = extractJsonObject<{ transcript?: string; summary?: string }>(response.text ?? '', {});
      res.json({
        transcript: parsed.transcript || response.text?.trim() || fallbackTranscript,
        summary: parsed.summary || fallbackSummary,
        model: AI_MODELS.transcribe,
        demoMode: false,
      });
    } catch {
      res.json({ transcript: fallbackTranscript, summary: fallbackSummary, model: AI_MODELS.transcribe, demoMode: true });
    }
  });

  // 12. Avatar & Custom Sticker Generation (gemini-nano-banana-2.1)
  router.post('/generate-image', async (req: Request, res: Response) => {
    const body = req.body as AiGenerateImageRequest;
    const prompt = (body?.prompt ?? '').trim();
    const kind: 'avatar' | 'sticker' = body?.kind === 'avatar' ? 'avatar' : 'sticker';
    if (!prompt) {
      res.status(400).json({ error: 'prompt is required' });
      return;
    }

    const demoDataUrl = demoSvgDataUrl(kind, prompt);
    if (!aiClient) {
      res.json({ imageDataUrl: demoDataUrl, mimeType: 'image/svg+xml', prompt, kind, model: AI_MODELS.image, demoMode: true });
      return;
    }

    try {
      const styledPrompt =
        kind === 'sticker'
          ? `Minimal die-cut messaging sticker with crisp white border, Midnight Blue (#1E3A8A) and Mint Teal (#14B8A6) accents: ${prompt}`
          : `Clean modern illustrated profile avatar in Midnight Blue (#1E3A8A) and Mint Teal (#14B8A6) palette: ${prompt}`;
      const response = await aiClient.models.generateContent({ model: AI_MODELS.image, contents: styledPrompt });
      const parts = response.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        const inline = (part as { inlineData?: { data?: string; mimeType?: string } }).inlineData;
        if (inline?.data) {
          const mimeType = inline.mimeType || 'image/png';
          res.json({ imageDataUrl: `data:${mimeType};base64,${inline.data}`, mimeType, prompt, kind, model: AI_MODELS.image, demoMode: false });
          return;
        }
      }
      res.json({ imageDataUrl: demoDataUrl, mimeType: 'image/svg+xml', prompt, kind, model: AI_MODELS.image, demoMode: true });
    } catch {
      res.json({ imageDataUrl: demoDataUrl, mimeType: 'image/svg+xml', prompt, kind, model: AI_MODELS.image, demoMode: true });
    }
  });

  // 13. Dedicated AI Sticker Endpoint (gemini-nano-banana-2.1)
  router.post('/sticker', async (req: Request, res: Response) => {
    const body = req.body as AiStickerRequest;
    const prompt = (body?.prompt ?? '').trim();
    if (!prompt) {
      res.status(400).json({ error: 'prompt is required' });
      return;
    }
    const label = prompt.slice(0, 16).toUpperCase();
    const demoUrl = demoSvgDataUrl('sticker', prompt);
    if (!aiClient) {
      res.json({ stickerUrl: demoUrl, mimeType: 'image/svg+xml', label, prompt, model: AI_MODELS.image, demoMode: true });
      return;
    }
    try {
      const response = await aiClient.models.generateContent({
        model: AI_MODELS.image,
        contents: `Die-cut ${body.style ?? 'minimal'} chat sticker, crisp white outline, Midnight Blue #1E3A8A & Mint Teal #14B8A6 accents: ${prompt}`,
      });
      const parts = response.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        const inline = (part as { inlineData?: { data?: string; mimeType?: string } }).inlineData;
        if (inline?.data) {
          const mimeType = inline.mimeType || 'image/png';
          res.json({ stickerUrl: `data:${mimeType};base64,${inline.data}`, mimeType, label, prompt, model: AI_MODELS.image, demoMode: false });
          return;
        }
      }
      res.json({ stickerUrl: demoUrl, mimeType: 'image/svg+xml', label, prompt, model: AI_MODELS.image, demoMode: true });
    } catch {
      res.json({ stickerUrl: demoUrl, mimeType: 'image/svg+xml', label, prompt, model: AI_MODELS.image, demoMode: true });
    }
  });

  return router;
}

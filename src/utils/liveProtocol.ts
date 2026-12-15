import type { SupportedLang } from '../data/leonardProfile.ts';

export const TEDDY_VOICE_NAME = 'Charon';
export const LIVE_MODEL_NAME = 'gemini-4-live';

export type ClientToServerMessage =
  | { type: 'audio'; data: string }
  | { type: 'text'; text: string }
  | { type: 'set_language'; lang: SupportedLang };

export type ServerToClientMessage =
  | { type: 'ready'; model: string; voice: string; lang: SupportedLang }
  | { type: 'audio'; data: string }
  | { type: 'input_transcript'; text: string }
  | { type: 'output_transcript'; text: string }
  | { type: 'turn_complete' }
  | { type: 'interrupted' }
  | { type: 'language_updated'; lang: SupportedLang }
  | { type: 'error'; message: string };

const VALID_LANGS = new Set<SupportedLang>(['en', 'fr', 'es', 'pt', 'zh']);

export function normalizeSupportedLang(raw: string | null | undefined): SupportedLang {
  if (raw && VALID_LANGS.has(raw as SupportedLang)) {
    return raw as SupportedLang;
  }
  return 'en';
}

export function parseClientMessage(raw: string): ClientToServerMessage | null {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return validateClientMessageObject(parsed);
  } catch {
    return null;
  }
}

export function validateClientMessageObject(parsed: unknown): ClientToServerMessage | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const obj = parsed as Record<string, unknown>;

  if (obj.type === 'audio' && typeof obj.data === 'string' && obj.data.length > 0) {
    return { type: 'audio', data: obj.data };
  }
  if (obj.type === 'text' && typeof obj.text === 'string' && obj.text.trim().length > 0) {
    return { type: 'text', text: obj.text.trim() };
  }
  if (obj.type === 'set_language' && typeof obj.lang === 'string') {
    return { type: 'set_language', lang: normalizeSupportedLang(obj.lang) };
  }
  return null;
}

export function parseClientInputBatch(body: unknown): ClientToServerMessage[] {
  if (!body || typeof body !== 'object') return [];
  const record = body as Record<string, unknown>;
  if (Array.isArray(record.messages)) {
    const results: ClientToServerMessage[] = [];
    for (const item of record.messages) {
      const valid = validateClientMessageObject(item);
      if (valid) results.push(valid);
    }
    return results;
  }
  const single = validateClientMessageObject(body);
  return single ? [single] : [];
}

export interface TranscriptEntry {
  id: string;
  speaker: 'user' | 'teddy';
  text: string;
  finalized: boolean;
}

export function appendTranscriptChunk(
  entries: TranscriptEntry[],
  speaker: 'user' | 'teddy',
  chunk: string,
  createId: () => string
): TranscriptEntry[] {
  const cleanChunk = chunk;
  if (!cleanChunk) return entries;

  const last = entries[entries.length - 1];
  if (last && last.speaker === speaker && !last.finalized) {
    const needsSpace =
      last.text.length > 0 &&
      !/[\s\u4e00-\u9fff]$/.test(last.text) &&
      !/^[\s.,!?;:)'"\u4e00-\u9fff]/.test(cleanChunk);
    const updatedText = `${last.text}${needsSpace ? ' ' : ''}${cleanChunk}`;
    return [...entries.slice(0, -1), { ...last, text: updatedText }];
  }

  return [
    ...entries,
    {
      id: createId(),
      speaker,
      text: cleanChunk.trimStart(),
      finalized: false,
    },
  ];
}

export function finalizeActiveTranscripts(entries: TranscriptEntry[]): TranscriptEntry[] {
  let changed = false;
  const next = entries.map((entry) => {
    if (!entry.finalized) {
      changed = true;
      return { ...entry, finalized: true };
    }
    return entry;
  });
  return changed ? next : entries;
}

export function parseServerSseChunk(buffer: string): {
  events: ServerToClientMessage[];
  rest: string;
} {
  const normalized = buffer.replace(/\r\n/g, '\n');
  const blocks = normalized.split('\n\n');
  const rest = blocks.pop() ?? '';
  const events: ServerToClientMessage[] = [];

  for (const block of blocks) {
    const lines = block.split('\n');
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) continue;
    const rawJson = dataLines.join('\n').trim();
    if (!rawJson) continue;
    try {
      const parsed = JSON.parse(rawJson) as ServerToClientMessage;
      if (parsed && typeof parsed === 'object' && typeof parsed.type === 'string') {
        events.push(parsed);
      }
    } catch {
      // Ignore malformed SSE payload
    }
  }

  return { events, rest };
}

export function formatVoiceConnectionDiagnostic(params: {
  lang: SupportedLang;
  isStaticHost?: boolean;
  hasApiKey?: boolean;
  detail?: string;
}): string {
  const { lang, isStaticHost, hasApiKey, detail } = params;

  if (isStaticHost) {
    switch (lang) {
      case 'fr':
        return "Le serveur vocal de Teddy (Node/Express) est absent sur cet hébergement statique (ex. GitHub Pages). Déployez via AI Studio ou un serveur Node (Cloud Run, Render) avec GEMINI_API_KEY.";
      case 'es':
        return 'El servidor de voz de Teddy no está activo en este alojamiento estático (ej. GitHub Pages). Despliegue mediante AI Studio o un servidor Node (Cloud Run, Render) con GEMINI_API_KEY.';
      case 'pt':
        return 'O servidor de voz do Teddy não está ativo nesta hospedagem estática (ex. GitHub Pages). Faça o deploy pelo AI Studio ou servidor Node (Cloud Run, Render) com GEMINI_API_KEY.';
      case 'zh':
        return '当前为静态托管环境（例如 GitHub Pages），未运行 Teddy 的实时语音后端服务。请通过 AI Studio 或支持 Node 的服务（如 Cloud Run、Render）部署并配置 GEMINI_API_KEY。';
      default:
        return 'Teddy’s voice backend server is not running on this static host (e.g. GitHub Pages). Deploy via AI Studio or a Node host (Cloud Run, Render) with GEMINI_API_KEY configured.';
    }
  }

  if (hasApiKey === false) {
    switch (lang) {
      case 'fr':
        return 'La clé GEMINI_API_KEY est manquante sur le serveur. Ajoutez-la dans Vercel (Environment Variables) ou Secrets.';
      case 'es':
        return 'Falta la clave GEMINI_API_KEY en el servidor. Configúrela en Vercel (Environment Variables) o Secrets.';
      case 'pt':
        return 'A chave GEMINI_API_KEY está ausente no servidor. Configure-a na Vercel (Environment Variables) ou Secrets.';
      case 'zh':
        return '服务器缺少 GEMINI_API_KEY，请在 Vercel 环境变量（Environment Variables）或 Secrets 中配置。';
      default:
        return 'GEMINI_API_KEY is missing on the server. Configure it in Vercel Environment Variables or Secrets.';
    }
  }

  if (detail && detail.trim().length > 0) {
    return detail.trim();
  }

  switch (lang) {
    case 'fr':
      return 'Impossible de se connecter au service vocal de Teddy. Veuillez réessayer.';
    case 'es':
      return 'No se pudo conectar con el servicio de voz de Teddy. Inténtelo de nuevo.';
    case 'pt':
      return 'Não foi possível conectar ao serviço de voz do Teddy. Tente novamente.';
    case 'zh':
      return '无法连接到 Teddy 的实时语音服务，请重试。';
    default:
      return 'Unable to connect to Teddy’s live voice service. Please try again.';
  }
}

export function buildConstrainedGeminiWsUrl(token: string): string {
  return `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(token)}`;
}

export function buildConstrainedSetupPayload(params: {
  model: string;
  voice: string;
  systemInstruction: string;
}): Record<string, unknown> {
  return {
    setup: {
      model: params.model,
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: params.voice,
            },
          },
        },
      },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      systemInstruction: {
        parts: [{ text: params.systemInstruction }],
      },
    },
  };
}

const LANGUAGE_SWITCH_LABELS: Record<SupportedLang, string> = {
  en: 'English',
  fr: 'French',
  es: 'Spanish',
  pt: 'Portuguese',
  zh: 'Mandarin Chinese',
};

export function serializeConstrainedClientMessage(
  msg: ClientToServerMessage
): Record<string, unknown> {
  if (msg.type === 'audio') {
    return {
      realtimeInput: {
        audio: {
          data: msg.data,
          mimeType: 'audio/pcm;rate=16000',
        },
      },
    };
  }

  if (msg.type === 'text') {
    return {
      realtimeInput: {
        text: msg.text,
      },
    };
  }

  return {
    clientContent: {
      turns: [
        {
          role: 'user',
          parts: [
            {
              text: `[Concierge language preference changed to ${LANGUAGE_SWITCH_LABELS[msg.lang]}. Reply in ${LANGUAGE_SWITCH_LABELS[msg.lang]} unless addressed in another language.]`,
            },
          ],
        },
      ],
      turnComplete: false,
    },
  };
}

export function parseRawGeminiLiveMessage(
  rawJson: string,
  meta: { lang: SupportedLang; model?: string; voice?: string }
): ServerToClientMessage[] {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawJson) as Record<string, unknown>;
  } catch {
    return [];
  }

  if (!parsed || typeof parsed !== 'object') return [];
  const out: ServerToClientMessage[] = [];

  if (parsed.error && typeof parsed.error === 'object') {
    const errObj = parsed.error as { message?: unknown };
    out.push({
      type: 'error',
      message:
        typeof errObj.message === 'string' && errObj.message.trim()
          ? errObj.message
          : 'Gemini Live connection encountered an error.',
    });
    return out;
  }

  if (parsed.setupComplete !== undefined) {
    out.push({
      type: 'ready',
      model: meta.model ?? LIVE_MODEL_NAME,
      voice: meta.voice ?? TEDDY_VOICE_NAME,
      lang: meta.lang,
    });
  }

  const content = parsed.serverContent as
    | {
        inputTranscription?: { text?: string };
        outputTranscription?: { text?: string };
        modelTurn?: { parts?: Array<{ inlineData?: { data?: string } }> };
        interrupted?: boolean;
        turnComplete?: boolean;
      }
    | undefined;

  if (content) {
    if (content.inputTranscription?.text) {
      out.push({ type: 'input_transcript', text: content.inputTranscription.text });
    }
    if (content.outputTranscription?.text) {
      out.push({ type: 'output_transcript', text: content.outputTranscription.text });
    }
    for (const part of content.modelTurn?.parts ?? []) {
      if (part.inlineData?.data) {
        out.push({ type: 'audio', data: part.inlineData.data });
      }
    }
    if (content.interrupted) {
      out.push({ type: 'interrupted' });
    }
    if (content.turnComplete) {
      out.push({ type: 'turn_complete' });
    }
  }

  return out;
}



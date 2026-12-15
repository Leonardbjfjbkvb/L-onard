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

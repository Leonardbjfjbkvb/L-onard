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
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;

    if (parsed.type === 'audio' && typeof parsed.data === 'string' && parsed.data.length > 0) {
      return { type: 'audio', data: parsed.data };
    }
    if (parsed.type === 'text' && typeof parsed.text === 'string' && parsed.text.trim().length > 0) {
      return { type: 'text', text: parsed.text.trim() };
    }
    if (parsed.type === 'set_language' && typeof parsed.lang === 'string') {
      return { type: 'set_language', lang: normalizeSupportedLang(parsed.lang) };
    }
    return null;
  } catch {
    return null;
  }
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

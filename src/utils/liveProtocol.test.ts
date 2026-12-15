import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPORTED_LANGUAGES,
  buildTeddySystemInstruction,
} from '../data/leonardProfile';
import {
  appendTranscriptChunk,
  finalizeActiveTranscripts,
  formatVoiceConnectionDiagnostic,
  normalizeSupportedLang,
  parseClientInputBatch,
  parseClientMessage,
  parseServerSseChunk,
  type TranscriptEntry,
} from './liveProtocol';

test('normalizeSupportedLang validates supported languages and falls back to en', () => {
  assert.equal(normalizeSupportedLang('fr'), 'fr');
  assert.equal(normalizeSupportedLang('es'), 'es');
  assert.equal(normalizeSupportedLang('pt'), 'pt');
  assert.equal(normalizeSupportedLang('zh'), 'zh');
  assert.equal(normalizeSupportedLang('en'), 'en');
  assert.equal(normalizeSupportedLang('de'), 'en');
  assert.equal(normalizeSupportedLang(null), 'en');
});

test('parseClientMessage parses valid payloads and rejects malformed input', () => {
  assert.deepEqual(parseClientMessage(JSON.stringify({ type: 'audio', data: 'AAAA' })), {
    type: 'audio',
    data: 'AAAA',
  });
  assert.deepEqual(parseClientMessage(JSON.stringify({ type: 'text', text: '  Bonjour Teddy  ' })), {
    type: 'text',
    text: 'Bonjour Teddy',
  });
  assert.deepEqual(parseClientMessage(JSON.stringify({ type: 'set_language', lang: 'zh' })), {
    type: 'set_language',
    lang: 'zh',
  });
  assert.equal(parseClientMessage('not-json'), null);
  assert.equal(parseClientMessage(JSON.stringify({ type: 'text', text: '   ' })), null);
});

test('parseClientInputBatch handles single messages and arrays while skipping invalid entries', () => {
  assert.deepEqual(
    parseClientInputBatch({
      messages: [
        { type: 'audio', data: 'PCM1' },
        { type: 'text', text: '  ' },
        { type: 'set_language', lang: 'pt' },
      ],
    }),
    [
      { type: 'audio', data: 'PCM1' },
      { type: 'set_language', lang: 'pt' },
    ]
  );
  assert.deepEqual(parseClientInputBatch({ type: 'text', text: 'Olá' }), [
    { type: 'text', text: 'Olá' },
  ]);
  assert.deepEqual(parseClientInputBatch(null), []);
});

test('appendTranscriptChunk merges active speaker turns and splits on speaker change', () => {
  let seq = 0;
  const nextId = () => `id-${++seq}`;
  let entries: TranscriptEntry[] = [];

  entries = appendTranscriptChunk(entries, 'user', 'Hello', nextId);
  entries = appendTranscriptChunk(entries, 'user', 'Teddy.', nextId);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].text, 'Hello Teddy.');

  entries = finalizeActiveTranscripts(entries);
  assert.equal(entries[0].finalized, true);

  entries = appendTranscriptChunk(entries, 'teddy', 'Good day.', nextId);
  assert.equal(entries.length, 2);
  assert.equal(entries[1].speaker, 'teddy');
  assert.equal(entries[1].text, 'Good day.');
});

test('buildTeddySystemInstruction includes all 5 languages, male voice tone, and Léonard Barbey CV details', () => {
  assert.equal(SUPPORTED_LANGUAGES.length, 5);

  const frPrompt = buildTeddySystemInstruction('fr');
  assert.match(frPrompt, /Teddy/);
  assert.match(frPrompt, /professional male concierge tone/i);
  assert.match(frPrompt, /French \(Français\)/);
  assert.match(frPrompt, /English/);
  assert.match(frPrompt, /Spanish/);
  assert.match(frPrompt, /Portuguese/);
  assert.match(frPrompt, /Mandarin Chinese/);
  assert.match(frPrompt, /Champagne Comtesse Lafond/);
  assert.match(frPrompt, /Château du Nozet/);
  assert.match(frPrompt, /SH Prestige Yachts/);
  assert.match(frPrompt, /Copal Beach/);
  assert.match(frPrompt, /ESCE International Business School/);
});

test('parseServerSseChunk decodes complete events and preserves trailing incomplete frames', () => {
  const chunk1 = ': connected\n\ndata: {"type":"ready","model":"gemini-4-live","voice":"Charon","lang":"fr"}\n\ndata: {"type":"output_trans';
  const first = parseServerSseChunk(chunk1);
  assert.equal(first.events.length, 1);
  assert.equal(first.events[0].type, 'ready');
  assert.equal(first.rest, 'data: {"type":"output_trans');

  const chunk2 = `${first.rest}cript","text":"Bonjour"}\n\ndata: {"type":"turn_complete"}\n\n`;
  const second = parseServerSseChunk(chunk2);
  assert.equal(second.events.length, 2);
  assert.deepEqual(second.events[0], { type: 'output_transcript', text: 'Bonjour' });
  assert.deepEqual(second.events[1], { type: 'turn_complete' });
  assert.equal(second.rest, '');
});

test('formatVoiceConnectionDiagnostic gives clear localized errors for static hosts and missing API keys', () => {
  const staticMsg = formatVoiceConnectionDiagnostic({ lang: 'fr', isStaticHost: true });
  assert.match(staticMsg, /GitHub Pages|statique/i);

  const keyMsg = formatVoiceConnectionDiagnostic({ lang: 'en', hasApiKey: false });
  assert.match(keyMsg, /GEMINI_API_KEY/);

  const detailMsg = formatVoiceConnectionDiagnostic({ lang: 'fr', detail: 'Custom upstream error' });
  assert.equal(detailMsg, 'Custom upstream error');
});


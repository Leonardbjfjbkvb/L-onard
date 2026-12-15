import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import express, { type Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, type LiveServerMessage, Modality } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';
import { buildTeddySystemInstruction, type SupportedLang } from './src/data/leonardProfile.ts';
import { createLiveEphemeralSession } from './src/server/liveToken.ts';
import {
  LIVE_MODEL_NAME,
  TEDDY_VOICE_NAME,
  normalizeSupportedLang,
  parseClientInputBatch,
  parseClientMessage,
  type ClientToServerMessage,
  type ServerToClientMessage,
} from './src/utils/liveProtocol.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const distDir = path.resolve(__dirname, 'dist');
// In AI Studio containers nginx listens on NGINX_PORT=8080 and proxies to DEFAULT_APP_PORT=3000.
// On standalone Cloud Run / Render / Railway deployments from GitHub, PORT is assigned directly to the Node process.
const PORT = process.env.NGINX_PORT
  ? Number(process.env.DEFAULT_APP_PORT) || 3000
  : Number(process.env.PORT || process.env.DEFAULT_APP_PORT) || 3000;
const IS_PRODUCTION =
  process.env.NODE_ENV === 'production' ||
  (process.env.NODE_ENV !== 'development' && fs.existsSync(path.join(distDir, 'index.html')));

// Live API (BidiGenerateContent) requires v1beta on @google/genai >= 3.0.0.
export const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY ?? '',
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

type LiveSession = Awaited<ReturnType<typeof liveAi.live.connect>>;

interface HttpLiveBridgeSession {
  id: string;
  lang: SupportedLang;
  geminiSession: LiveSession | null;
  sseRes: Response | null;
  pendingEvents: ServerToClientMessage[];
  pendingInputs: ClientToServerMessage[];
  closed: boolean;
  orphanTimer: NodeJS.Timeout | null;
  keepaliveTimer: NodeJS.Timeout | null;
}

const httpSessions = new Map<string, HttpLiveBridgeSession>();

function sendWsJson(ws: WebSocket, payload: ServerToClientMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function writeSseEvent(res: Response, payload: ServerToClientMessage) {
  if (!res.writableEnded) {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  }
}

function forwardMessageToSession(
  session: LiveSession,
  msg: ClientToServerMessage,
  onLanguageUpdated: (lang: SupportedLang) => void
) {
  if (msg.type === 'audio') {
    session.sendRealtimeInput({
      audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
    });
  } else if (msg.type === 'text') {
    session.sendRealtimeInput({ text: msg.text });
  } else if (msg.type === 'set_language') {
    session.sendContextUpdate({
      systemInstruction: buildTeddySystemInstruction(msg.lang),
    });
    onLanguageUpdated(msg.lang);
  }
}

function createGeminiCallbacks(
  lang: SupportedLang,
  emit: (payload: ServerToClientMessage) => void,
  onClose: () => void
) {
  return {
    onopen: () => {
      emit({
        type: 'ready',
        model: LIVE_MODEL_NAME,
        voice: TEDDY_VOICE_NAME,
        lang,
      });
    },
    onmessage: (message: LiveServerMessage) => {
      const content = message.serverContent;
      if (!content) return;

      if (content.inputTranscription?.text) {
        emit({
          type: 'input_transcript',
          text: content.inputTranscription.text,
        });
      }

      if (content.outputTranscription?.text) {
        emit({
          type: 'output_transcript',
          text: content.outputTranscription.text,
        });
      }

      for (const part of content.modelTurn?.parts ?? []) {
        if (part.inlineData?.data) {
          emit({
            type: 'audio',
            data: part.inlineData.data,
          });
        }
      }

      if (content.interrupted) {
        emit({ type: 'interrupted' });
      }

      if (content.turnComplete) {
        emit({ type: 'turn_complete' });
      }
    },
    onerror: (err: unknown) => {
      const message =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Gemini Live connection encountered an error.';
      emit({ type: 'error', message });
    },
    onclose: () => {
      onClose();
    },
  };
}

async function connectGeminiLiveSession(
  lang: SupportedLang,
  emit: (payload: ServerToClientMessage) => void,
  onClose: () => void
): Promise<LiveSession> {
  return liveAi.live.connect({
    model: LIVE_MODEL_NAME,
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: TEDDY_VOICE_NAME,
          },
        },
      },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      systemInstruction: buildTeddySystemInstruction(lang),
    },
    callbacks: createGeminiCallbacks(lang, emit, onClose),
  });
}

function closeHttpBridgeSession(sessionId: string) {
  const entry = httpSessions.get(sessionId);
  if (!entry || entry.closed) return;
  entry.closed = true;
  httpSessions.delete(sessionId);

  if (entry.orphanTimer) {
    clearTimeout(entry.orphanTimer);
    entry.orphanTimer = null;
  }
  if (entry.keepaliveTimer) {
    clearInterval(entry.keepaliveTimer);
    entry.keepaliveTimer = null;
  }
  if (entry.geminiSession) {
    try {
      entry.geminiSession.close();
    } catch {
      // Ignore close error
    }
    entry.geminiSession = null;
  }
  if (entry.sseRes && !entry.sseRes.writableEnded) {
    entry.sseRes.end();
  }
  entry.sseRes = null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      model: LIVE_MODEL_NAME,
      voice: TEDDY_VOICE_NAME,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY),
      supportsEphemeralToken: true,
    });
  });

  app.post('/api/live/token', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is missing on the server. Configure GEMINI_API_KEY in Secrets.',
      });
      return;
    }
    try {
      const lang = normalizeSupportedLang(
        typeof req.body?.lang === 'string' ? req.body.lang : undefined
      );
      const session = await createLiveEphemeralSession(lang);
      res.json(session);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to establish Gemini 4 Live session.';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/voices/check', async (_req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured.' });
      return;
    }
    try {
      const { voices = [] } = await liveAi.voices.list({
        type: ['prebuilt'],
        gender: ['male'],
        page_size: 25,
      });
      res.json({
        selectedVoice: TEDDY_VOICE_NAME,
        availableSampleCount: voices.length,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to query voices.';
      res.status(502).json({ error: message });
    }
  });

  // HTTP/SSE Live API bridge for environments where WebSocket upgrades are blocked
  app.post('/api/live/start', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is missing on the server. Configure GEMINI_API_KEY in Secrets.',
      });
      return;
    }

    const lang = normalizeSupportedLang(
      typeof req.body?.lang === 'string' ? req.body.lang : undefined
    );
    const sessionId = crypto.randomUUID();
    const bridge: HttpLiveBridgeSession = {
      id: sessionId,
      lang,
      geminiSession: null,
      sseRes: null,
      pendingEvents: [],
      pendingInputs: [],
      closed: false,
      orphanTimer: null,
      keepaliveTimer: null,
    };

    const emit = (payload: ServerToClientMessage) => {
      if (bridge.closed) return;
      if (bridge.sseRes && !bridge.sseRes.writableEnded) {
        writeSseEvent(bridge.sseRes, payload);
      } else {
        bridge.pendingEvents.push(payload);
      }
    };

    httpSessions.set(sessionId, bridge);
    bridge.orphanTimer = setTimeout(() => {
      if (!bridge.sseRes) {
        closeHttpBridgeSession(sessionId);
      }
    }, 20000);

    try {
      const geminiSession = await connectGeminiLiveSession(lang, emit, () => {
        closeHttpBridgeSession(sessionId);
      });

      if (bridge.closed) {
        geminiSession.close();
        return;
      }

      bridge.geminiSession = geminiSession;
      while (bridge.pendingInputs.length > 0) {
        const nextMsg = bridge.pendingInputs.shift();
        if (nextMsg) {
          forwardMessageToSession(geminiSession, nextMsg, (updatedLang) => {
            bridge.lang = updatedLang;
            emit({ type: 'language_updated', lang: updatedLang });
          });
        }
      }

      res.json({
        sessionId,
        model: LIVE_MODEL_NAME,
        voice: TEDDY_VOICE_NAME,
        lang,
      });
    } catch (err) {
      closeHttpBridgeSession(sessionId);
      const message =
        err instanceof Error ? err.message : 'Unable to establish Gemini 4 Live session.';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/live/events/:sessionId', (req, res) => {
    const bridge = httpSessions.get(req.params.sessionId);
    if (!bridge || bridge.closed) {
      res.status(404).json({ error: 'Live session not found or already closed.' });
      return;
    }

    if (bridge.orphanTimer) {
      clearTimeout(bridge.orphanTimer);
      bridge.orphanTimer = null;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    res.write(': connected\n\n');

    bridge.sseRes = res;

    while (bridge.pendingEvents.length > 0) {
      const ev = bridge.pendingEvents.shift();
      if (ev) writeSseEvent(res, ev);
    }

    bridge.keepaliveTimer = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 15000);

    res.on('close', () => {
      if (!res.writableFinished) {
        closeHttpBridgeSession(bridge.id);
      }
    });
  });

  app.post('/api/live/input/:sessionId', (req, res) => {
    const bridge = httpSessions.get(req.params.sessionId);
    if (!bridge || bridge.closed) {
      res.status(404).json({ error: 'Live session not found or already closed.' });
      return;
    }

    const messages = parseClientInputBatch(req.body);
    if (messages.length === 0) {
      res.status(400).json({ error: 'Invalid input payload.' });
      return;
    }

    for (const msg of messages) {
      if (!bridge.geminiSession) {
        bridge.pendingInputs.push(msg);
      } else {
        forwardMessageToSession(bridge.geminiSession, msg, (updatedLang) => {
          bridge.lang = updatedLang;
          const payload: ServerToClientMessage = { type: 'language_updated', lang: updatedLang };
          if (bridge.sseRes && !bridge.sseRes.writableEnded) {
            writeSseEvent(bridge.sseRes, payload);
          } else {
            bridge.pendingEvents.push(payload);
          }
        });
      }
    }

    res.status(202).json({ accepted: messages.length });
  });

  app.post('/api/live/stop/:sessionId', (req, res) => {
    closeHttpBridgeSession(req.params.sessionId);
    res.status(204).end();
  });

  const httpServer = http.createServer(app);

  if (IS_PRODUCTION) {
    app.use(express.static(distDir));
    app.all('/api/*', (_req, res) => {
      res.status(404).json({ error: 'API route not found.' });
    });
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    const host = request.headers.host ?? `localhost:${PORT}`;
    const url = new URL(request.url ?? '/', `http://${host}`);
    if (url.pathname === '/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
      return;
    }
    if (IS_PRODUCTION || process.env.DISABLE_HMR === 'true') {
      socket.destroy();
    }
  });

  wss.on('connection', async (clientWs, request) => {
    const host = request.headers.host ?? `localhost:${PORT}`;
    const url = new URL(request.url ?? '/live', `http://${host}`);
    let currentLang: SupportedLang = normalizeSupportedLang(url.searchParams.get('lang'));

    if (!process.env.GEMINI_API_KEY) {
      sendWsJson(clientWs, {
        type: 'error',
        message: 'Gemini API key is missing on the server. Configure GEMINI_API_KEY in Secrets.',
      });
      clientWs.close(1011, 'Missing API key');
      return;
    }

    let session: LiveSession | null = null;
    let isClosing = false;
    const pendingMessages: string[] = [];

    const closeAll = () => {
      if (isClosing) return;
      isClosing = true;
      if (session) {
        try {
          session.close();
        } catch {
          // Ignore close errors
        }
        session = null;
      }
      if (clientWs.readyState === WebSocket.OPEN || clientWs.readyState === WebSocket.CONNECTING) {
        clientWs.close();
      }
    };

    const handleClientPayload = (raw: string) => {
      if (!session) return;
      const msg = parseClientMessage(raw);
      if (!msg) return;
      forwardMessageToSession(session, msg, (updatedLang) => {
        currentLang = updatedLang;
        sendWsJson(clientWs, { type: 'language_updated', lang: currentLang });
      });
    };

    clientWs.on('message', (data) => {
      const raw = data.toString();
      if (!session) {
        pendingMessages.push(raw);
        return;
      }
      handleClientPayload(raw);
    });

    clientWs.on('close', () => {
      closeAll();
    });

    clientWs.on('error', () => {
      closeAll();
    });

    try {
      session = await connectGeminiLiveSession(
        currentLang,
        (payload) => sendWsJson(clientWs, payload),
        closeAll
      );

      if (isClosing) {
        session.close();
        return;
      }

      while (pendingMessages.length > 0) {
        const nextRaw = pendingMessages.shift();
        if (nextRaw) handleClientPayload(nextRaw);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to establish Gemini 4 Live session.';
      sendWsJson(clientWs, { type: 'error', message });
      closeAll();
    }
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

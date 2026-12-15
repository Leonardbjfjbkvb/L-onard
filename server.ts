import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';
import { buildTeddySystemInstruction, type SupportedLang } from './src/data/leonardProfile.ts';
import {
  LIVE_MODEL_NAME,
  TEDDY_VOICE_NAME,
  normalizeSupportedLang,
  parseClientMessage,
  type ServerToClientMessage,
} from './src/utils/liveProtocol.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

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

function sendJson(ws: WebSocket, payload: ServerToClientMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      model: LIVE_MODEL_NAME,
      voice: TEDDY_VOICE_NAME,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY),
    });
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

  if (IS_PRODUCTION) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    const host = request.headers.host ?? `localhost:${PORT}`;
    const url = new URL(request.url ?? '/', `http://${host}`);
    if (url.pathname !== '/live') {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  wss.on('connection', async (clientWs, request) => {
    const host = request.headers.host ?? `localhost:${PORT}`;
    const url = new URL(request.url ?? '/live', `http://${host}`);
    let currentLang: SupportedLang = normalizeSupportedLang(url.searchParams.get('lang'));

    if (!process.env.GEMINI_API_KEY) {
      sendJson(clientWs, {
        type: 'error',
        message: 'Gemini API key is missing on the server. Configure GEMINI_API_KEY in Secrets.',
      });
      clientWs.close(1011, 'Missing API key');
      return;
    }

    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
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

      if (msg.type === 'audio') {
        session.sendRealtimeInput({
          audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
        });
      } else if (msg.type === 'text') {
        session.sendRealtimeInput({ text: msg.text });
      } else if (msg.type === 'set_language') {
        currentLang = msg.lang;
        session.sendContextUpdate({
          systemInstruction: buildTeddySystemInstruction(currentLang),
        });
        sendJson(clientWs, { type: 'language_updated', lang: currentLang });
      }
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
      session = await liveAi.live.connect({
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
          systemInstruction: buildTeddySystemInstruction(currentLang),
        },
        callbacks: {
          onopen: () => {
            sendJson(clientWs, {
              type: 'ready',
              model: LIVE_MODEL_NAME,
              voice: TEDDY_VOICE_NAME,
              lang: currentLang,
            });
          },
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (!content) return;

            if (content.inputTranscription?.text) {
              sendJson(clientWs, {
                type: 'input_transcript',
                text: content.inputTranscription.text,
              });
            }

            if (content.outputTranscription?.text) {
              sendJson(clientWs, {
                type: 'output_transcript',
                text: content.outputTranscription.text,
              });
            }

            for (const part of content.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                sendJson(clientWs, {
                  type: 'audio',
                  data: part.inlineData.data,
                });
              }
            }

            if (content.interrupted) {
              sendJson(clientWs, { type: 'interrupted' });
            }

            if (content.turnComplete) {
              sendJson(clientWs, { type: 'turn_complete' });
            }
          },
          onerror: (err: unknown) => {
            const message =
              err instanceof Error
                ? err.message
                : typeof err === 'object' && err !== null && 'message' in err
                  ? String((err as { message: unknown }).message)
                  : 'Gemini Live connection encountered an error.';
            sendJson(clientWs, { type: 'error', message });
          },
          onclose: () => {
            closeAll();
          },
        },
      });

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
      sendJson(clientWs, { type: 'error', message });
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

import type { IncomingMessage, ServerResponse } from 'http';
import { LIVE_MODEL_NAME, TEDDY_VOICE_NAME } from '../src/utils/liveProtocol.ts';

export default function handler(_req: IncomingMessage, res: ServerResponse) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(
    JSON.stringify({
      ok: true,
      model: LIVE_MODEL_NAME,
      voice: TEDDY_VOICE_NAME,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY),
      supportsEphemeralToken: true,
    })
  );
}

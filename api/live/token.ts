import type { IncomingMessage, ServerResponse } from 'http';
import { createLiveEphemeralSession } from '../../src/server/liveToken.ts';
import { normalizeSupportedLang } from '../../src/utils/liveProtocol.ts';

type RequestWithBody = IncomingMessage & {
  body?: unknown;
};

async function readJsonBody(req: RequestWithBody): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body) as unknown;
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export default async function handler(req: RequestWithBody, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed.' }));
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.statusCode = 503;
    res.end(
      JSON.stringify({
        error: 'GEMINI_API_KEY is missing on the server. Configure it in Vercel Environment Variables or Secrets.',
      })
    );
    return;
  }

  try {
    const body = await readJsonBody(req);
    const lang = normalizeSupportedLang(typeof body.lang === 'string' ? body.lang : undefined);
    const session = await createLiveEphemeralSession(lang);
    res.statusCode = 200;
    res.end(JSON.stringify(session));
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to establish Gemini 4 Live session.';
    res.statusCode = 502;
    res.end(JSON.stringify({ error: message }));
  }
}

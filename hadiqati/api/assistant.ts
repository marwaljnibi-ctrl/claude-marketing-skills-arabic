// Vercel Serverless Function: /api/assistant
// الأسرار في Vercel → Project → Settings → Environment Variables (GEMINI_API_KEY, HADIQATI_ACCESS_TOKEN)
import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleAssistant } from '../server/assistant';

type Req = IncomingMessage & { body?: unknown };

export const config = { maxDuration: 30 };

export default async function handler(req: Req, res: ServerResponse) {
  const ip = String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? 'anon').split(',')[0].trim();
  const out = await handleAssistant(
    { method: req.method ?? 'GET', headers: req.headers, body: req.body ?? '', ip },
    process.env,
  );
  res.statusCode = out.status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(out.json));
}

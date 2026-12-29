import { createHash } from 'node:crypto';
import { advise } from '../server/advisor.mjs';

// Extra per-instance protection. No conversation or raw client address is logged.
const clients = new Map();
const windowMs = 60000;
let active = 0;
function admit(req) {
  const now = Date.now();
  const address = req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] || req.socket?.remoteAddress || '';
  const id = createHash('sha256').update(String(address).split(',')[0].trim()).digest('hex');
  for (const [k,v] of clients) if (now >= v.until && !v.busy) clients.delete(k);
  if (clients.size >= 3000 && !clients.has(id)) return null;
  const entry = clients.get(id) || { count:0, busy:false, until:now + windowMs };
  if (active >= 6 || entry.busy || entry.count >= 10) return null;
  entry.count++;
  entry.busy = true;
  clients.set(id, entry);
  active++;
  return entry;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const reject = code => res.status(code).json({ error:'Chat request unavailable' });
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return reject(405);
  }
  const headers = req.headers;
  if (headers['sec-fetch-site'] && headers['sec-fetch-site'] !== 'same-origin') return reject(403);
  const origin = headers.origin;
  if (origin && origin !== 'https://' + headers.host && !(
    /^localhost(:\d+)?$|^127\.0\.0\.1(:\d+)?$/.test(headers.host) && origin === 'http://' + headers.host
  )) return reject(403);
  if (!/^application\/json(?:\s*;|$)/i.test(headers['content-type'] || '')) return reject(415);
  if (Number(headers['content-length']) > 16384) return reject(413);
  let input;
  try {
    const body = req.body;
    input = typeof body === 'string' || Buffer.isBuffer(body) ? JSON.parse(body.toString()) : body;
  } catch { return reject(400); }
  if (!input || typeof input.message !== 'string' || !input.message.trim() || input.message.length > 700 ||
      !['el','en','pt'].includes(input.language) ||
      Object.keys(input).some(k => !['message','language','context','guided'].includes(k)) ||
      (input.context !== undefined && (typeof input.context !== 'string' || input.context.length > 10000)) ||
      (input.guided !== undefined && (typeof input.guided !== 'string' || input.guided.length > 260))) return reject(400);
  const client = admit(req);
  if (!client) {
    res.setHeader('Retry-After','60');
    return reject(429);
  }
  try {
    const result = await advise(input);
    return res.status(200).json(result);
  } catch {
    return reject(503);
  } finally { client.busy = false; active--; }
}

// Optional Cloudflare Worker for short 6-character transfer codes.
// Deploy: see sync-worker/README.md. Free tier is plenty.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
const TTL = 60 * 60 * 24 * 30; // 30 days
const MAX = 900_000; // bytes

function cors(res) {
  res.headers.set('Access-Control-Allow-Origin', '*');
  res.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.headers.set('Access-Control-Allow-Headers', 'content-type');
  return res;
}
function code() {
  const b = crypto.getRandomValues(new Uint8Array(6));
  return [...b].map(x => ALPHABET[x % ALPHABET.length]).join('');
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return cors(new Response(null, { status: 204 }));
    if (req.method === 'POST' && url.pathname === '/code') {
      const body = await req.text();
      if (!body.startsWith('LAMP1.') || body.length > MAX) return cors(new Response('bad request', { status: 400 }));
      let c;
      for (let i = 0; i < 5; i++) { c = code(); if (!(await env.CODES.get(c))) break; }
      await env.CODES.put(c, body, { expirationTtl: TTL });
      return cors(Response.json({ code: c }));
    }
    const m = url.pathname.match(/^\/code\/([A-Z0-9]{6})$/);
    if (req.method === 'GET' && m) {
      const v = await env.CODES.get(m[1]);
      return cors(v ? new Response(v, { headers: { 'content-type': 'text/plain' } }) : new Response('not found', { status: 404 }));
    }
    return cors(new Response('Lamp sync', { status: 200 }));
  },
};

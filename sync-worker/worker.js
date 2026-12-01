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

const GROUP_TTL = 60 * 60 * 24 * 400; // groups live ~13 months after their last update
const MAX_MEMBERS = 40;
const ID = /^[a-z0-9]{6,24}$/, PLAN = /^[a-z0-9]{2,20}$/;
const clean = s => String(s || '').replace(/[<>]/g, '').trim().slice(0, 30) || '?';
const member = j => ({ n: clean(j.name), d: Math.max(0, Math.min(400, j.done | 0)), t: Date.now() });
const bad = () => cors(new Response('bad request', { status: 400 }));
async function body(req) { try { const t = await req.text(); return t.length < 4000 ? JSON.parse(t) : null; } catch { return null; } }
const putG = (env, c, g) => env.CODES.put('g:' + c, JSON.stringify(g), { expirationTtl: GROUP_TTL });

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
    // ---- Shared reading plans: a small group record that friends read and update ----
    if (url.pathname === '/group' && req.method === 'POST') {
      const j = await body(req); if (!j || !PLAN.test(j.plan || '')) return bad();
      let c;
      for (let i = 0; i < 5; i++) { c = code(); if (!(await env.CODES.get('g:' + c))) break; }
      const g = { plan: j.plan, created: Date.now(), members: {}, notes: [] };
      if (ID.test(j.id || '')) g.members[j.id] = member(j);
      await putG(env, c, g);
      return cors(Response.json({ code: c, group: g }));
    }
    const gm = url.pathname.match(/^\/group\/([A-Z0-9]{6})(?:\/(me|note|leave))?$/);
    if (gm) {
      const key = 'g:' + gm[1];
      const g = await env.CODES.get(key, 'json');
      if (!g) return cors(new Response('not found', { status: 404 }));
      if (req.method === 'GET' && !gm[2]) return cors(Response.json(g));
      if (req.method !== 'POST') return bad();
      const j = await body(req); if (!j || !ID.test(j.id || '')) return bad();
      if (gm[2] === 'me') {
        if (!g.members[j.id] && Object.keys(g.members).length >= MAX_MEMBERS) return cors(new Response('full', { status: 409 }));
        g.members[j.id] = member(j);
      } else if (gm[2] === 'note') {
        const text = String(j.text || '').trim().slice(0, 280); if (!text || !g.members[j.id]) return bad();
        g.notes.push({ id: j.id, n: clean(j.name), text, t: Date.now() }); g.notes = g.notes.slice(-60);
      } else if (gm[2] === 'leave') delete g.members[j.id];
      await putG(env, gm[1], g);
      return cors(Response.json(g));
    }
    return cors(new Response('Lamp sync', { status: 200 }));
  },
};

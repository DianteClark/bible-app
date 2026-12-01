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
const PID = /^[a-z0-9]{6,20}$/, ID = /^[a-z0-9]{6,24}$/, PLAN = /^[a-z0-9]{2,20}$/;
const clean = s => String(s || '').replace(/[<>]/g, '').trim().slice(0, 30) || '?';
const member = j => ({ n: clean(j.name), d: Math.max(0, Math.min(400, j.done | 0)), t: Date.now() });
const bad = () => cors(new Response('bad request', { status: 400 }));
async function body(req) { try { const t = await req.text(); return t.length < 4000 ? JSON.parse(t) : null; } catch { return null; } }
const putM = (env, c, id, m) => env.CODES.put(`g:${c}:m:${id}`, '', { expirationTtl: GROUP_TTL, metadata: m });
/** Build the group view from its keys. KV listings can lag ~60s, so the caller's own write is merged in. */
async function readG(env, c, meta, extra = {}) {
  const g = { plan: meta.plan, created: meta.created, members: {}, notes: [], prayers: {} };
  const xs = [];
  let cursor;
  do {
    const page = await env.CODES.list({ prefix: `g:${c}:`, cursor });
    for (const k of page.keys) {
      const [, , kind, id] = k.name.split(':');
      if (kind === 'm' && k.metadata) g.members[id] = k.metadata;
      if (kind === 'n' && k.metadata) g.notes.push(k.metadata);
      if (kind === 'p' && k.metadata) g.prayers[id] = { ...k.metadata, by: [] };
      if (kind === 'x') xs.push(k.name.split(':').slice(3));
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  if (extra.p) g.prayers[extra.p[0]] = { ...extra.p[1], by: [] };
  if (extra.unp) delete g.prayers[extra.unp];
  if (extra.x) xs.push(extra.x);
  for (const [pid, who] of xs) { const p = g.prayers[pid]; if (p && !p.by.includes(who)) p.by.push(who); }
  if (extra.m) g.members[extra.m[0]] = extra.m[1];
  if (extra.gone) delete g.members[extra.gone];
  if (extra.n && !g.notes.some(n => n.t === extra.n.t && n.id === extra.n.id)) g.notes.push(extra.n);
  g.notes.sort((a, b) => a.t - b.t); g.notes = g.notes.slice(-60);
  return g;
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
    // ---- Shared reading plans: each member and each note is its own key, so writes never collide ----
    if (url.pathname === '/group' && req.method === 'POST') {
      const j = await body(req); if (!j || !PLAN.test(j.plan || '')) return bad();
      let c;
      for (let i = 0; i < 5; i++) { c = code(); if (!(await env.CODES.get('g:' + c))) break; }
      const meta = { plan: j.plan, created: Date.now() };
      await env.CODES.put('g:' + c, JSON.stringify(meta), { expirationTtl: GROUP_TTL });
      const extra = {};
      if (ID.test(j.id || '')) { extra.m = [j.id, member(j)]; await putM(env, c, j.id, extra.m[1]); }
      return cors(Response.json({ code: c, group: await readG(env, c, meta, extra) }));
    }
    const gm = url.pathname.match(/^\/group\/([A-Z0-9]{6})(?:\/(me|note|leave|pr|prayed|answer|unpr))?$/);
    if (gm) {
      const c = gm[1];
      const meta = await env.CODES.get('g:' + c, 'json');
      if (!meta) return cors(new Response('not found', { status: 404 }));
      if (req.method === 'GET' && !gm[2]) return cors(Response.json(await readG(env, c, meta)));
      if (req.method !== 'POST') return bad();
      const j = await body(req); if (!j || !ID.test(j.id || '')) return bad();
      const extra = {};
      if (gm[2] === 'me') {
        const g = await readG(env, c, meta);
        if (!g.members[j.id] && Object.keys(g.members).length >= MAX_MEMBERS) return cors(new Response('full', { status: 409 }));
        extra.m = [j.id, member(j)]; await putM(env, c, j.id, extra.m[1]);
      } else if (gm[2] === 'note') {
        const text = String(j.text || '').trim().slice(0, 240); if (!text) return bad();
        const n = { id: j.id, n: clean(j.name), text, t: Date.now() };
        await env.CODES.put(`g:${c}:n:${n.t.toString(36)}${j.id.slice(0, 4)}`, '', { expirationTtl: GROUP_TTL, metadata: n });
        extra.n = n;
      } else if (gm[2] === 'leave') { await env.CODES.delete(`g:${c}:m:${j.id}`); extra.gone = j.id; }
      else if (gm[2] === 'pr') { // share a prayer request
        const text = String(j.text || '').trim().slice(0, 240); if (!text) return bad();
        const r = { id: j.id, n: clean(j.name), text, t: Date.now() }, pid = r.t.toString(36) + j.id.slice(0, 4);
        await env.CODES.put(`g:${c}:p:${pid}`, '', { expirationTtl: GROUP_TTL, metadata: r }); extra.p = [pid, r];
      } else if (gm[2] === 'prayed') { // one key per person per request, so counts never collide
        if (!PID.test(j.pid || '')) return bad();
        await env.CODES.put(`g:${c}:x:${j.pid}:${j.id}`, '', { expirationTtl: GROUP_TTL, metadata: { t: Date.now() } }); extra.x = [j.pid, j.id];
      } else if (gm[2] === 'answer' || gm[2] === 'unpr') { // only the person who shared it can mark it answered or remove it
        if (!PID.test(j.pid || '')) return bad();
        const k = await env.CODES.getWithMetadata(`g:${c}:p:${j.pid}`);
        if (!k.metadata || k.metadata.id !== j.id) return cors(new Response('forbidden', { status: 403 }));
        if (gm[2] === 'unpr') { await env.CODES.delete(`g:${c}:p:${j.pid}`); extra.unp = j.pid; }
        else { const r = { ...k.metadata, ans: Date.now(), note: String(j.note || '').trim().slice(0, 140) }; await env.CODES.put(`g:${c}:p:${j.pid}`, '', { expirationTtl: GROUP_TTL, metadata: r }); extra.p = [j.pid, r]; }
      }
      await env.CODES.put('g:' + c, JSON.stringify(meta), { expirationTtl: GROUP_TTL }); // keep the group alive while it's used
      return cors(Response.json(await readG(env, c, meta, extra)));
    }
    return cors(new Response('Lamp sync', { status: 200 }));
  },
};

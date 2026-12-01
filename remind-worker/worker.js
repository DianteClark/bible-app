// Lamp daily reminders: stores Web Push subscriptions and sends one notification a day
// at each subscriber's chosen local time. VAPID private key is the secret VAPID_PRIVATE_JWK.
const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const concat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

function cors(res) {
  res.headers.set('Access-Control-Allow-Origin', '*');
  res.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.headers.set('Access-Control-Allow-Headers', 'content-type');
  return res;
}
async function keyFor(endpoint) {
  return 'sub:' + b64u(await crypto.subtle.digest('SHA-256', enc.encode(endpoint))).slice(0, 32);
}

// ---- VAPID (RFC 8292) ----
async function vapidAuth(env, endpoint) {
  const aud = new URL(endpoint).origin;
  const header = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUBJECT })));
  const key = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVATE_JWK), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(header + '.' + body));
  return `vapid t=${header}.${body}.${b64u(sig)}, k=${env.VAPID_PUBLIC}`;
}

// ---- Payload encryption (RFC 8291, aes128gcm) ----
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
async function encrypt(sub, text) {
  const uaPub = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const local = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256));
  const ikm = await hkdf(auth, shared, concat(enc.encode('WebPush: info\0'), uaPub, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(enc.encode(text), new Uint8Array([2]))));
  const rs = new Uint8Array(4); new DataView(rs.buffer).setUint32(0, 4096);
  return concat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}
async function sendPush(env, sub, payload) {
  return fetch(sub.endpoint, {
    method: 'POST',
    headers: { Authorization: await vapidAuth(env, sub.endpoint), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '43200', Urgency: 'normal' },
    body: await encrypt(sub, JSON.stringify(payload)),
  });
}

// Only talk to real Web Push services (stops the worker being used to POST to arbitrary URLs).
const PUSH_HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'push.apple.com', 'notify.windows.com', 'push.services.mozilla.com'];
const isPushHost = (u) => { try { const h = new URL(u).hostname; return PUSH_HOSTS.some((p) => h === p || h.endsWith('.' + p)); } catch { return false; } };
const validTz = (tz) => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; } };

// ---- Scheduling ----
function localParts(tz, d = new Date()) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, mins: +p.hour * 60 + +p.minute };
}
const MSG = {
  en: ['Time with God', 'Your daily verse is ready. Take a moment with Lamp.'],
  es: ['Tiempo con Dios', 'Tu versículo del día te espera.'],
};

async function runCron(env) {
  let cursor;
  do {
    const page = await env.KV.list({ prefix: 'sub:', cursor });
    for (const k of page.keys) {
      // One bad record (or a push service hiccup) must never stop everyone else's reminder.
      try {
        const rec = await env.KV.get(k.name, 'json');
        if (!rec) continue;
        const now = localParts(validTz(rec.tz) ? rec.tz : 'UTC');
        if (rec.last === now.day || now.mins < rec.at) continue; // already sent today, or too early
        if (now.mins - rec.at > 180) { rec.last = now.day; await env.KV.put(k.name, JSON.stringify(rec)); continue; } // missed by >3h, skip today
        const [title, body] = rec.msg || MSG[rec.lang] || MSG.en;
        const r = await sendPush(env, rec.sub, { title, body, url: env.APP_URL });
        if (r.status === 404 || r.status === 410) { await env.KV.delete(k.name); continue; }
        rec.last = now.day; rec.status = r.status;
        await env.KV.put(k.name, JSON.stringify(rec));
      } catch (e) { console.error('reminder failed', k.name, e); }
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return cors(new Response(null, { status: 204 }));
    if (url.pathname === '/vapid') return cors(new Response(env.VAPID_PUBLIC));
    if (req.method === 'POST' && (url.pathname === '/subscribe' || url.pathname === '/test')) {
      let j; try { j = await req.json(); } catch { return cors(new Response('bad json', { status: 400 })); }
      const sub = j.sub;
      if (!sub?.endpoint?.startsWith('https://') || !isPushHost(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) return cors(new Response('bad subscription', { status: 400 }));
      const k = await keyFor(sub.endpoint);
      if (url.pathname === '/test') {
        const r = await sendPush(env, sub, { title: (j.msg && j.msg[0]) || 'Lamp', body: (j.msg && j.msg[1]) || 'Reminders are on.', url: env.APP_URL });
        return cors(Response.json({ ok: r.ok, status: r.status }));
      }
      const at = Math.max(0, Math.min(1439, (j.at | 0)));
      const tzIn = String(j.tz || 'UTC').slice(0, 64);
      const prev = await env.KV.get(k, 'json');
      const rec = { sub, at, tz: validTz(tzIn) ? tzIn : 'UTC', lang: String(j.lang || 'en').slice(0, 8), msg: Array.isArray(j.msg) ? j.msg.slice(0, 2).map((s) => String(s).slice(0, 140)) : null, last: prev?.last || null };
      // If the chosen time already passed today, start tomorrow.
      if (localParts(rec.tz).mins > at && !prev) rec.last = localParts(rec.tz).day;
      await env.KV.put(k, JSON.stringify(rec));
      return cors(Response.json({ ok: true }));
    }
    if (req.method === 'POST' && url.pathname === '/unsubscribe') {
      const j = await req.json().catch(() => ({}));
      if (j.endpoint) await env.KV.delete(await keyFor(j.endpoint));
      return cors(Response.json({ ok: true }));
    }
    return cors(new Response('Lamp reminders'));
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(runCron(env)); },
};

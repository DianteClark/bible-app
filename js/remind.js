// Daily reminder notifications via Web Push + the lamp-remind Worker.
import { CONFIG } from './config.js';
import { state, save } from './store.js';
import { t, lang } from './i18n.js';

const EP = () => (CONFIG.REMIND_ENDPOINT || '').replace(/\/$/, '');
export const supported = () => !!EP() && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
// iOS only allows push for apps added to the Home Screen.
export const needsInstall = () => /iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator.standalone || matchMedia('(display-mode: standalone)').matches);

const toKey = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const msg = () => [t('rem.title', 'Time with God'), t('rem.body', 'Your daily verse is ready. Take a moment with Lamp.')];
const post = (path, body) => fetch(EP() + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

async function subscription(create) {
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub && create) {
    const key = await (await fetch(EP() + '/vapid')).text();
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(key.trim()) });
  }
  return sub;
}

export async function enable(at) {
  if ((await Notification.requestPermission()) !== 'granted') throw new Error(t('rem.denied', 'Notifications are blocked. Allow them in your browser or phone settings.'));
  const sub = await subscription(true);
  await register(sub, at);
}
const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
async function register(sub, at) {
  const r = await post('/subscribe', { sub: sub.toJSON(), at, tz: tz(), lang: lang(), msg: msg() });
  if (!r.ok) throw new Error(t('rem.server', "Couldn't reach the reminder server. Try again in a moment."));
  state.settings.remind = { on: true, at, tz: tz(), lang: lang() }; save();
}
/** Keep the server copy current when the language or time zone changes (e.g. after travel). */
export async function refresh() {
  const r = state.settings.remind;
  if (!r?.on || !supported() || Notification.permission !== 'granted' || (r.tz === tz() && r.lang === lang())) return;
  try { const sub = await subscription(false); if (sub) await register(sub, r.at); } catch { }
}
export async function disable() {
  const sub = await subscription(false);
  if (sub) { await post('/unsubscribe', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe().catch(() => {}); }
  state.settings.remind = { ...(state.settings.remind || {}), on: false }; save();
}
export async function test() {
  const sub = await subscription(false);
  if (!sub) throw new Error(t('rem.first', "Turn reminders on first."));
  const r = await post('/test', { sub: sub.toJSON(), msg: ['Lamp', t('rem.testbody', 'Reminders are working. See you tomorrow!')] });
  return r.ok && (await r.json()).ok;
}
export const toMins = v => { const [h, m] = String(v || '07:00').split(':').map(Number); return h * 60 + (m || 0); };

// Shared reading plans: read the same plan with friends, see each other's progress
// and leave short encouragements. Stored on the sync worker under a 6-letter code.
import { state, save } from './store.js';
import { CONFIG } from './config.js';
import { t } from './i18n.js';

const API = () => CONFIG.SYNC_ENDPOINT.replace(/\/$/, '') + '/group';
export const enabled = () => !!CONFIG.SYNC_ENDPOINT;
export function myId() {
  if (!state.uid) { state.uid = [...crypto.getRandomValues(new Uint8Array(8))].map(b => (b % 36).toString(36)).join('') + Date.now().toString(36).slice(-4); save(); }
  return state.uid;
}
const groups = () => (state.groups ||= {});
export const codeFor = planId => groups()[planId]?.code || '';
export const inviteUrl = (planId, code) => `${location.origin}${location.pathname}#/plans/${planId}?join=${code}`;

async function call(path, data) {
  const r = await fetch(API() + path, data ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) } : undefined);
  if (r.status === 404) throw Object.assign(new Error(t('gr.gone', 'That group link has expired or doesn’t exist.')), { gone: true });
  if (r.status === 409) throw new Error(t('gr.full', 'This group is full.'));
  const err = () => new Error(t('sy.server', "Couldn't reach the sync server. Try again in a moment."));
  if (!r.ok) throw err();
  try { return await r.json(); } catch { throw err(); }
}
// The server's listing can lag about a minute, so remember what we just wrote and merge it in.
const recent = {}, removed = new Set();

function merge(planId, g) {
  const r = recent[planId]; if (!r || Date.now() - r.t > 120000) return g;
  for (const [id, m] of Object.entries(r.g.members)) if (!g.members[id] || g.members[id].t < m.t) g.members[id] = m;
  for (const n of r.g.notes) if (!g.notes.some(x => x.t === n.t && x.id === n.id)) g.notes.push(n);
  g.prayers ||= {};
  for (const [pid, p] of Object.entries(r.g.prayers || {})) {
    const cur = g.prayers[pid];
    if (!cur) { if (!removed.has(pid)) g.prayers[pid] = p; continue; }
    cur.by = [...new Set([...(cur.by || []), ...(p.by || [])])];
    if (p.ans && !cur.ans) Object.assign(cur, { ans: p.ans, note: p.note });
  }
  for (const pid of removed) delete g.prayers[pid];
  g.notes.sort((a, b) => a.t - b.t);
  return g;
}
const remember = (planId, g) => { g = merge(planId, g); recent[planId] = { g, t: Date.now() }; return g; };
const me = done => ({ id: myId(), name: state.name || t('m.friend', 'Friend'), done });

export async function create(planId, done) {
  const { code, group } = await call('', { plan: planId, ...me(done) });
  groups()[planId] = { code, t: Date.now() }; save();
  return { code, group: remember(planId, group) };
}
export async function join(planId, code, done) {
  const g = await call(`/${code}/me`, me(done));
  if (g.plan !== planId) throw new Error(t('gr.gone', 'That group link has expired or doesn’t exist.'));
  groups()[planId] = { code, t: Date.now() }; save();
  return remember(planId, g);
}
export async function load(planId) {
  const code = codeFor(planId); if (!code) return null;
  try { return merge(planId, await call(`/${code}`)); }
  catch (e) { if (e.gone) { delete groups()[planId]; save(); } throw e; }
}
export const note = async (planId, text) => remember(planId, await call(`/${codeFor(planId)}/note`, { ...me(0), text }));
// ---- shared prayer requests ----
const post = async (planId, path, data) => remember(planId, await call(`/${codeFor(planId)}/${path}`, { ...me(0), ...data }));
export const addPrayer = (planId, text) => post(planId, 'pr', { text });
export const prayed = (planId, pid) => post(planId, 'prayed', { pid });
export const answered = (planId, pid, note) => post(planId, 'answer', { pid, note });
export const removePrayer = (planId, pid) => { removed.add(pid); return post(planId, 'unpr', { pid }); };
export async function leave(planId) {
  const code = codeFor(planId); delete groups()[planId]; delete recent[planId]; save();
  if (code) try { await call(`/${code}/leave`, { id: myId() }); } catch { }
}
const timers = {};
/** Tell the group how many days I've finished (debounced, fire-and-forget). */
export function push(planId, done) {
  if (!codeFor(planId) || !navigator.onLine) return;
  clearTimeout(timers[planId]);
  timers[planId] = setTimeout(() => call(`/${codeFor(planId)}/me`, me(done)).then(g => remember(planId, g)).catch(() => { }), 1500);
}

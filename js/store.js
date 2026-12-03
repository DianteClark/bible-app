// Local-first state. Everything lives in localStorage under one key,
// so it can be exported/imported as a transfer code.
import { todayKey } from './ui.js';

const KEY = 'lamp.v1';
const listeners = new Set();

const DEFAULT = () => ({
  v: 1,
  name: '',
  created: Date.now(),
  settings: {
    tr: 'BSB', theme: 'bright', font: 19, leading: 1.75, layout: 'para',
    rate: 1, pitch: 1, preset: 'natural', voices: {}, voice: '', canon: 'protestant', autoNext: true, sounds: true, lang: '', themeV: 2,
  },
  highlights: {},   // key "TR?:BOOK.C.V" -> { c: color, t }
  notes: {},        // same key -> { text, t }
  bookmarks: {},    // "BOOK.C" -> t
  read: {},         // "BOOK.C" -> t  (chapters finished)
  last: null,       // { tr, book, ch, x? }
  days: [],         // active day keys (for streaks)
  daily: {},        // dayKey -> true (daily verse opened)
  stories: {},      // id -> t (finished)
  trivia: { xp: 0, answered: 0, correct: 0, games: 0, perfect: 0, best: {}, medals: {}, daily: {}, lightning: 0, streakBest: 0 },
  ach: {},          // achievement id -> t
  music: { saved: [] },
  listenSecs: 0,
});

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT();
    return merge(DEFAULT(), JSON.parse(raw));
  } catch { return DEFAULT(); }
}
function merge(base, over) {
  for (const k in over) {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) merge(base[k], over[k]);
    else base[k] = over[k];
  }
  return base;
}

export const state = load();
// v2: the app went bright by default
if ((state.settings.themeV || 1) < 2) { state.settings.theme = 'bright'; state.settings.themeV = 2; }
let saveTimer = null;
function flush() {
  if (!saveTimer) return;
  clearTimeout(saveTimer); saveTimer = null;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('save failed', e); }
}
export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 120);
  listeners.forEach(fn => { try { fn(state); } catch (e) { console.error(e); } });
}
// Write pending changes right away if the app is closed or backgrounded mid-save.
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** Replace all data with `next`. This device's settings (language, voice…) are kept unless `next` overrides them. */
export function replaceState(next) {
  const fresh = merge(DEFAULT(), { ...next, settings: { ...state.settings, ...(next.settings || {}) } });
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, fresh);
  localStorage.setItem(KEY, JSON.stringify(state));
  save();
}
/** Merge an imported state into the current one (union of highlights, progress, etc). */
export function mergeState(inc) {
  const s = state;
  const newer = (a, b) => (!a || (b && (b.t || 0) > (a.t || 0))) ? b : a;
  for (const k in inc.highlights || {}) s.highlights[k] = newer(s.highlights[k], inc.highlights[k]);
  for (const k in inc.notes || {}) s.notes[k] = newer(s.notes[k], inc.notes[k]);
  Object.assign(s.bookmarks, inc.bookmarks || {});
  Object.assign(s.read, inc.read || {});
  if (inc.readP) s.readP = { ...inc.readP, ...(s.readP || {}) };
  Object.assign(s.daily, inc.daily || {});
  Object.assign(s.stories, inc.stories || {});
  for (const k in inc.ach || {}) s.ach[k] = Math.min(s.ach[k] || Infinity, inc.ach[k]);
  s.days = [...new Set([...(s.days || []), ...(inc.days || [])])].sort().slice(-800);
  const t = s.trivia, it = inc.trivia || {};
  for (const k of ['xp', 'answered', 'correct', 'games', 'perfect', 'lightning', 'streakBest']) t[k] = Math.max(t[k] || 0, it[k] || 0);
  for (const k in it.best || {}) t.best[k] = Math.max(t.best[k] || 0, it.best[k]);
  const rank = { bronze: 1, silver: 2, gold: 3 };
  for (const k in it.medals || {}) if ((rank[it.medals[k]] || 0) > (rank[t.medals[k]] || 0)) t.medals[k] = it.medals[k];
  Object.assign(t.daily, it.daily || {});
  const urls = new Set(s.music.saved.map(m => m.url));
  for (const m of inc.music?.saved || []) if (!urls.has(m.url)) s.music.saved.push(m);
  for (const k of ['favStations', 'favArtists', 'favHymns']) if (inc.music?.[k]) s.music[k] = { ...inc.music[k], ...(s.music[k] || {}) };
  if (!s.name && inc.name) s.name = inc.name;
  s.listenSecs = Math.max(s.listenSecs || 0, inc.listenSecs || 0);
  if (inc.last && !s.last) s.last = inc.last;
  s.prayed = { ...(inc.prayed || {}), ...(s.prayed || {}) }; // days the daily prayer was prayed
  s.prayDays = { ...(inc.prayDays || {}), ...(s.prayDays || {}) };
  s.memDays = { ...(inc.memDays || {}), ...(s.memDays || {}) };
  s.quiet = { ...(inc.quiet || {}), ...(s.quiet || {}) };
  s.journal ||= [];
  for (const e of inc.journal || []) { const cur = s.journal.find(x => x.id === e.id); if (!cur) s.journal.push(e); else if ((e.u || e.t) > (cur.u || cur.t)) Object.assign(cur, e); }
  s.journal.sort((a, b) => b.t - a.t);
  // Memory verses: keep whichever copy of a card is further along.
  s.memory ||= {};
  for (const k in inc.memory || {}) { const a = s.memory[k], b = inc.memory[k]; if (!a || (b.box || 0) > (a.box || 0) || ((b.box || 0) === (a.box || 0) && (b.due || 0) > (a.due || 0))) s.memory[k] = b; }
  // Prayer journal: union by id, keeping the most-updated copy.
  s.prayers ||= [];
  const byId = new Map(s.prayers.map(p => [p.id, p]));
  const stamp = p => Math.max(p.t || 0, p.last || 0, p.ans || 0);
  for (const p of inc.prayers || []) { const cur = byId.get(p.id); if (!cur) { s.prayers.push(p); byId.set(p.id, p); } else if (stamp(p) > stamp(cur)) Object.assign(cur, p); }
  // Reading plans: union of finished days.
  s.plans ||= {};
  for (const id in inc.plans || {}) {
    const a = s.plans[id], b = inc.plans[id];
    if (!a) { s.plans[id] = b; continue; }
    a.done = { ...(b.done || {}), ...(a.done || {}) };
    if (b.start && (!a.start || b.start < a.start)) a.start = b.start;
    if (b.finished && !a.finished) a.finished = b.finished;
  }
  // Kids profiles: union the children, and each extra child's progress the same way as the first.
  if (inc.kidp?.list) {
    const p = (s.kidp ||= { list: [], active: 'main' });
    for (const kid of inc.kidp.list) if (!p.list.some(x => x.id === kid.id)) p.list.push(kid);
  }
  for (const [id, kk] of Object.entries(inc.kidsP || {})) {
    const k = ((s.kidsP ||= {})[id] ||= { stories: {}, verses: {}, stars: 0 });
    Object.assign(k.stories, kk.stories || {}); Object.assign(k.verses, kk.verses || {}); k.stars = Math.max(k.stars || 0, kk.stars || 0);
  }
  // Kids Zone: union of stories and verses; stars never go down.
  if (inc.kids) {
    const k = (s.kids ||= { stories: {}, verses: {}, stars: 0 });
    k.stories = { ...(inc.kids.stories || {}), ...(k.stories || {}) };
    k.verses = { ...(inc.kids.verses || {}), ...(k.verses || {}) };
    k.stars = Math.max(k.stars || 0, inc.kids.stars || 0);
  }
  if (!s.uid && inc.uid) s.uid = inc.uid;
  if (inc.groups) s.groups = { ...inc.groups, ...(s.groups || {}) };
  // Reading spots: union by id.
  if (inc.spots?.length) { s.spots ||= []; const ids = new Set(s.spots.map(p => p.id)); for (const p of inc.spots) if (!ids.has(p.id)) s.spots.push(p); }
  // Explore progress counters.
  if (inc.explore) {
    const e = (s.explore ||= { lost: 0, deutero: 0, original: 0, trs: {}, synced: 0 }), ie = inc.explore;
    for (const k of ['lost', 'deutero', 'original', 'synced']) e[k] = Math.max(e[k] || 0, ie[k] || 0);
    e.trs = { ...(ie.trs || {}), ...(e.trs || {}) };
    if (ie.sections) e.sections = { ...ie.sections, ...(e.sections || {}) };
  }
  save();
}

export function markActive() {
  const k = todayKey();
  if (!state.days.includes(k)) { state.days.push(k); state.days = state.days.slice(-800); save(); }
}
export function streak() {
  const set = new Set(state.days);
  let n = 0; const d = new Date();
  if (!set.has(todayKey(d))) d.setDate(d.getDate() - 1); // streak still alive until end of today
  while (set.has(todayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export function bestStreak() {
  const days = [...state.days].sort();
  let best = 0, cur = 0, prev = null;
  for (const k of days) {
    const d = new Date(k + 'T12:00:00');
    cur = prev && (d - prev) / 86400000 < 1.5 ? cur + 1 : 1;
    best = Math.max(best, cur); prev = d;
  }
  return best;
}

export function vkey(book, ch, v, x) { return (x ? 'x:' : '') + `${book}.${ch}.${v}`; }

export const LEVELS = [0, 50, 120, 220, 350, 520, 740, 1000, 1300, 1650, 2050, 2500, 3000, 3600, 4300, 5100, 6000, 7000, 8200, 9500, 11000];
export const TITLES = ['Seeker', 'Listener', 'Learner', 'Disciple', 'Student', 'Reader', 'Scholar', 'Teacher', 'Elder', 'Scribe', 'Sage', 'Prophet', 'Apostle', 'Shepherd', 'Psalmist', 'Overseer', 'Evangelist', 'Pillar', 'Light', 'Crown', 'Faithful'];
export function level(xp = state.trivia.xp) {
  let l = 0; while (l + 1 < LEVELS.length && xp >= LEVELS[l + 1]) l++;
  const cur = LEVELS[l], next = LEVELS[l + 1] ?? cur + 2000;
  return { level: l + 1, title: TITLES[l] || 'Faithful', into: xp - cur, need: next - cur, pct: Math.min(100, (xp - cur) / (next - cur) * 100) };
}

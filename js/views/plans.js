// Reading plans: generated from the book list, progress saved per plan.
import { esc, toast, confetti, todayKey, sheet, share } from '../ui.js';
import { state, save, markActive } from '../store.js';
import * as bible from '../bible.js';
import * as Advent from './advent.js';
import { t } from '../i18n.js';
import * as G from '../groups.js';
const dayLbl = n => { const d = t('pl.day', 'Day'); return d.includes('{n}') ? d.replace('{n}', n) : `${d} ${n}`; };

const range = (book, a, b) => Array.from({ length: b - a + 1 }, (_, i) => `${book}.${a + i}`);
const STD = { EST: 10, DAN: 12, PSA: 150, JOL: 3 }; // Protestant chapter counts
const chaptersOf = ids => ids.flatMap(id => range(id, 1, STD[id] || bible.book(id).chapters));
const split = (chs, days) => Array.from({ length: days }, (_, d) => chs.slice(Math.round(d * chs.length / days), Math.round((d + 1) * chs.length / days)));
const NT = () => bible.PROTESTANT_IDS().slice(39);
const OT = () => bible.PROTESTANT_IDS().slice(0, 39);

export const PLANS = [
  { id: 'year', icon: '📅', color: '#1971c2', title: 'Bible in a Year', sub: 'Every chapter, Genesis to Revelation, with a little Old and New Testament each day', days: 365,
    build: () => { const o = split(chaptersOf(OT()), 365), n = split(chaptersOf(NT()), 365); return o.map((d, i) => [...d, ...n[i]]); } },
  { id: 'nt90', icon: '✝️', color: '#e8590c', title: 'New Testament in 90 Days', sub: 'About 3 chapters a day', days: 90, build: () => split(chaptersOf(NT()), 90) },
  { id: 'gospels30', icon: '🕊️', color: '#2f9e44', title: 'The Gospels in 30 Days', sub: 'Walk with Jesus through Matthew, Mark, Luke and John', days: 30, build: () => split(chaptersOf(['MAT', 'MRK', 'LUK', 'JHN']), 30) },
  { id: 'wisdom31', icon: '🎵', color: '#ae3ec9', title: 'Psalms & Proverbs in a Month', sub: '5 psalms and 1 proverb a day for 31 days', days: 31,
    build: () => Array.from({ length: 31 }, (_, d) => [...[1, 31, 61, 91, 121].map(s => s + d).filter(n => n <= 150).map(n => `PSA.${n}`), `PRO.${d + 1}`]) },
  { id: 'john21', icon: '🌱', color: '#0ca678', title: 'New to the Bible: John in 21 Days', sub: 'One chapter a day: the best place to start', days: 21, build: () => range('JHN', 1, 21).map(c => [c]) },
  { id: 'ot1y', icon: '📜', color: '#c2255c', title: 'Old Testament in 6 Months', sub: 'The story of Israel, about 5 chapters a day', days: 180, build: () => split(chaptersOf(OT()), 180) },
  // Seasonal plans (shown first while their season is on).
  { id: 'advent', icon: '🕯️', color: '#7048e8', season: 'advent', title: 'Advent: The Road to Christmas', sub: 'From the first promise in Eden to the manger in Bethlehem, one reading a day, December 1–25', days: 25,
    build: () => ['GEN.3.8-15', 'GEN.12.1-3', 'GEN.49.8-10', '2SA.7.8-16', 'ISA.7.10-14', 'ISA.9.1-7', 'ISA.11.1-10', 'ISA.40.1-11', 'ISA.53.1-12', 'JER.23.5-6', 'MIC.5.2-5', 'MAL.3.1-4', 'LUK.1.5-25', 'LUK.1.26-38', 'LUK.1.39-56', 'MAT.1.18-25', 'LUK.1.57-80', 'JHN.1.1-14', 'ISA.60.1-3', 'HEB.1.1-4', 'MAT.2.1-12', 'GAL.4.4-7', 'PHP.2.5-11', 'LUK.2.1-7', 'LUK.2.8-20'].map(r => [r]) },
  { id: 'lent', icon: '✝️', color: '#862e9c', season: 'lent', title: 'Lent: 40 Days to the Cross', sub: 'Walk with Jesus through Mark, with psalms and promises of repentance and grace', days: 40,
    build: () => ['JOL.2.12-17', 'PSA.51', ...Array.from({ length: 16 }, (_, i) => `MRK.${i + 1}`), 'PSA.32', 'PSA.130', 'ISA.55', 'HOS.6.1-3', 'LUK.15', 'LUK.18.9-14', 'JHN.3', 'JHN.4', 'JHN.9', 'JHN.11', 'MAT.5', 'MAT.6', 'MAT.7', 'ROM.5', 'ROM.6', 'ROM.8', '2CO.5', 'PHP.2', 'HEB.4.14-16', 'HEB.12.1-3', '1PE.2.21-25', 'PSA.22'].map(r => [r]) },
  { id: 'holyweek', icon: '🌿', color: '#2b8a3e', season: 'holyweek', title: 'Holy Week to Easter', sub: 'Palm Sunday to the empty tomb, day by day', days: 8,
    build: () => [['MAT.21.1-17'], ['MRK.11.12-25'], ['MRK.12.28-44'], ['MAT.26.1-16'], ['JHN.13.1-17', 'LUK.22.7-46'], ['JHN.18', 'JHN.19'], ['MAT.27.57-66'], ['JHN.20', 'LUK.24.1-12']] },
  { id: 'paul', icon: '✉️', color: '#f08c00', title: "Paul's Letters in 30 Days", sub: 'Romans through Philemon', days: 30, build: () => split(chaptersOf(['ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM']), 30) },
];
/** Western Easter Sunday for a year (Anonymous Gregorian algorithm). */
export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mo - 1, da);
}
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** The season that's on today, if any: advent (Dec 1–25), lent (Ash Wednesday to Palm Sunday), holyweek (Palm Sunday to Easter). */
export function season(now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (d.getMonth() === 11 && d.getDate() <= 25) return 'advent';
  const e = easter(d.getFullYear());
  if (d >= addDays(e, -7) && d <= e) return 'holyweek';
  if (d >= addDays(e, -46) && d < addDays(e, -7)) return 'lent';
  return '';
}
/** Seasonal plans follow the calendar: Advent day 1 is December 1 even if you start it on the 5th. */
function startKey(p, now = new Date()) {
  if (!p.season || season(now) !== p.season) return todayKey(now);
  const y = now.getFullYear(), e = easter(y);
  const d = p.season === 'advent' ? new Date(y, 11, 1) : p.season === 'lent' ? addDays(e, -46) : addDays(e, -7);
  return todayKey(d);
}
const pTitle = p => t('plan.' + p.id, p.title), pSub = p => t('plan.' + p.id + '.sub', p.sub);

function store() { state.plans ||= {}; return state.plans; }
const dayIndex = pr => Math.max(0, Math.round((new Date(todayKey() + 'T12:00:00') - new Date(pr.start + 'T12:00:00')) / 864e5));
export function activePlans() {
  const s = store();
  return PLANS.filter(p => s[p.id] && !s[p.id].finished).map(p => {
    const pr = s[p.id], days = p.build(), done = Object.keys(pr.done || {}).length;
    let next = days.findIndex((_, i) => !pr.done?.[i]); if (next < 0) next = days.length - 1;
    return { p, pr, days, done, next, behind: Math.max(0, dayIndex(pr) + 1 - done) };
  });
}

const SEASON_T = { advent: () => t('pl.s.advent', 'Advent is here'), lent: () => t('pl.s.lent', 'Lent has begun'), holyweek: () => t('pl.s.holyweek', 'Holy Week is here') };
/** Small card for the home screen. */
export function plansCard() {
  return extraCards() + plansCard0();
}
/** Seasonal extras: the Advent wreath and the year-end recap. */
function extraCards() {
  const now = new Date();
  let out = '';
  if (Advent.inSeason(now)) {
    const n = Advent.litCount(now);
    out += `<a class="card list-item season-card" href="#/advent" style="--c:#7048e8"><span style="font-size:26px">🕯️</span><div class="li-main"><div class="li-title">${t('adv.title', 'Advent Wreath')}</div><div class="li-sub">${n ? t('adv.lit', '{n} of 5 candles lit').replace('{n}', n) : t('adv.soon', 'The first candle is lit on the first Sunday of Advent')}</div></div><span class="chev">›</span></a>`;
  }
  if (now.getMonth() === 11 && now.getDate() >= 20 && now.getDate() <= 26) out += `<a class="card list-item season-card" href="#/christmas" style="--c:#f59f00"><span style="font-size:26px">⭐</span><div class="li-main"><div class="li-title">${t('ce.title', 'Christmas Eve Service')}</div><div class="li-sub">${t('ce.cardsub', 'A 15-minute candlelight service for your family')}</div></div><span class="chev">›</span></a>`;
  if (now.getMonth() === 11 && now.getDate() < 25) { const d = Math.ceil((new Date(now.getFullYear(), 11, 25) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5); out += `<div class="xmas-count">🎄 ${d === 1 ? t('ce.tomorrow', 'Christmas is tomorrow!') : t('ce.days', '{n} days until Christmas').replace('{n}', d)}</div>`; }
  if (now.getDay() === 0) out += `<a class="card list-item season-card" href="#/sermon" style="--c:#1c7ed6"><span style="font-size:26px">⛪</span><div class="li-main"><div class="li-title">${t('sn.sunday', 'At church today?')}</div><div class="li-sub">${t('sn.sundaysub', 'Take sermon notes; they save to your journal')}</div></div><span class="chev">›</span></a>`;
  if (now.getMonth() === 11 || now.getMonth() === 0) {
    const y = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
    out += `<a class="card list-item season-card recap-card" href="#/recap?y=${y}" style="--c:#f59f00"><span style="font-size:26px">✨</span><div class="li-main"><div class="li-title">${t('rc.cardtitle', 'Your {y} with God').replace('{y}', y)}</div><div class="li-sub">${t('rc.cardsub', 'A look back at your year in the Word')}</div></div><span class="chev">›</span></a>`;
  }
  return out;
}
function plansCard0() {
  const a = activePlans();
  const sp = PLANS.find(p => p.season && p.season === season());
  const seasonal = sp && !store()[sp.id] ? `<a class="card list-item plan-mini season-card" href="#/plans/${sp.id}" style="--c:${sp.color}"><span style="font-size:26px">${sp.icon}</span><div class="li-main"><div class="li-title">${SEASON_T[sp.season]()}</div><div class="li-sub">${esc(pTitle(sp))} · ${sp.days} ${t('pl.days', 'days')}</div></div><span class="chev">›</span></a>` : '';
  if (!a.length && seasonal) return seasonal;
  if (!a.length) return `<a class="card list-item plan-mini" href="#/plans"><span style="font-size:26px">📅</span><div class="li-main"><div class="li-title">${t('pl.start', 'Start a reading plan')}</div><div class="li-sub">${t('pl.startsub', 'Bible in a Year, the Gospels in 30 days and more')}</div></div><span class="chev">›</span></a>`;
  return seasonal + a.map(({ p, days, done, next }) => `<a class="card plan-mini" href="#/plans/${p.id}" style="--c:${p.color}">
    <div class="row"><span style="font-size:24px">${p.icon}</span><div style="flex:1;min-width:0"><b>${esc(pTitle(p))}</b><div class="small muted">${dayLbl(next + 1)}: ${esc(days[next].map(r => bible.refLabel(r)).join(', '))}</div></div><span class="chev">›</span></div>
    <div class="pbar"><i style="width:${(done / days.length * 100).toFixed(1)}%"></i></div></a>`).join('');
}

export async function render(ctx) {
  const { el, setTitle, params } = ctx;
  const s = store();
  if (params[0]) return planView(ctx, PLANS.find(p => p.id === params[0]));
  setTitle(t('pl.title', 'Reading Plans'));
  el.innerHTML = `<p class="muted">${t('pl.intro', 'Pick a plan and read a little each day. Tap a chapter to read it; it checks off when you finish.')}</p>
    <div class="stack">${[...PLANS].sort((a, b) => (b.season === season()) - (a.season === season()) || !!a.season - !!b.season).map(p => {
      const pr = s[p.id], done = pr ? Object.keys(pr.done || {}).length : 0;
      return `<a class="card plan-card pop" href="#/plans/${p.id}" style="--c:${p.color}">
        <div class="row"><span class="plan-icon">${p.icon}</span><div style="flex:1;min-width:0"><b>${esc(pTitle(p))}</b><div class="small muted">${esc(pSub(p))}</div>
        <div class="small" style="margin-top:4px">${p.days} ${t('pl.days', 'days')}${pr ? ` · <b style="color:var(--c)">${pr.finished ? '✓ ' + t('pl.finished', 'Finished') : Math.round(done / p.days * 100) + '%'}</b>` : ''}</div></div><span class="chev">›</span></div>
        ${pr ? `<div class="pbar"><i style="width:${(done / p.days * 100).toFixed(1)}%"></i></div>` : ''}</a>`;
    }).join('')}</div>`;
}

function planView({ el, setTitle, query }, p) {
  if (!p) { location.hash = '#/plans'; return; }
  if (query?.join && /^[A-Z0-9]{6}$/.test(query.join)) { joinFlow(p, query.join); return; }
  setTitle(pTitle(p));
  const s = store(), days = p.build();
  let first = true;
  const draw = () => {
    const pr = s[p.id];
    if (!pr) {
      el.innerHTML = `<div class="card plan-hero" style="--c:${p.color}"><div class="plan-icon big">${p.icon}</div><h2>${esc(pTitle(p))}</h2><p class="muted">${esc(pSub(p))}</p>
        <p class="small">${p.days} ${t('pl.days', 'days')} · ${days.flat().length} ${t('chs', 'chapters')}</p>
        <button class="btn primary block" id="go">${t('pl.begin', 'Start today')}</button></div>
        <h3 class="h" style="margin-top:22px">${t('pl.preview', 'First week')}</h3>
        <div class="card list">${days.slice(0, 7).map((d, i) => `<div class="list-item"><b style="width:52px">${dayLbl(i + 1)}</b><div class="li-main small">${esc(d.map(r => bible.refLabel(r)).join(', '))}</div></div>`).join('')}</div>`;
      el.querySelector('#go').onclick = () => { s[p.id] = { start: startKey(p), done: {} }; save(); draw(); toast('📅 ' + t('pl.started', 'Plan started!')); };
      return;
    }
    const done = Object.keys(pr.done).length;
    let next = days.findIndex((_, i) => !pr.done[i]); if (next < 0) next = days.length - 1;
    const behind = Math.max(0, dayIndex(pr) + 1 - done);
    el.innerHTML = `<div class="card plan-hero" style="--c:${p.color}">
        <div class="row"><span class="plan-icon">${p.icon}</span><div style="flex:1"><b>${done} / ${days.length} ${t('pl.days', 'days')}</b><div class="small muted">${pr.finished ? '🎉 ' + t('pl.finished', 'Finished') : behind > 1 ? `${behind - 1} ${t('pl.behind', 'day(s) behind: no worries, just keep going')}` : t('pl.ontrack', "You're on track")}</div></div></div>
        <div class="pbar"><i style="width:${(done / days.length * 100).toFixed(1)}%"></i></div></div>
      ${p.id === 'advent' ? `<a class="card list-item section" href="#/advent"><span style="font-size:24px">🕯️</span><div class="li-main"><div class="li-title">${t('adv.title', 'Advent Wreath')}</div><div class="li-sub">${t('adv.sub', 'Light a candle each Sunday with a family reading and prayer')}</div></div><span class="chev">›</span></a>` : ''}
      ${G.enabled() ? '<div id="together" class="section"></div>' : ''}
      <div class="plan-days">${days.map((d, i) => `
        <div class="card plan-day ${pr.done[i] ? 'done' : ''} ${i === next ? 'next' : ''}" id="d${i}">
          <button class="check" data-day="${i}" aria-label="${t('pl.markday', 'Mark this day done')}">${pr.done[i] ? '✓' : ''}</button>
          <div style="flex:1;min-width:0"><div class="small muted">${dayLbl(i + 1)}</div>
            <div class="chips">${d.map(r => { const { book, ch, v1, v2 } = bible.parseRef(r); const rd = v1 ? state.readP?.[`${book}.${ch}.${v1}-${v2}`] : state.read[`${book}.${ch}`]; return `<a class="chip ${rd ? 'active' : ''}" href="${bible.readerUrl(r)}${bible.readerUrl(r).includes('?') ? '&' : '?'}plan=${p.id}">${rd ? '✓ ' : ''}${esc(bible.refLabel(r))}</a>`; }).join('')}</div></div>
        </div>`).join('')}</div>
      <button class="btn block ghost" id="reset" style="margin-top:18px">${t('pl.reset', 'Restart or leave this plan')}</button>`;
    el.querySelectorAll('[data-day]').forEach(b => b.onclick = () => toggle(+b.dataset.day));
    el.querySelector('#reset').onclick = () => { if (confirm(t('pl.confirm', 'Remove your progress in this plan?'))) { delete s[p.id]; G.leave(p.id); save(); draw(); } };
    if (G.enabled()) together(el.querySelector('#together'), p, days.length);
    if (first && next > 1) setTimeout(() => el.querySelector('#d' + Math.max(0, next - 1))?.scrollIntoView({ block: 'start' }), 120);
    first = false;
  };
  const toggle = i => {
    const pr = s[p.id];
    if (pr.done[i]) delete pr.done[i]; else { pr.done[i] = Date.now(); markActive(); }
    if (Object.keys(pr.done).length === days.length && !pr.finished) { pr.finished = Date.now(); confetti(140); toast('🎉 ' + t('pl.complete', 'Plan complete!')); }
    G.push(p.id, Object.keys(pr.done).length);
    const y = scrollY; save(); draw(); scrollTo(0, y);
  };
  draw();
}

/** Called by the reader when a chapter is finished: auto-check plan days whose chapters are all read. */
export function onChapterRead() {
  const s = store();
  for (const p of PLANS) {
    const pr = s[p.id]; if (!pr || pr.finished) continue;
    const startT = new Date(pr.start + 'T00:00:00').getTime(); // local midnight (a bare date would be read as UTC)
    // Passage days (Advent's Luke 1:5–25, Luke 1:26–38…) can share a chapter, so finishing a chapter
    // must not tick them all. A passage counts when it was read from the plan (state.readP), or,
    // once per chapter, when that chapter has just been finished.
    const used = new Set(), fresh = Date.now() - 20000;
    for (const k in state.readP || {}) if (state.readP[k] >= fresh) used.add(k.split('.').slice(0, 2).join('.'));
    p.build().forEach((d, i) => {
      if (pr.done[i]) return;
      const claim = [];
      const ok = d.every(r => {
        const { book, ch, v1, v2 } = bible.parseRef(r), c = `${book}.${ch}`, at = state.read[c] || 0;
        if (!v1) return at >= startT;
        if ((state.readP?.[`${c}.${v1}-${v2}`] || 0) >= startT) return true;
        if (at >= Math.max(startT, fresh) && !used.has(c)) { claim.push(c); return true; }
        return false;
      });
      if (ok) { pr.done[i] = Date.now(); claim.forEach(c => used.add(c)); }
    });
    if (Object.keys(pr.done).length === p.days && !pr.finished) { pr.finished = Date.now(); confetti(140); }
    G.push(p.id, Object.keys(pr.done).length);
  }
}

// ---------- reading together ----------
function askName() {
  if (state.name) return Promise.resolve(true);
  return new Promise(res => {
    let ok = false;
    const s = sheet(`<h3>${t('gr.name', 'What should your friends call you?')}</h3><input class="input" id="nm" maxlength="30" placeholder="${t('m.nameph', 'What should we call you?')}"><button class="btn primary block" style="margin-top:12px" id="ok">${t('save')}</button>`, { onClose: () => res(ok) });
    const inp = s.el.querySelector('#nm'); setTimeout(() => inp.focus(), 300);
    s.el.querySelector('#ok').onclick = () => { const v = inp.value.trim(); if (!v) return; state.name = v; save(); ok = true; s.close(); };
  });
}
async function joinFlow(p, code) {
  const s = store();
  if (!(await askName())) { location.replace('#/plans/' + p.id); return; }
  if (!s[p.id]) { s[p.id] = { start: startKey(p), done: {} }; save(); }
  try { await G.join(p.id, code, Object.keys(s[p.id].done).length); toast('👥 ' + t('gr.joined', 'You joined the group!')); }
  catch (e) { toast(e.message); }
  location.replace('#/plans/' + p.id);
}
async function invite(p) {
  const code = G.codeFor(p.id);
  share({ title: pTitle(p), text: t('gr.invitemsg', 'Read “{plan}” with me in the Lamp Bible app:').replace('{plan}', pTitle(p)), url: G.inviteUrl(p.id, code) });
}
async function together(box, p, total, given) {
  if (!box) return;
  const s = store(), mine = () => Object.keys(s[p.id]?.done || {}).length;
  const head = `<div class="section-head"><h2>👥 ${t('gr.title', 'Read together')}</h2></div>`;
  if (!G.codeFor(p.id)) {
    box.innerHTML = `${head}<div class="card"><p class="small" style="margin-top:0">${t('gr.pitch', 'Invite friends or family to read this plan with you. You’ll see each other’s progress and can cheer each other on.')}</p>
      <button class="btn primary block" id="mk">✉️ ${t('gr.invite', 'Invite friends')}</button></div>`;
    box.querySelector('#mk').onclick = async e => {
      if (!(await askName())) return;
      e.target.disabled = true;
      try { const { group } = await G.create(p.id, mine()); invite(p); together(box, p, total, group); }
      catch (err) { toast(err.message); e.target.disabled = false; }
    };
    return;
  }
  box.innerHTML = `${head}<div class="card"><div class="spinner"></div></div>`;
  let g;
  try { g = given || await G.load(p.id); } catch (e) { box.innerHTML = `${head}<div class="card small muted">${esc(e.message)}</div>`; if (e.gone) together(box, p, total); return; }
  if (!box.isConnected) return;
  const id = G.myId();
  const members = Object.entries(g.members).sort((a, b) => b[1].d - a[1].d);
  const prs = Object.entries(g.prayers || {}).sort((a, b) => !!a[1].ans - !!b[1].ans || b[1].t - a[1].t);
  const ago = ts => { const d = Math.round((Date.now() - ts) / 864e5); return d < 1 ? t('gr.today', 'today') : t('gr.daysago', '{n}d ago').replace('{n}', d); };
  box.innerHTML = `${head}<div class="card group-card">
    <div class="list">${members.map(([mid, m]) => `<div class="gm-row"><b>${esc(m.n)}${mid === id ? ` <span class="muted small">(${t('gr.you', 'you')})</span>` : ''}</b>
      <span class="pbar"><i style="width:${Math.min(100, m.d / total * 100).toFixed(1)}%"></i></span><span class="small muted">${m.d}/${total} · ${ago(m.t)}</span></div>`).join('')}</div>
    <div class="gm-notes">${g.notes.slice(-6).reverse().map(n => `<div class="gm-note"><b>${esc(n.n)}</b> ${esc(n.text)} <span class="tiny muted">${ago(n.t)}</span></div>`).join('') || `<p class="small muted">${t('gr.nonotes', 'No messages yet. Send the first encouragement!')}</p>`}</div>
    <div class="row" style="gap:8px"><input class="input" id="msg" maxlength="240" placeholder="${t('gr.say', 'Say something encouraging…')}" aria-label="${t('gr.say', 'Say something encouraging…')}"><button class="btn primary" id="send" aria-label="${t('gr.send', 'Send')}">➤</button></div>
    <div class="gp">
      <div class="row"><b style="flex:1">🙏 ${t('gp.title', 'Prayer requests')}</b><button class="btn sm" id="addpr">＋ ${t('gp.add', 'Share a request')}</button></div>
      ${prs.length ? prs.map(([pid, r]) => `<div class="gp-item ${r.ans ? 'ans' : ''}" data-pid="${pid}">
        <div class="small"><b>${esc(r.n)}</b> · <span class="muted">${ago(r.t)}</span></div>
        <p class="gp-text">${esc(r.text)}</p>
        ${r.ans ? `<div class="pr-answer">✨ <b>${t('pr.answered', 'Answered')}</b>${r.note ? ' · ' + esc(r.note) : ''}</div>` : ''}
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <button class="btn sm ${(r.by || []).includes(id) ? '' : 'primary'}" data-a="prayed">🙏 ${(r.by || []).includes(id) ? t('gp.prayed', 'You prayed') : t('pr.iprayed', 'I prayed')}${r.by?.length ? ' · ' + r.by.length : ''}</button>
          ${r.id === id ? `${r.ans ? '' : `<button class="btn sm" data-a="ans">✨ ${t('pr.markans', 'Answered!')}</button>`}<button class="btn sm ghost" data-a="del" aria-label="${t('r.delete', 'Delete')}">✕</button>`
            : `<button class="btn sm ghost" data-a="mine">🕯️ ${t('gp.mine', 'Add to my prayer list')}</button>`}
        </div></div>`).join('') : `<p class="small muted">${t('gp.none', 'Share what you’d like prayer for, and pray for each other.')}</p>`}
    </div>
    <div class="row" style="margin-top:10px"><button class="btn sm" id="inv">✉️ ${t('gr.more', 'Invite more')}</button><span class="spacer"></span><button class="btn sm ghost" id="leave">${t('gr.leave', 'Leave group')}</button></div></div>`;
  const msg = box.querySelector('#msg');
  box.querySelector('#send').onclick = async () => {
    const text = msg.value.trim(); if (!text) return;
    try { together(box, p, total, await G.note(p.id, text)); } catch (e) { toast(e.message); }
  };
  msg.onkeydown = e => { if (e.key === 'Enter') box.querySelector('#send').click(); };
  box.querySelector('#inv').onclick = () => invite(p);
  const redraw = async f => { try { together(box, p, total, await f()); } catch (e) { toast(e.message); } };
  box.querySelector('#addpr').onclick = () => {
    const s = sheet(`<h3>🙏 ${t('gp.add', 'Share a request')}</h3><p class="small muted" style="margin-top:-6px">${t('gp.addsub', 'Everyone in this reading group will see it.')}</p>
      <textarea class="input" id="t" maxlength="240" placeholder="${t('pr.ph', 'What would you like to pray about?')}"></textarea><button class="btn primary block" id="ok" style="margin-top:12px">${t('gr.send', 'Send')}</button>`);
    const ta = s.el.querySelector('#t'); setTimeout(() => ta.focus(), 300);
    s.el.querySelector('#ok').onclick = () => { const v = ta.value.trim(); if (!v) return; s.close(); redraw(() => G.addPrayer(p.id, v)); };
  };
  box.querySelectorAll('[data-pid]').forEach(it => {
    const pid = it.dataset.pid, r = g.prayers[pid];
    it.querySelector('[data-a="prayed"]').onclick = () => { if (!(r.by || []).includes(id)) { (state.prayDays ||= {})[todayKey()] = 1; markActive(); save(); redraw(() => G.prayed(p.id, pid)); } };
    it.querySelector('[data-a="ans"]')?.addEventListener('click', () => {
      const s = sheet(`<h3>✨ ${t('pr.howans', 'How did God answer?')}</h3><p class="small muted">${t('pr.optional', 'Optional, but you’ll love reading this later.')}</p><textarea class="input" id="n" maxlength="140"></textarea><button class="btn primary block" id="ok" style="margin-top:12px">${t('pr.markans', 'Answered!')}</button>`);
      s.el.querySelector('#ok').onclick = () => { const n = s.el.querySelector('#n').value.trim(); s.close(); confetti(90); redraw(() => G.answered(p.id, pid, n)); };
    });
    it.querySelector('[data-a="del"]')?.addEventListener('click', () => { if (confirm(t('gp.delq', 'Remove this prayer request?'))) redraw(() => G.removePrayer(p.id, pid)); });
    it.querySelector('[data-a="mine"]')?.addEventListener('click', e => {
      (state.prayers ||= []).push({ id: Date.now().toString(36), text: `${r.n}: ${r.text}`, cat: 'friends', t: Date.now() }); save();
      e.target.disabled = true; e.target.textContent = '✓ ' + t('hp.added', 'Added to your prayer list');
    });
  });
  box.querySelector('#leave').onclick = async () => { if (!confirm(t('gr.leaveq', 'Leave this reading group? Your own progress stays.'))) return; await G.leave(p.id); together(box, p, total); };
  if (g.members[id]?.d !== mine()) G.push(p.id, mine());
}

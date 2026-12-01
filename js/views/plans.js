// Reading plans: generated from the book list, progress saved per plan.
import { esc, toast, confetti, todayKey } from '../ui.js';
import { state, save, markActive } from '../store.js';
import * as bible from '../bible.js';
import { t } from '../i18n.js';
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
  { id: 'paul', icon: '✉️', color: '#f08c00', title: "Paul's Letters in 30 Days", sub: 'Romans through Philemon', days: 30, build: () => split(chaptersOf(['ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM']), 30) },
];
const pTitle = p => t('plan.' + p.id, p.title), pSub = p => t('plan.' + p.id + '.sub', p.sub);

function store() { state.plans ||= {}; return state.plans; }
const dayIndex = pr => Math.max(0, Math.floor((new Date(todayKey()) - new Date(pr.start)) / 864e5));
export function activePlans() {
  const s = store();
  return PLANS.filter(p => s[p.id] && !s[p.id].finished).map(p => {
    const pr = s[p.id], days = p.build(), done = Object.keys(pr.done || {}).length;
    let next = days.findIndex((_, i) => !pr.done?.[i]); if (next < 0) next = days.length - 1;
    return { p, pr, days, done, next, behind: Math.max(0, dayIndex(pr) + 1 - done) };
  });
}

/** Small card for the home screen. */
export function plansCard() {
  const a = activePlans();
  if (!a.length) return `<a class="card list-item plan-mini" href="#/plans"><span style="font-size:26px">📅</span><div class="li-main"><div class="li-title">${t('pl.start', 'Start a reading plan')}</div><div class="li-sub">${t('pl.startsub', 'Bible in a Year, the Gospels in 30 days and more')}</div></div><span class="chev">›</span></a>`;
  return a.map(({ p, days, done, next }) => `<a class="card plan-mini" href="#/plans/${p.id}" style="--c:${p.color}">
    <div class="row"><span style="font-size:24px">${p.icon}</span><div style="flex:1;min-width:0"><b>${esc(pTitle(p))}</b><div class="small muted">${dayLbl(next + 1)}: ${esc(days[next].map(r => bible.refLabel(r)).join(', '))}</div></div><span class="chev">›</span></div>
    <div class="pbar"><i style="width:${(done / days.length * 100).toFixed(1)}%"></i></div></a>`).join('');
}

export async function render(ctx) {
  const { el, setTitle, params } = ctx;
  const s = store();
  if (params[0]) return planView(ctx, PLANS.find(p => p.id === params[0]));
  setTitle(t('pl.title', 'Reading Plans'));
  el.innerHTML = `<p class="muted">${t('pl.intro', 'Pick a plan and read a little each day. Tap a chapter to read it; it checks off when you finish.')}</p>
    <div class="stack">${PLANS.map(p => {
      const pr = s[p.id], done = pr ? Object.keys(pr.done || {}).length : 0;
      return `<a class="card plan-card pop" href="#/plans/${p.id}" style="--c:${p.color}">
        <div class="row"><span class="plan-icon">${p.icon}</span><div style="flex:1;min-width:0"><b>${esc(pTitle(p))}</b><div class="small muted">${esc(pSub(p))}</div>
        <div class="small" style="margin-top:4px">${p.days} ${t('pl.days', 'days')}${pr ? ` · <b style="color:var(--c)">${pr.finished ? '✓ ' + t('pl.finished', 'Finished') : Math.round(done / p.days * 100) + '%'}</b>` : ''}</div></div><span class="chev">›</span></div>
        ${pr ? `<div class="pbar"><i style="width:${(done / p.days * 100).toFixed(1)}%"></i></div>` : ''}</a>`;
    }).join('')}</div>`;
}

function planView({ el, setTitle }, p) {
  if (!p) { location.hash = '#/plans'; return; }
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
      el.querySelector('#go').onclick = () => { s[p.id] = { start: todayKey(), done: {} }; save(); draw(); toast('📅 ' + t('pl.started', 'Plan started!')); };
      return;
    }
    const done = Object.keys(pr.done).length;
    let next = days.findIndex((_, i) => !pr.done[i]); if (next < 0) next = days.length - 1;
    const behind = Math.max(0, dayIndex(pr) + 1 - done);
    el.innerHTML = `<div class="card plan-hero" style="--c:${p.color}">
        <div class="row"><span class="plan-icon">${p.icon}</span><div style="flex:1"><b>${done} / ${days.length} ${t('pl.days', 'days')}</b><div class="small muted">${pr.finished ? '🎉 ' + t('pl.finished', 'Finished') : behind > 1 ? `${behind - 1} ${t('pl.behind', 'day(s) behind: no worries, just keep going')}` : t('pl.ontrack', "You're on track")}</div></div></div>
        <div class="pbar"><i style="width:${(done / days.length * 100).toFixed(1)}%"></i></div></div>
      <div class="plan-days">${days.map((d, i) => `
        <div class="card plan-day ${pr.done[i] ? 'done' : ''} ${i === next ? 'next' : ''}" id="d${i}">
          <button class="check" data-day="${i}" aria-label="done">${pr.done[i] ? '✓' : ''}</button>
          <div style="flex:1;min-width:0"><div class="small muted">${dayLbl(i + 1)}</div>
            <div class="chips">${d.map(r => { const { book, ch } = bible.parseRef(r); const rd = state.read[`${book}.${ch}`]; return `<a class="chip ${rd ? 'active' : ''}" href="${bible.readerUrl(r)}?plan=${p.id}">${rd ? '✓ ' : ''}${esc(bible.refLabel(r))}</a>`; }).join('')}</div></div>
        </div>`).join('')}</div>
      <button class="btn block ghost" id="reset" style="margin-top:18px">${t('pl.reset', 'Restart or leave this plan')}</button>`;
    el.querySelectorAll('[data-day]').forEach(b => b.onclick = () => toggle(+b.dataset.day));
    el.querySelector('#reset').onclick = () => { if (confirm(t('pl.confirm', 'Remove your progress in this plan?'))) { delete s[p.id]; save(); draw(); } };
    if (first && next > 1) setTimeout(() => el.querySelector('#d' + Math.max(0, next - 1))?.scrollIntoView({ block: 'start' }), 120);
    first = false;
  };
  const toggle = i => {
    const pr = s[p.id];
    if (pr.done[i]) delete pr.done[i]; else { pr.done[i] = Date.now(); markActive(); }
    if (Object.keys(pr.done).length === days.length && !pr.finished) { pr.finished = Date.now(); confetti(140); toast('🎉 ' + t('pl.complete', 'Plan complete!')); }
    const y = scrollY; save(); draw(); scrollTo(0, y);
  };
  draw();
}

/** Called by the reader when a chapter is finished: auto-check plan days whose chapters are all read. */
export function onChapterRead() {
  const s = store();
  for (const p of PLANS) {
    const pr = s[p.id]; if (!pr || pr.finished) continue;
    const startT = new Date(pr.start).getTime();
    p.build().forEach((d, i) => {
      if (pr.done[i]) return;
      if (d.every(r => { const { book, ch } = bible.parseRef(r); return (state.read[`${book}.${ch}`] || 0) >= startT; })) pr.done[i] = Date.now();
    });
    if (Object.keys(pr.done).length === p.days && !pr.finished) { pr.finished = Date.now(); confetti(140); }
  }
}

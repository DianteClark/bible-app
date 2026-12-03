// "Your year with God": a few story cards that look back over the year, all from data on this device.
import { t, lang } from '../i18n.js';
import { esc, share, confetti } from '../ui.js';
import { state } from '../store.js';
import * as bible from '../bible.js';
import { days as rhythmDays } from '../rhythm.js';

const inYear = (ts, y) => ts > 1 && new Date(ts).getFullYear() === y;
const num = n => Number(n || 0).toLocaleString(lang());

function stats(y) {
  const dayMap = rhythmDays();
  const dayKeys = Object.keys(dayMap).filter(k => k.startsWith(y + '-'));
  const months = Array(12).fill(0); dayKeys.forEach(k => months[+k.slice(5, 7) - 1]++);
  // longest run of consecutive days
  let best = 0, run = 0, prev = null;
  for (const k of dayKeys.sort()) {
    const d = new Date(k + 'T12:00:00');
    run = prev && Math.round((d - prev) / 864e5) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = d;
  }
  const chapters = Object.entries(state.read || {}).filter(([, ts]) => inYear(ts, y)).map(([k]) => k);
  const byBook = {}; chapters.forEach(k => { const b = k.split('.')[0]; byBook[b] = (byBook[b] || 0) + 1; });
  const books = Object.keys(byBook);
  const finished = books.filter(b => { const bk = bible.book(b); return bk && byBook[b] >= bk.chapters; });
  const topBook = books.sort((a, b) => byBook[b] - byBook[a])[0];
  const hls = Object.entries(state.highlights || {}).filter(([, h]) => inYear(h.t, y)).sort((a, b) => b[1].t - a[1].t);
  const notes = Object.values(state.notes || {}).filter(n => inYear(n.t, y)).length;
  const prayers = (state.prayers || []).filter(p => inYear(p.t, y) || inYear(p.ans, y));
  const answered = prayers.filter(p => inYear(p.ans, y)).length;
  const mem = Object.values(state.memory || {});
  const learned = mem.filter(c => inYear(c.t, y)).length, mastered = mem.filter(c => inYear(c.mastered, y)).length;
  const journal = (state.journal || []).filter(e => inYear(e.t, y)).length;
  const plansDone = Object.values(state.plans || {}).filter(p => inYear(p.finished, y)).length;
  return { days: dayKeys.length, months, best, chapters: chapters.length, byBook, topBook, finished, hls, notes, prayers: prayers.length, answered, learned, mastered, journal, plansDone, listenMin: Math.round((state.listenSecs || 0) / 60), stars: state.kids?.stars || 0 };
}

export async function render({ el, setTitle, query }) {
  const now = new Date();
  const y = +query.y || (now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear());
  setTitle(t('rc.cardtitle', 'Your {y} with God').replace('{y}', y));
  const s = stats(y);
  const name = state.name ? esc(state.name) : '';
  const mName = i => new Date(y, i, 1).toLocaleDateString(lang(), { month: 'long' });
  const bestMonth = s.months.indexOf(Math.max(...s.months));
  // a verse from the year: the most recent highlight, read in your translation
  let verse = null;
  const k0 = s.hls.find(([k]) => !k.startsWith('x:'));
  if (k0) {
    const key = k0[0];
    const p = await bible.passage(key).catch(() => null);
    if (p?.verses?.length) verse = { ref: key, text: p.verses.map(v => v.text).join(' ') };
  }
  const cards = [
    { bg: '#7048e8,#f06595', html: `<div class="rc-big">✨</div><h2>${t('rc.hello', 'Your {y} with God').replace('{y}', y)}</h2><p>${(() => { const x = t('rc.intro', 'here’s a look back at the time you spent in the Word this year. Every bit of it counts.'); return name ? `${name}, ${x}` : x.charAt(0).toLocaleUpperCase(lang()) + x.slice(1); })()}</p>` },
    { bg: '#1c7ed6,#22b8cf', html: `<div class="rc-num">${num(s.days)}</div><h2>${t('rc.days', 'days with God')}</h2><p>${s.best > 1 ? t('rc.best', 'Your longest run was {n} days in a row.').replace('{n}', num(s.best)) : ''} ${s.days ? t('rc.month', '{m} was your most faithful month.').replace('{m}', mName(bestMonth)) : ''}</p>
      <div class="rc-bars">${s.months.map((v, i) => `<span style="height:${Math.max(4, v / Math.max(1, ...s.months) * 100)}%" title="${mName(i)}"></span>`).join('')}</div>` },
    { bg: '#2b8a3e,#94d82d', html: `<div class="rc-num">${num(s.chapters)}</div><h2>${t('rc.chapters', 'chapters read')}</h2>${s.topBook ? `<p>${t('rc.topbook', 'You spent the most time in {b}.').replace('{b}', `<b>${esc(bible.bookName(s.topBook))}</b>`)}</p>` : ''}${s.finished.length ? `<p>📚 ${t('rc.finished', 'Books finished')}: ${s.finished.map(b => esc(bible.bookName(b))).join(', ')}</p>` : ''}` },
    verse ? { bg: '#f59f00,#ffd43b', html: `<div class="rc-big">🖍️</div><h2>${t('rc.highlights', '{n} verses highlighted').replace('{n}', num(s.hls.length))}</h2><blockquote>“${esc(verse.text)}”<br><b>${esc(bible.refLabel(verse.ref))}</b></blockquote>` } : null,
    s.prayers ? { bg: '#e8590c,#ff922b', html: `<div class="rc-num">${num(s.prayers)}</div><h2>${t('rc.prayers', 'prayers lifted up')}</h2>${s.answered ? `<p>✨ ${t('rc.answered', '{n} marked answered. God is faithful.').replace('{n}', num(s.answered))}</p>` : `<p>${t('rc.keep', 'Keep praying. He hears every one.')}</p>`}` } : null,
    s.learned || s.mastered || s.journal || s.plansDone || s.listenMin || s.stars ? { bg: '#0c8599,#38d9a9', html: `<h2>${t('rc.more', 'And there’s more')}</h2><div class="rc-grid">
      ${s.learned ? `<div><b>${num(s.learned)}</b><span>🧠 ${t('rc.learned', 'verses learning by heart')}</span></div>` : ''}
      ${s.mastered ? `<div><b>${num(s.mastered)}</b><span>🏆 ${t('rc.mastered', 'verses mastered')}</span></div>` : ''}
      ${s.journal ? `<div><b>${num(s.journal)}</b><span>✍️ ${t('rc.journal', 'journal entries')}</span></div>` : ''}
      ${s.notes ? `<div><b>${num(s.notes)}</b><span>📝 ${t('rc.notes', 'notes')}</span></div>` : ''}
      ${s.plansDone ? `<div><b>${num(s.plansDone)}</b><span>📅 ${t('rc.plans', 'reading plans finished')}</span></div>` : ''}
      ${s.listenMin ? `<div><b>${num(s.listenMin)}</b><span>🎧 ${t('rc.listen', 'minutes listening')}</span></div>` : ''}
      ${s.stars ? `<div><b>${num(s.stars)}</b><span>⭐ ${t('rc.stars', 'kids’ stars')}</span></div>` : ''}</div>` } : null,
    { bg: '#5f3dc4,#7950f2', html: `<div class="rc-big">🕊️</div><h2>${t('rc.next', 'On to {y}').replace('{y}', y + 1)}</h2><p id="rcVerse"></p>
      <div class="row" style="gap:8px;justify-content:center;flex-wrap:wrap;margin-top:16px"><button class="btn" id="rcShare">↗ ${t('rc.share', 'Share my year')}</button><a class="btn" href="#/plans">📅 ${t('rc.plan', 'Pick a plan for next year')}</a></div>` },
  ].filter(Boolean);
  let i = 0;
  el.innerHTML = `<div class="rc-wrap"><div class="rc-prog">${cards.map(() => '<i><b></b></i>').join('')}</div><div class="rc-card" id="rcCard"></div>
    <div class="rc-nav"><button class="btn sm ghost" id="rcPrev" aria-label="${t('prev')}">‹</button><span class="small muted" id="rcN"></span><button class="btn sm ghost" id="rcNext" aria-label="${t('next')}">›</button></div>
    <p class="tiny muted center">${t('rc.private', 'Made from what’s saved on this device. Nobody else sees it unless you share it.')}</p></div>`;
  const show = () => {
    const c = cards[i];
    const box = el.querySelector('#rcCard');
    box.style.setProperty('--g', `linear-gradient(150deg, ${c.bg})`);
    box.innerHTML = c.html; box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
    el.querySelectorAll('.rc-prog i').forEach((b, j) => b.classList.toggle('on', j <= i));
    el.querySelector('#rcN').textContent = `${i + 1} / ${cards.length}`;
    if (i === cards.length - 1) {
      confetti(80);
      bible.passage('LAM.3.22-23').then(p => { const e = el.querySelector('#rcVerse'); if (e) e.innerHTML = `“${esc(p.verses.map(v => v.text).join(' '))}”<br><b>${esc(bible.refLabel('LAM.3.22-23'))}</b>`; }).catch(() => { });
      el.querySelector('#rcShare').onclick = e => { e.stopPropagation(); share({ title: t('rc.cardtitle', 'Your {y} with God').replace('{y}', y), text: summary() }); };
    }
  };
  const summary = () => [
    t('rc.cardtitle', 'Your {y} with God').replace('{y}', y),
    `📅 ${num(s.days)} ${t('rc.days', 'days with God')}`,
    `📖 ${num(s.chapters)} ${t('rc.chapters', 'chapters read')}`,
    s.hls.length ? `🖍️ ${t('rc.highlights', '{n} verses highlighted').replace('{n}', num(s.hls.length))}` : '',
    s.prayers ? `🙏 ${num(s.prayers)} ${t('rc.prayers', 'prayers lifted up')}` : '',
    s.learned ? `🧠 ${num(s.learned)} ${t('rc.learned', 'verses learning by heart')}` : '',
  ].filter(Boolean).join('\n');
  const go = d => { i = Math.max(0, Math.min(cards.length - 1, i + d)); show(); };
  el.querySelector('#rcPrev').onclick = () => go(-1);
  el.querySelector('#rcNext').onclick = () => go(1);
  el.querySelector('#rcCard').onclick = e => { if (e.target.closest('a,button')) return; const r = e.currentTarget.getBoundingClientRect(); go(e.clientX - r.left < r.width / 3 ? -1 : 1); };
  show();
  return () => { };
}


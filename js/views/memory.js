// Memory verse trainer with spaced repetition (Leitner boxes).
import { esc, plain, toast, confetti, shuffle, todayKey } from '../ui.js';
import { state, save, markActive } from '../store.js';
import * as bible from '../bible.js';
import { t } from '../i18n.js';
import * as tts from '../tts.js';

const GAPS = [0, 1, 2, 4, 7, 14, 30, 60, 120]; // days until next review per box
const STARTERS = ['JHN.3.16', 'PSA.23.1', 'PRO.3.5-6', 'PHP.4.13', 'ROM.8.28', 'JOS.1.9', 'ISA.40.31', 'JER.29.11', 'MAT.11.28', 'GAL.5.22-23', '2TI.1.7', 'ROM.12.2', 'PSA.119.105', 'EPH.2.8-9', '1JN.1.9', 'MAT.6.33', 'PHP.4.6-7', 'HEB.11.1', 'ISA.41.10', 'LAM.3.22-23'];
const deck = () => (state.memory ||= {});
const DAY = 864e5;
const due = c => (c.due || 0) <= Date.now();

export function add({ key, ref, text, tr, url }, quiet) {
  const d = deck();
  if (d[key]) { quiet || toast('🧠 ' + t('mv.already', 'Already in your memory deck')); return; }
  d[key] = { ref, text: plain(text), tr, url, box: 0, due: 0, t: Date.now() };
  save(); quiet || toast('🧠 ' + t('mv.added', 'Added to Memory Verses'));
}

export async function render(ctx) {
  const { el, setTitle, params } = ctx;
  if (params[0] === 'practice') return practice(ctx);
  setTitle(t('mv.title', 'Memory Verses'));
  const cards = Object.entries(deck()).sort((a, b) => (a[1].due || 0) - (b[1].due || 0));
  const n = cards.filter(([, c]) => due(c)).length, mastered = cards.filter(([, c]) => c.box >= 6).length;
  el.innerHTML = `
    <div class="card prayer-hero"><div class="row"><div style="flex:1"><div class="eyebrow">${esc(bible.refLabel('PSA.119.11'))}</div><p style="margin:6px 0 0">${t('mv.verse', 'I have hidden your word in my heart.')}</p></div><span style="font-size:40px">🧠</span></div>
      <div class="stat-row" style="margin-top:12px"><div class="stat"><b>${cards.length}</b><span>${t('mv.verses', 'Verses')}</span></div><div class="stat"><b>${n}</b><span>${t('mv.due', 'Due today')}</span></div><div class="stat"><b>${mastered}</b><span>${t('mv.mastered', 'Mastered')}</span></div></div></div>
    ${cards.length ? `<a class="btn primary block" style="margin-top:14px" href="#/memory/practice">${n ? `▶ ${t('mv.review', 'Review')} ${n}` : `▶ ${t('mv.extra', 'Extra practice')}`}</a>` : ''}
    <p class="small muted" style="margin-top:12px">${t('mv.how', 'Tip: in the Bible reader, tap a verse and choose 🧠 Memorize to add it here. Each verse comes back at growing intervals (1, 2, 4, 7, 14 days…) so it sticks for good.')}</p>
    ${cards.length ? `<div class="card list">${cards.map(([k, c]) => `<div class="list-item"><span class="mv-box" title="box">${'●'.repeat(Math.min(c.box, 8)) || '○'}</span><div class="li-main"><div class="li-title">${esc(c.ref)}</div><div class="li-sub">${esc(c.text.slice(0, 80))}${c.text.length > 80 ? '…' : ''}</div><div class="small ${due(c) ? '' : 'muted'}">${due(c) ? '⏰ ' + t('mv.duenow', 'Due now') : t('mv.next', 'Next review') + ' ' + new Date(c.due).toLocaleDateString()}</div></div><button class="btn sm ghost" data-del="${esc(k)}">✕</button></div>`).join('')}</div>` : ''}
    <h3 class="h" style="margin-top:22px">${t('mv.popular', 'Popular verses to start with')}</h3>
    <div class="chips" id="starters">${STARTERS.filter(r => !deck()[r]).map(r => `<button class="chip" data-ref="${r}">＋ ${esc(bible.refLabel(r))}</button>`).join('')}</div>`;
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { delete deck()[b.dataset.del]; save(); render(ctx); });
  el.querySelectorAll('[data-ref]').forEach(b => b.onclick = async () => {
    const p = await bible.passage(b.dataset.ref);
    add({ key: b.dataset.ref, ref: bible.refLabel(b.dataset.ref), text: p.verses.map(v => v.text).join(' '), tr: p.tr, url: bible.readerUrl(b.dataset.ref, p.tr) });
    render(ctx);
  });
}

const words = s => s.split(/\s+/).filter(Boolean);
const core = w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');

function practice(ctx) {
  const { el, setTitle, query = {} } = ctx;
  const pick = ['auto', 'blanks', 'letters', 'type'].includes(query.m) ? query.m : 'auto';
  setTitle(t('mv.practice', 'Practice'));
  const all = Object.entries(deck());
  let queue = all.filter(([, c]) => due(c));
  if (!queue.length) queue = shuffle(all.slice()).slice(0, 5);
  if (!queue.length) {
    el.innerHTML = `<div class="empty"><div class="big">🧠</div><p>${t('mv.nothing', 'No verses to practice yet. Add one first, then come back here.')}</p><a class="btn primary" href="#/memory">${t('mv.back', 'Back to my verses')}</a></div>`;
    return;
  }
  let i = 0, right = 0;
  const next = () => {
    if (i >= queue.length) {
      confetti(80); markActive();
      el.innerHTML = `<div class="empty"><div class="big">🎉</div><h2>${t('mv.done', 'Review done!')}</h2><p>${right} / ${queue.length} ${t('mv.remembered', 'remembered')}</p><a class="btn primary" href="#/memory">${t('mv.back', 'Back to my verses')}</a></div>`;
      return;
    }
    const [, c] = queue[i];
    // the mode gets harder as the box grows (or the one you picked): read → blanks → first letters → type it
    const mode = pick !== 'auto' ? pick : c.box < 2 ? 'read' : c.box < 4 ? 'blanks' : c.box < 6 ? 'letters' : 'type';
    const ws = words(c.text);
    // more blanks as you get to know it
    const ratio = mode === 'blanks' ? (c.box <= 2 ? .3 : c.box === 3 ? .5 : .7) : 1;
    const hideN = Math.max(1, Math.round(ws.length * ratio));
    const hide = new Set(mode === 'type' ? ws.map((w, j) => core(w) ? j : -1).filter(j => j >= 0)
      : shuffle(ws.map((w, j) => core(w).length > 2 ? j : -1).filter(j => j >= 0)).slice(0, mode === 'read' ? 0 : hideN));
    let revealed = mode === 'read', misses = 0;
    const draw = () => {
      el.innerHTML = `<div class="chips mv-modes">${[['auto', '✨ ' + t('mv.m.auto', 'Auto')], ['blanks', '🧩 ' + t('mv.m.blanksS', 'Blanks')], ['letters', '🔤 ' + t('mv.m.lettersS', 'First letters')], ['type', '⌨️ ' + t('mv.m.typeS', 'Type it')]].map(([k, l]) => `<a class="chip sm-chip ${pick === k ? 'active' : ''}" href="#/memory/practice?m=${k}">${l}</a>`).join('')}</div>
        <div class="small muted">${i + 1} / ${queue.length} · ${mode === 'read' ? t('mv.m.read', 'Read it aloud 3 times') : mode === 'blanks' ? t('mv.m.blanks', 'Fill in the missing words') : mode === 'type' ? t('mv.m.type', 'Type the first letter of each word') : t('mv.m.letters', 'First letters only: say the verse')}</div>
        <div class="card mv-card"><div class="eyebrow">${esc(c.ref)}</div>
          <div class="mv-text" translate="no">${ws.map((w, j) => {
            if (!hide.has(j) || revealed) return `<span>${esc(w)}</span>`;
            const cw = core(w);
            if (mode === 'type') return `<span class="mv-blank" data-j="${j}">${w.replace(/\p{L}/gu, '_').replace(/_{9,}/, '________')}</span>`;
            if (mode === 'letters') return `<span class="mv-blank" data-j="${j}">${esc(w.replace(cw, cw[0] + '·'.repeat(Math.min(cw.length - 1, 6))))}</span>`;
            return `<span class="mv-blank" data-j="${j}">${'_'.repeat(Math.min(cw.length, 8))}</span>`;
          }).join(' ')}</div>
          <div class="row" style="gap:8px;margin-top:12px"><button class="btn sm" id="say">🔊</button>${!revealed ? `<button class="btn sm" id="peek">👀 ${t('mv.show', 'Show answer')}</button>` : ''}</div>
          ${mode === 'type' && !revealed ? `<input class="input mv-type" id="typeIn" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="text" placeholder="${t('mv.typeph', 'Type here…')}" aria-label="${t('mv.m.type', 'Type the first letter of each word')}"><div class="small muted" style="margin-top:6px">❌ <span id="miss">${misses}</span></div>` : ''}
          ${mode === 'type' && revealed ? `<p class="small" style="margin:10px 0 0">${misses === 0 ? '🌟 ' + t('mv.perfect', 'Perfect!') : t('mv.misses', '{n} mistakes').replace('{n}', misses)}</p>` : ''}
          ${mode === 'blanks' && !revealed ? `<div class="chips" id="bank" style="margin-top:12px">${shuffle([...hide].map(j => core(ws[j]))).map(w => `<button class="chip" data-w="${esc(w)}">${esc(w)}</button>`).join('')}</div>` : ''}
        </div>
        ${revealed ? `<p class="small muted center">${t('mv.rate', 'How well did you know it?')}</p>
        <div class="row" style="gap:8px"><button class="btn block" data-r="0">😅 ${t('mv.again', 'Again')}</button><button class="btn block" data-r="1">🙂 ${t('mv.good', 'Good')}</button><button class="btn block primary" data-r="2">🤩 ${t('mv.easy', 'Easy')}</button></div>` : ''}`;
      el.querySelector('#say').onclick = () => tts.play([{ text: c.ref + '. ' + c.text }]);
      el.querySelector('#peek')?.addEventListener('click', () => { revealed = true; draw(); });
      // word bank: tap words in order to fill blanks
      const order = [...hide].sort((a, b) => a - b);
      // type it: one keystroke per word, matched against the word's first letter (accents ignored)
      const inp = el.querySelector('#typeIn');
      if (inp) {
        const base = ch => ch.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
        inp.focus({ preventScroll: true });
        inp.oninput = () => {
          const typed = inp.value; inp.value = '';
          for (const ch of typed) {
            if (!/\p{L}|\p{N}/u.test(ch)) continue;
            const j = order[0]; if (j == null) break;
            if (base(ch) === base(core(ws[j])[0])) { hide.delete(j); order.shift(); const n = el.querySelector(`.mv-blank[data-j="${j}"]`); if (n) { n.textContent = ws[j]; n.className = 'mv-ok'; } }
            else { misses++; const m = el.querySelector('#miss'); if (m) m.textContent = misses; const n = el.querySelector(`.mv-blank[data-j="${j}"]`); n?.classList.add('shake'); setTimeout(() => n?.classList.remove('shake'), 400); if (misses % 3 === 0 && n) { n.textContent = ws[j]; n.className = 'mv-hint'; hide.delete(j); order.shift(); } }
          }
          if (!hide.size) { revealed = true; draw(); }
        };
      }
      el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => {
        const j = order[0]; if (j == null) return;
        if (b.dataset.w.toLowerCase() === core(ws[j]).toLowerCase()) {
          hide.delete(j); order.shift(); b.remove();
          if (!hide.size) { revealed = true; } draw();
        } else { b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 400); }
      });
      el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
        const r = +b.dataset.r;
        c.box = r === 0 ? Math.max(0, c.box - 2) : Math.min(GAPS.length - 1, c.box + r);
        c.due = Date.now() + GAPS[c.box] * DAY - 36e5;
        (state.memDays ||= {})[todayKey()] = 1;
        if (r) right++;
        if (c.box >= 6 && !c.mastered) { c.mastered = Date.now(); toast('🏆 ' + t('mv.masteredT', 'Verse mastered!')); }
        save(); i++; next();
      });
    };
    draw();
  };
  next();
}

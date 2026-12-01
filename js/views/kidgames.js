// Kids Zone learning games: Learn to Read, Bible Match and Story Order.
import { esc, shuffle, confetti, toast } from '../ui.js';
import { state, save, markActive } from '../store.js';
import * as bible from '../bible.js';
import * as tts from '../tts.js';
import * as sfx from '../sfx.js';
import { content, t, contentLang } from '../i18n.js';

const kidsState = () => (state.kids ||= { stories: {}, verses: {}, stars: 0 });
const addStars = n => { const k = kidsState(); k.stars = (k.stars || 0) + n; k.games = (k.games || 0) + 1; save(); markActive(); };
const COLORS = ['#ff922b', '#4dabf7', '#51cf66', '#cc5de8', '#f06595', '#20c997'];
const say = (text) => tts.play([{ id: 1, text }], { lang: contentLang(), label: t('kg.read', 'Learn to Read'), kid: true });
const graphemes = (s) => {
  try { return [...new Intl.Segmenter(contentLang(), { granularity: 'grapheme' }).segment(s)].map(x => x.segment); }
  catch { return Array.from(s); }
};
const reduceMotion = () => document.documentElement.classList.contains('reduce-motion');

function finish(el, { right, total, stars, again, extra = '', line = '' }) {
  addStars(stars);
  if (right >= total * 0.7) confetti(110);
  sfx.play(right >= total * 0.7 ? 'achievement' : 'complete');
  el.innerHTML = `<div class="result-hero"><div class="rh-medal">${'⭐'.repeat(Math.max(1, Math.min(3, Math.round(right / total * 3))))}</div>
    <div class="banner-title">${right === total ? t('k.amazing', 'Amazing!') : right >= total / 2 ? t('tv.great', 'Great job!') : t('k.goodtry', 'Good try!')}</div>
    <p class="kid-text">${line || `${right} / ${total} ✓`}<br>+${stars} ⭐</p></div>
    ${extra}
    <div class="grid-2 kg-end"><a class="btn primary big-btn" href="${again}${again.includes('?') ? '&' : '?'}r=${Date.now()}">${t('tv.again', 'Play again')}</a><a class="btn big-btn" href="#/kids">${t('kids')}</a></div>`;
}

/* ---------------- Learn to Read ---------------- */
export async function read({ el, setTitle, query }) {
  setTitle(t('kg.read', 'Learn to Read'));
  const { words } = await content('games');
  const mode = query.m === 'spell' ? 'spell' : 'find';
  const pool = shuffle(words.filter(w => mode === 'find' || !/\s/.test(w.label))).slice(0, 8);
  let i = 0, right = 0;
  const tabs = `<div class="chips kg-modes">${[['find', '👀 ' + t('kg.find', 'Find the word')], ['spell', '✏️ ' + t('kg.spell', 'Spell it')]].map(([k, l]) => `<a class="chip ${mode === k ? 'active' : ''}" href="#/kids/read?m=${k}">${l}</a>`).join('')}</div>`;
  const show = () => {
    if (i >= pool.length) {
      const extra = `<div class="card kg-learned"><b>📖 ${t('kg.inbible', 'Find these words in the Bible')}</b><div class="chips">${pool.map(w => `<a class="chip" href="${bible.readerUrl(w.ref)}">${w.e} ${esc(w.label)}</a>`).join('')}</div></div>`;
      return finish(el, { right, total: pool.length, stars: right, again: `#/kids/read?m=${mode}`, extra });
    }
    const w = pool[i];
    const head = `${tabs}<div class="kg-progress"><span style="width:${i / pool.length * 100}%"></span></div>
      <div class="kg-picture pop" aria-hidden="true">${w.e}</div>`;
    if (mode === 'find') {
      const opts = shuffle([w, ...shuffle(words.filter(x => x.id !== w.id)).slice(0, 2)]);
      el.innerHTML = `${head}<p class="center kg-ask">${t('kg.which', 'Which word matches the picture?')}</p>
        <div class="kg-words">${opts.map((o, n) => `<button class="kid-answer kg-word" data-id="${o.id}" style="--c:${COLORS[n]}">${esc(o.label)}</button>`).join('')}</div>`;
      el.querySelectorAll('.kg-word').forEach(b => b.onclick = () => {
        const ok = b.dataset.id === w.id;
        if (!ok) { b.classList.add('wrong'); b.disabled = true; sfx.play('wrong'); say(b.textContent); return; }
        el.querySelectorAll('.kg-word').forEach(x => x.disabled = true);
        b.classList.add('correct'); sfx.play('correct'); say(w.label);
        if (!el.querySelector('.kg-word.wrong')) right++;
        setTimeout(() => { i++; show(); }, 1400);
      });
    } else {
      const letters = graphemes(w.label);
      const tiles = shuffle(letters.map((ch, n) => ({ ch, n })));
      let pos = 0, miss = 0;
      el.innerHTML = `${head}<p class="center kg-ask">${t('kg.spellask', 'Tap the letters in order to spell the word.')} <button class="chip sm-chip" id="hear">🔊 ${t('kg.hear', 'Hear it')}</button></p>
        <div class="kg-slots">${letters.map((_, n) => `<span class="kg-slot" data-n="${n}"></span>`).join('')}</div>
        <div class="kg-tiles">${tiles.map((x, n) => `<button class="kg-tile" data-ch="${esc(x.ch)}" style="--c:${COLORS[n % COLORS.length]}">${esc(x.ch)}</button>`).join('')}</div>
        <p class="center"><button class="chip" id="hint">💡 ${t('kg.hint', 'Show me')}</button></p>`;
      el.querySelector('#hear').onclick = () => say(w.label);
      el.querySelector('#hint').onclick = () => {
        miss++;
        const slot = el.querySelector(`.kg-slot[data-n="${pos}"]`); if (!slot) return;
        const tile = [...el.querySelectorAll('.kg-tile:not(:disabled)')].find(b => b.dataset.ch === letters[pos]);
        tile?.classList.add('glow'); setTimeout(() => tile?.classList.remove('glow'), 900);
      };
      el.querySelectorAll('.kg-tile').forEach(b => b.onclick = () => {
        if (b.dataset.ch !== letters[pos]) { miss++; sfx.play('wrong'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
        sfx.play('tap'); b.disabled = true;
        el.querySelector(`.kg-slot[data-n="${pos}"]`).textContent = b.dataset.ch;
        el.querySelector(`.kg-slot[data-n="${pos}"]`).classList.add('on');
        pos++;
        if (pos === letters.length) {
          sfx.play('correct'); say(w.label); if (miss === 0) right++;
          el.querySelector('.kg-slots').classList.add('done');
          setTimeout(() => { i++; show(); }, 1500);
        }
      });
    }
  };
  show();
}

/* ---------------- Bible Match ---------------- */
export async function match({ el, setTitle, query }) {
  setTitle(t('kg.match', 'Bible Match'));
  const mode = query.m === 'words' ? 'words' : 'pics';
  const size = { 4: 4, 6: 6, 8: 8 }[query.n] || 6;
  let cards;
  if (mode === 'pics') {
    const [kids, all] = await Promise.all([content('kids'), content('stories')]);
    const list = shuffle(all.stories.filter(s => kids.stories[s.id])).slice(0, size);
    cards = list.flatMap(s => [0, 1].map(() => ({ key: s.id, face: `<img src="assets/scenes/${s.id}-t.webp" alt="">`, name: s.title })));
  } else {
    const { words } = await content('games');
    const list = shuffle(words.slice()).slice(0, size);
    cards = list.flatMap(w => [{ key: w.id, face: `<span class="kg-emoji">${w.e}</span>`, name: w.label }, { key: w.id, face: `<span class="kg-label">${esc(w.label)}</span>`, name: w.label }]);
  }
  cards = shuffle(cards);
  const opts = `<div class="chips kg-modes">${[['pics', '🖼️ ' + t('kg.pics', 'Story pictures')], ['words', '🔤 ' + t('kg.words', 'Words & pictures')]].map(([k, l]) => `<a class="chip ${mode === k ? 'active' : ''}" href="#/kids/match?m=${k}&n=${size}">${l}</a>`).join('')}
    ${[4, 6, 8].map(n => `<a class="chip ${size === n ? 'active' : ''}" href="#/kids/match?m=${mode}&n=${n}">${n * 2} ${t('kg.cards', 'cards')}</a>`).join('')}</div>`;
  el.innerHTML = `${opts}<p class="center kg-ask">${t('kg.matchask', 'Flip two cards. Find the pairs!')} <b id="moves" class="kg-moves"></b></p>
    <div class="kg-grid ${size >= 8 ? 'four' : ''}">${cards.map((c, n) => `<button class="kg-card" data-n="${n}" aria-label="${t('kg.card', 'Card')} ${n + 1}"><span class="kg-back">✝︎</span><span class="kg-face">${c.face}</span></button>`).join('')}</div>`;
  let open = [], moves = 0, found = 0, busy = false;
  const movesEl = el.querySelector('#moves');
  el.querySelectorAll('.kg-card').forEach(b => b.onclick = () => {
    if (busy || b.classList.contains('up')) return;
    b.classList.add('up'); sfx.play('tap'); open.push(b);
    if (open.length < 2) return;
    moves++; movesEl.textContent = `${t('kg.moves', 'Moves')}: ${moves}`;
    const [a, c] = open; open = [];
    const A = cards[+a.dataset.n], C = cards[+c.dataset.n];
    if (A.key === C.key) {
      found++; a.classList.add('got'); c.classList.add('got'); sfx.play('correct');
      if (mode === 'words') say(A.name); else toast(A.name);
      if (found === size) setTimeout(() => {
        const stars = moves <= size + 2 ? 3 : moves <= size * 2 ? 2 : 1;
        finish(el, { right: stars, total: 3, stars, again: `#/kids/match?m=${mode}&n=${size}`, line: `${t('kg.moves', 'Moves')}: ${moves}` });
      }, 900);
    } else {
      busy = true;
      setTimeout(() => { a.classList.remove('up'); c.classList.remove('up'); busy = false; }, reduceMotion() ? 700 : 1000);
    }
  });
}

/* ---------------- Story Order ---------------- */
export async function order({ el, setTitle, query }) {
  setTitle(t('kg.order', 'Story Order'));
  const [kids, all] = await Promise.all([content('kids'), content('stories')]);
  const list = all.stories.filter(s => kids.stories[s.id] && kids.stories[s.id].text.length >= 3);
  const s = list.find(x => x.id === query.s) || shuffle(list.slice())[0];
  const parts = kids.stories[s.id].text.slice(0, 5);
  const cards = shuffle(parts.map((text, n) => ({ text, n })));
  let next = 0, miss = 0;
  el.innerHTML = `<div class="kid-quiz-top"><img src="assets/scenes/${s.id}-t.webp" alt=""><b>${esc(s.title)}</b></div>
    <p class="kg-ask">${t('kg.orderask', 'What happened first? Tap the parts of the story in order.')}</p>
    <ol class="kg-done" id="done"></ol>
    <div class="stack" id="left">${cards.map((c, n) => `<button class="kg-part" data-n="${c.n}" style="--c:${COLORS[n % COLORS.length]}"><span data-tx lang="${contentLang()}">${esc(c.text)}</span></button>`).join('')}</div>
    <div class="center" style="margin-top:14px"><a class="chip" href="#/kids/story/${s.id}">📚 ${t('kg.readfirst', 'Read the story first')}</a></div>`;
  el.querySelectorAll('.kg-part').forEach(b => b.onclick = () => {
    if (+b.dataset.n !== next) { miss++; sfx.play('wrong'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
    sfx.play('correct');
    const li = document.createElement('li'); li.className = 'pop'; li.innerHTML = b.innerHTML; el.querySelector('#done').appendChild(li);
    b.remove(); next++;
    if (next === parts.length) {
      const stars = miss === 0 ? 3 : miss <= 2 ? 2 : 1;
      setTimeout(() => finish(el, { right: stars, total: 3, stars, again: '#/kids/order', line: '✓', extra: `<div class="card"><b>${esc(s.title)}</b><ol class="kg-done">${parts.map(p => `<li data-tx lang="${contentLang()}">${esc(p)}</li>`).join('')}</ol></div>` }), 700);
    }
  });
}

/* ---------------- Count with the Bible ---------------- */
export async function count({ el, setTitle }) {
  setTitle(t('kg.count', 'Bible Numbers'));
  const { numbers } = await content('games');
  const pool = shuffle(numbers.slice()).slice(0, 6);
  let i = 0, right = 0;
  const show = () => {
    if (i >= pool.length) return finish(el, { right, total: pool.length, stars: right, again: '#/kids/count' });
    const q = pool[i];
    const near = [q.n - 2, q.n - 1, q.n + 1, q.n + 2].filter(x => x > 0 && x <= 13);
    const opts = shuffle([q.n, ...shuffle(near).slice(0, 2)]);
    el.innerHTML = `<div class="kg-progress"><span style="width:${i / pool.length * 100}%"></span></div>
      <p class="center kg-ask">${t('kg.howmany', 'How many can you count?')}</p>
      <div class="kg-count pop" aria-hidden="true">${Array.from({ length: q.n }, (_, k) => `<span style="animation-delay:${reduceMotion() ? 0 : k * 60}ms">${q.e}</span>`).join('')}</div>
      <div class="kg-nums">${opts.map((n, k) => `<button class="kid-answer kg-num" data-n="${n}" style="--c:${COLORS[k]}">${n.toLocaleString(contentLang())}</button>`).join('')}</div>
      <div id="fact"></div>`;
    let tries = 0;
    el.querySelectorAll('.kg-num').forEach(b => b.onclick = () => {
      if (+b.dataset.n !== q.n) { tries++; b.classList.add('wrong'); b.disabled = true; sfx.play('wrong'); return; }
      el.querySelectorAll('.kg-num').forEach(x => x.disabled = true);
      b.classList.add('correct'); sfx.play('correct'); if (!tries) right++;
      const f = el.querySelector('#fact');
      f.innerHTML = `<div class="card kg-fact pop"><b data-tx lang="${contentLang()}">${esc(q.text)}</b>
        <div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><a class="chip" href="${bible.readerUrl(q.ref)}">📖 ${esc(bible.refLabel(q.ref))}</a><button class="btn primary sm" id="nx">${t('next')} ›</button></div></div>`;
      say(q.text);
      f.querySelector('#nx').onclick = () => { tts.stop(true); i++; show(); };
      f.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'nearest' });
    });
  };
  show();
}

/* ---------------- Who Am I? ---------------- */
const KID_PEOPLE = ['Adam & Eve', 'Noah', 'Abraham', 'Joseph', 'Moses', 'Miriam', 'Joshua', 'Gideon', 'Samson', 'Ruth', 'Samuel', 'David', 'Goliath', 'Solomon', 'Elijah', 'Jonah', 'Daniel', 'Esther', 'Nehemiah', 'Mary', 'John the Baptist', 'Peter', 'Zacchaeus', 'Lazarus', 'Paul', 'The Wise Men'];
export async function who({ el, setTitle }) {
  setTitle(t('kg.who', 'Who Am I?'));
  const [en, tr] = await Promise.all([fetch('data/people.json').then(r => r.json()), content('people')]);
  const people = en.people.map((p, n) => KID_PEOPLE.includes(p.name) ? tr.people[n] : null).filter(Boolean);
  const pool = shuffle(people.slice()).slice(0, 6);
  let i = 0, right = 0;
  const mask = (s, p) => p.name.split(/\s*(?:&|,|\(|\))\s*/).filter(w => w.length > 2).reduce((x, w) => x.split(w).join('___'), s);
  const show = () => {
    if (i >= pool.length) return finish(el, { right, total: pool.length, stars: right, again: '#/kids/who' });
    const p = pool[i];
    const opts = shuffle([p, ...shuffle(people.filter(x => x !== p)).slice(0, 2)]);
    const clues = [p.role, ...(p.facts || []).slice(0, 2)].map(c => mask(c, p));
    el.innerHTML = `<div class="kg-progress"><span style="width:${i / pool.length * 100}%"></span></div>
      <div class="kg-picture pop" aria-hidden="true">${p.emoji}</div>
      <p class="center kg-ask">${t('kg.whoask', 'Listen to the clues. Who am I?')} <button class="chip sm-chip" id="hear">🔊 ${t('kg.hear', 'Hear it')}</button></p>
      <ul class="kg-clues">${clues.map(c => `<li data-tx lang="${contentLang()}">${esc(c)}</li>`).join('')}</ul>
      <div class="kg-words">${opts.map((o, n) => `<button class="kid-answer kg-word" data-k="${pool.indexOf(o) === i ? 1 : 0}" style="--c:${COLORS[n + 2]}">${esc(o.name)}</button>`).join('')}</div>
      <div id="fact"></div>`;
    el.querySelector('#hear').onclick = () => say(clues.join('. '));
    let tries = 0;
    el.querySelectorAll('.kg-word').forEach(b => b.onclick = () => {
      if (b.dataset.k !== '1') { tries++; b.classList.add('wrong'); b.disabled = true; sfx.play('wrong'); return; }
      el.querySelectorAll('.kg-word').forEach(x => x.disabled = true);
      b.classList.add('correct'); sfx.play('correct'); if (!tries) right++;
      const f = el.querySelector('#fact');
      f.innerHTML = `<div class="card kg-fact pop"><b>${esc(p.name)}</b><p data-tx lang="${contentLang()}" style="margin:6px 0 0">${esc(p.about)}</p>
        <div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><a class="chip" href="${bible.readerUrl(p.ref)}">📖 ${esc(bible.refLabel(p.ref))}</a><button class="btn primary sm" id="nx">${t('next')} ›</button></div></div>`;
      say(p.name + '. ' + p.about);
      f.querySelector('#nx').onclick = () => { tts.stop(true); i++; show(); };
      f.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'nearest' });
    });
  };
  show();
}

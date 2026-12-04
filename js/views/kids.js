// Kids Zone: simple stories, big questions, memory verses and an easy quiz.
import { esc, verseHtml, nest, shuffle, confetti, toast } from '../ui.js';
import { state, save, markActive } from '../store.js';
import * as bible from '../bible.js';
import * as tts from '../tts.js';
import * as sfx from '../sfx.js';
import { content, t, contentLang } from '../i18n.js';
import { ordered } from './stories.js';

import { kidsState } from '../kidprof.js';
import * as KP from '../kidprof.js';

export async function render(ctx) {
  document.body.classList.add('kids-mode');
  const [kids, all] = await Promise.all([content('kids'), content('stories')]);
  const stories = { ...all, stories: ordered(all.stories).filter(s => kids.stories[s.id]) };
  const sub = ctx.params[0];
  markActive();
  const cleanup = () => { if (!location.hash.startsWith('#/kids')) document.body.classList.remove('kids-mode'); tts.stop(true); };
  if (sub === 'story') await story(ctx, kids, stories);
  else if (sub === 'questions') questions(ctx, kids);
  else if (sub === 'verses') await verses(ctx, kids);
  else if (sub === 'quiz') quiz(ctx, stories);
  else if (sub === 'stories') storyList(ctx, kids, stories);
  else if (['read', 'match', 'order', 'count', 'who'].includes(sub)) await (await import('./kidgames.js'))[sub](ctx);
  else hub(ctx, kids, stories);
  return cleanup;
}

/** Story text as word spans that remember where each word starts (for read-along). */
const words = text => { let out = '', last = 0; for (const m of text.matchAll(/\S+/g)) { out += esc(text.slice(last, m.index)) + `<span class="kw" data-at="${m.index}">${esc(m[0])}</span>`; last = m.index + m[0].length; } return out + esc(text.slice(last)); };

function hub(ctx, kids, stories) {
  const { el, setTitle } = ctx;
  setTitle(t('kids'));
  const k = kidsState(), kid = KP.current();
  el.innerHTML = `
    <div class="kids-hero pop">
      <div class="row" style="justify-content:space-between;gap:8px"><button class="kp-btn" id="kpBtn">${kid ? `${kid.av} ${esc(kid.name)}` : '👤 ' + t('kp.who', 'Who’s playing?')} ▾</button><div class="kh-stars">⭐ ${k.stars}</div></div>
      <h2>${kid ? t('kp.hi', 'Hi, {name}!').replace('{name}', esc(kid.name)) : t('k.hi', 'Hi friend!')} 👋</h2>
      <p>${t('k.what', 'What do you want to do today?')}</p>
    </div>
    <div class="kids-grid">
      <a class="kid-tile pop" style="--c:#ff922b" href="#/kids/stories"><span>📚</span><b>${t('k.stories', 'Story Time')}</b><small>${Object.keys(k.stories).length}/${stories.stories.length}</small></a>
      <a class="kid-tile pop" style="--c:#4dabf7;animation-delay:60ms" href="#/kids/quiz"><span>🎯</span><b>${t('k.quiz', 'Quiz Game')}</b><small>${t('k.win', 'Win stars!')}</small></a>
      <a class="kid-tile pop" style="--c:#51cf66;animation-delay:120ms" href="#/kids/verses"><span>💡</span><b>${t('k.verses', 'Memory Verses')}</b><small>${Object.keys(k.verses).length}/${kids.verses.length}</small></a>
      <a class="kid-tile pop" style="--c:#cc5de8;animation-delay:180ms" href="#/kids/questions"><span>❓</span><b>${t('k.questions', 'Big Questions')}</b><small>${kids.questions.length}</small></a>
    </div>
    <h3 class="kids-h">🎮 ${t('kg.games', 'Learning games')}</h3>
    <div class="kids-grid kids-games">
      <a class="kid-tile pop" style="--c:#20c997" href="#/kids/read"><span>🔤</span><b>${t('kg.read', 'Learn to Read')}</b><small>${t('kg.readsub', 'Bible words & pictures')}</small></a>
      <a class="kid-tile pop" style="--c:#f06595;animation-delay:60ms" href="#/kids/match"><span>🃏</span><b>${t('kg.match', 'Bible Match')}</b><small>${t('kg.matchsub', 'Find the pairs')}</small></a>
      <a class="kid-tile pop" style="--c:#7950f2;animation-delay:120ms" href="#/kids/count"><span>🔢</span><b>${t('kg.count', 'Bible Numbers')}</b><small>${t('kg.countsub', 'Count and learn')}</small></a>
      <a class="kid-tile pop" style="--c:#1c7ed6;animation-delay:180ms" href="#/kids/who"><span>🕵️</span><b>${t('kg.who', 'Who Am I?')}</b><small>${t('kg.whosub', 'Guess the Bible hero')}</small></a>
      <a class="kid-tile pop" style="--c:#fab005;animation-delay:240ms" href="#/kids/order"><span>🧩</span><b>${t('kg.order', 'Story Order')}</b><small>${t('kg.ordersub', 'Put the story back together')}</small></a>
      <a class="kid-tile pop" style="--c:#d6336c;animation-delay:330ms" href="#/party"><span>🎲</span><b>${t('gn.short', 'Game Night')}</b><small>${t('gn.kidsub', 'Play with your family')}</small></a>
      <a class="kid-tile pop wide" style="--c:#e8590c;animation-delay:360ms" href="#/worship?t=hymns&f=kids"><span>🎵</span><b>${t('kg.songs', 'Sing Along')}</b><small>${t('kg.songssub', 'Songs for kids')}</small></a>
    </div>
    <p class="center small muted" style="margin-top:20px">${t('k.grownups', 'Grown-ups: everything in Kids Zone can be read aloud. Tap 🔊 on any page.')}</p>`;
  el.querySelector('#kpBtn').onclick = () => KP.chooser(() => hub(ctx, kids, stories));
}

function storyList({ el, setTitle }, kids, stories) {
  setTitle(t('k.stories', 'Story Time'));
  const k = kidsState();
  el.innerHTML = `<div class="kid-story-grid">${stories.stories.map((s, i) => `
    <a class="kid-story pop ${k.stories[s.id] ? 'done' : ''}" href="#/kids/story/${s.id}" style="animation-delay:${Math.min(i, 10) * 30}ms">
      <img src="assets/scenes/${s.id}-t.webp" alt="" loading="lazy"><b>${esc(s.title)}</b>${k.stories[s.id] ? '<span class="ks-star">⭐</span>' : ''}</a>`).join('')}</div>`;
}

async function story({ el, setTitle, setActions, params }, kids, stories) {
  const id = params[1];
  const i = stories.stories.findIndex(s => s.id === id);
  const s = stories.stories[i], kid = kids.stories[id];
  if (!s || !kid) { location.hash = '#/kids/stories'; return; }
  setTitle(s.title);
  const next = stories.stories[i + 1];
  const act = setActions(`<button class="icon-btn" id="read" aria-label="${t('k.readme', "Read to me")}">🔊</button>`);
  el.innerHTML = `
    <figure class="scene"><img src="assets/scenes/${id}.webp" alt=""></figure>
    <h2 class="kid-title">${esc(s.title)}</h2>
    <div id="kbody">
    <div class="kid-text">${kid.text.map((t, j) => `<p data-p="${j}" data-tx lang="${contentLang()}">${words(t)}</p>`).join('')}</div>
    <div class="kid-big pop">💛 <b>${t('k.bigidea', 'Big idea')}:</b> <span data-tx lang="${contentLang()}">${esc(kid.big)}</span></div>
    <div class="kid-ask">🗣️ <b>${t('k.talk', 'Talk about it')}:</b> <span data-tx lang="${contentLang()}">${esc(kid.ask)}</span></div></div>
    <div class="center" style="margin-top:20px"><button class="btn primary big-btn" id="done">⭐ ${t('k.iread', 'I read it!')}</button></div>
    <div class="reader-nav">${next ? `<a class="btn" href="#/kids/story/${next.id}">${t('next')}: ${esc(next.title)} ›</a>` : `<a class="btn" href="#/kids">${t('kids')}</a>`}</div>`;
  act.querySelector('#read').onclick = () => {
    if (tts.isPlaying()) return tts.stop();
    const ps = [...el.querySelectorAll('.kid-text p')];
    const extra = [...el.querySelectorAll('.kid-big [data-tx], .kid-ask [data-tx]')];
    tts.play([{ id: 't', text: s.title + '.' }, ...ps.map((p, j) => ({ id: j, text: p.textContent, lang: p.getAttribute('lang') })), ...extra.map((n, k) => ({ id: 'e' + k, text: n.textContent, lang: n.getAttribute('lang') }))], {
      lang: contentLang(), label: s.title, kid: true,
      onItem: id => { el.querySelectorAll('.kid-text p').forEach(p => p.classList.toggle('speaking', p.dataset.p === String(id))); el.querySelectorAll('.kw.on').forEach(w => w.classList.remove('on')); },
      // read-along: light up each word as it's spoken, so children can follow with their eyes
      onWord: (id, at) => {
        const p = el.querySelector(`.kid-text p[data-p="${id}"]`); if (!p) return;
        let hit = null; for (const w of p.querySelectorAll('.kw')) { if (+w.dataset.at <= at) hit = w; else break; }
        el.querySelectorAll('.kw.on').forEach(w => w.classList.remove('on')); hit?.classList.add('on');
      },
      onEnd: () => { el.querySelectorAll('.kid-text p').forEach(p => p.classList.remove('speaking')); el.querySelectorAll('.kw.on').forEach(w => w.classList.remove('on')); },
    });
  };
  el.querySelector('#done').onclick = () => {
    const k = kidsState();
    if (!k.stories[id]) { k.stories[id] = Date.now(); k.stars += 3; save(); confetti(90); sfx.play('complete'); toast('+3 ⭐⭐⭐', 'award'); }
    else toast('⭐ ✓');
  };
}

function questions({ el, setTitle }, kids) {
  setTitle(t('k.questions', 'Big Questions'));
  el.innerHTML = `<div class="stack">${kids.questions.map((q, i) => `
    <details class="kid-q pop" style="animation-delay:${i * 30}ms"><summary><span>❓</span><span>${esc(q.q)}</span></summary><p>${esc(q.a)}</p>
      <div class="row"><a class="chip" href="${bible.readerUrl(q.ref)}">📖 ${esc(bible.refLabel(q.ref))}</a><button class="chip" data-say="${i}">🔊 ${t('listen')}</button></div></details>`).join('')}</div>`;
  el.querySelectorAll('[data-say]').forEach(b => b.onclick = () => { const q = kids.questions[+b.dataset.say]; tts.play([{ id: 1, text: q.q }, { id: 2, text: q.a }], { lang: contentLang(), label: 'Big Questions', kid: true }); });
}

async function verses({ el, setTitle }, kids) {
  setTitle(t('k.verses', 'Memory Verses'));
  const k = kidsState();
  // Simple-English BBE for English; otherwise the family's own Bible translation.
  const trId = contentLang() === 'en' ? 'BBE' : state.settings.tr, vLang = bible.tr(trId).lang;
  const texts = await Promise.all(kids.verses.map(v => bible.passage(v.ref, trId).catch(() => bible.passage(v.ref))));
  el.innerHTML = `<p class="muted center">${t('k.flipinfo', 'Tap a card to flip it. Say the verse out loud 3 times, then tap “I know it!”')}</p>
    <div class="verse-cards">${kids.verses.map((v, i) => `
      <div class="flip pop ${k.verses[v.ref] ? 'learned' : ''}" data-i="${i}" style="animation-delay:${Math.min(i, 8) * 40}ms">
        <div class="flip-inner"><div class="flip-front"><div class="fc-ref">${esc(bible.refLabel(v.ref))}</div><div class="fc-simple">${esc(v.simple)}</div><div class="small">${t('k.tapflip', 'tap to flip')}</div></div>
        <div class="flip-back"><div class="fc-verse">“${verseHtml(nest(texts[i].verses.map(x => x.text).join(' ')))}”</div>
          <div class="row" style="justify-content:center;margin-top:10px"><button class="chip" data-say="${i}">🔊</button><button class="chip ${k.verses[v.ref] ? 'active' : ''}" data-know="${i}">${k.verses[v.ref] ? '⭐ ' + t('k.learned', 'Learned') : t('k.know', 'I know it!')}</button></div></div></div>
      </div>`).join('')}</div>`;
  el.querySelectorAll('.flip').forEach(f => f.onclick = e => { if (e.target.closest('button')) return; f.classList.toggle('flipped'); sfx.play('tap'); });
  el.querySelectorAll('[data-say]').forEach(b => b.onclick = () => { const i = +b.dataset.say; tts.play([{ id: 1, text: bible.refLabel(kids.verses[i].ref) + '. ' + texts[i].verses.map(x => x.text).join(' ') }], { lang: vLang, label: t('k.verses', 'Memory Verses'), kid: true }); });
  el.querySelectorAll('[data-know]').forEach(b => b.onclick = () => {
    const v = kids.verses[+b.dataset.know];
    if (!k.verses[v.ref]) { k.verses[v.ref] = Date.now(); k.stars += 2; save(); confetti(60); sfx.play('achievement'); toast('+2 ⭐', 'award'); b.textContent = '⭐ ' + t('k.learned', 'Learned'); b.classList.add('active'); b.closest('.flip').classList.add('learned'); }
  });
}

function quiz({ el, setTitle }, stories) {
  setTitle(t('k.quiz', 'Quiz Game'));
  const pool = shuffle(stories.stories.flatMap(s => s.quiz.map(q => ({ ...q, story: s }))) ).slice(0, 6);
  let i = 0, right = 0;
  const show = () => {
    if (i >= pool.length) {
      const stars = right;
      const k = kidsState(); k.stars += stars; save();
      if (right >= 4) confetti(120);
      sfx.play(right >= 4 ? 'achievement' : 'complete');
      el.innerHTML = `<div class="result-hero"><div class="rh-medal">${'⭐'.repeat(Math.max(1, Math.min(3, Math.ceil(right / 2))))}</div><div class="banner-title">${right >= 5 ? t('k.amazing', 'Amazing!') : right >= 3 ? t('tv.great', 'Great job!') : t('k.goodtry', 'Good try!')}</div>
        <p class="kid-text">${right} / ${pool.length} ✓<br>+${stars} ⭐</p></div>
        <div class="grid-2"><a class="btn primary big-btn" href="#/kids/quiz?r=${Date.now()}">${t('tv.again', 'Play again')}</a><a class="btn big-btn" href="#/kids">${t('kids')}</a></div>`;
      return;
    }
    const q = pool[i];
    const order = shuffle(q.a.map((_, j) => j));
    el.innerHTML = `<div class="kid-quiz-top"><img src="assets/scenes/${q.story.id}-t.webp" alt=""><span>${i + 1} / ${pool.length}</span></div>
      <div class="q-text kid-q-text">${esc(q.q)}</div>
      <div class="kid-answers">${order.map((j, n) => `<button class="kid-answer" data-j="${j}" style="--c:${['#ff922b', '#4dabf7', '#51cf66', '#cc5de8'][n]}">${esc(q.a[j])}</button>`).join('')}</div>`;
    el.querySelectorAll('.kid-answer').forEach(b => b.onclick = () => {
      el.querySelectorAll('.kid-answer').forEach(x => x.disabled = true);
      const ok = +b.dataset.j === q.c;
      b.classList.add(ok ? 'correct' : 'wrong');
      if (!ok) el.querySelector(`.kid-answer[data-j="${q.c}"]`).classList.add('correct'); else right++;
      sfx.play(ok ? 'correct' : 'wrong');
      setTimeout(() => { i++; show(); }, 1300);
    });
  };
  show();
}

import { t, translateButton, content, contentLang } from '../i18n.js';
import { esc, verseHtml, getJSON, toast, confetti } from '../ui.js';
import { state, save, markActive } from '../store.js';
import * as bible from '../bible.js';
import * as tts from '../tts.js';
import * as sfx from '../sfx.js';

/** Stories added later carry an "after" id so they appear in Bible order. */
export function ordered(list) {
  const base = list.filter(s => !s.after), extra = list.filter(s => s.after);
  const out = [...base];
  for (let pass = 0; pass < 3 && extra.length; pass++)
    for (const s of [...extra]) { const k = out.findIndex(x => x.id === s.after); if (k >= 0) { let j = k + 1; while (out[j]?.after === s.after) j++; out.splice(j, 0, s); extra.splice(extra.indexOf(s), 1); } }
  return [...out, ...extra];
}
export async function render(ctx) {
  const raw = await content('stories');
  const data = { ...raw, stories: ordered(raw.stories) };
  if (ctx.mode === 'story') return story(ctx, data);
  const { el, setTitle } = ctx;
  setTitle(t('storymode'));
  const done = data.stories.filter(s => state.stories[s.id]).length;
  el.innerHTML = `
    <div class="card">
      <div class="eyebrow">${t('s.big', 'The big story')}</div>
      <h2 class="h" style="margin:6px 0 4px">${t('s.title', 'From Creation to New Creation')}</h2>
      <p class="muted small" style="margin:0 0 12px">${t('s.intro', 'Key moments of the Bible, told simply. Finish each one to collect it.')}</p>
      <div class="progress"><i style="width:${done / data.stories.length * 100}%"></i></div>
      <div class="small muted" style="margin-top:6px">${done} / ${data.stories.length}</div>
    </div>
    ${data.eras.map(era => `<div class="era"><h3>${esc(era.title)}</h3>${data.stories.filter(s => s.era === era.id).map(s => `
      <a class="story-card ${state.stories[s.id] ? 'done' : ''}" href="#/story/${s.id}">
        <div class="sc-art"><img src="assets/scenes/${s.id}-t.webp" alt="" loading="lazy" onerror="this.replaceWith(document.createTextNode('${s.art}'))"></div>
        <div style="flex:1;min-width:0"><div class="sc-title">${esc(s.title)}</div><div class="sc-sub">${esc(s.subtitle)}</div></div>
        <span>${state.stories[s.id] ? '✅' : '<span class="chev">›</span>'}</span>
      </a>`).join('')}</div>`).join('')}`;
}

async function story(ctx, data) {
  const { el, setTitle, setActions, params } = ctx;
  const i = data.stories.findIndex(s => s.id === params[0]);
  const s = data.stories[i];
  if (!s) { location.hash = '#/stories'; return; }
  const era = data.eras.find(e => e.id === s.era);
  setTitle(s.title);
  markActive();
  const kv = s.keyverse ? await bible.passage(s.keyverse) : null;
  const prev = data.stories[i - 1], next = data.stories[i + 1];
  const already = !!state.stories[s.id];
  const act = setActions(`<button class="icon-btn" id="listen" aria-label="Listen">🔊</button>`);

  el.innerHTML = `
    <figure class="scene"><img src="assets/scenes/${s.id}.webp" alt="Illustration: ${esc(s.title)}" onerror="this.parentNode.remove()"></figure>
    <div class="story-hero">
      <div class="eyebrow" style="margin-top:12px">${esc(era?.title || '')} · ${i + 1} / ${data.stories.length}</div>
      <h2>${esc(s.title)}</h2>
      <div class="muted">${esc(s.subtitle)}</div>
      <div class="timeline-bar">${data.stories.map((x, j) => `<i class="${j <= i ? 'on' : ''}"></i>`).join('')}</div>
    </div>
    <div class="story-body" id="sbody">
      <div class="row" style="justify-content:flex-end" id="stx"></div>
      ${s.scenes.map(sc => `<div class="story-scene"><h3 data-tx lang="${contentLang()}">${esc(sc.title)}</h3>${sc.text.split('\n').map(p => `<p data-tx lang="${contentLang()}">${esc(p)}</p>`).join('')}</div>`).join('')}
      <p data-tx lang="${contentLang()}" id="takeTx" hidden>${esc(s.takeaway)}</p>
    </div>
    ${kv ? `<div class="section keyverse"><div class="eyebrow">${t('s.key', 'Key verse')}</div><div class="kv-text">“${verseHtml(kv.verses.map(v => v.text).join(' '))}”</div><a class="kbd-ref" href="${bible.readerUrl(s.keyverse, kv.tr)}">${esc(bible.refLabel(s.keyverse))} ›</a></div>` : ''}
    <div class="section card parchment"><div class="eyebrow">${t('s.why', 'Why it matters')}</div><p style="margin:8px 0 0;line-height:1.6">${esc(s.takeaway)}</p></div>
    <div class="section"><div class="section-head"><h2>${t('s.read', 'Read it in the Bible')}</h2></div>
      <div class="row wrap">${s.refs.map(r => `<a class="chip" href="${bible.readerUrl(r)}">${esc(bible.refLabel(r))}</a>`).join('')}</div></div>
    <div class="section card parchment" id="quiz"></div>
    <div class="reader-nav">
      ${prev ? `<a class="btn" href="#/story/${prev.id}">‹ ${esc(prev.title)}</a>` : '<span class="spacer"></span>'}
      ${next ? `<a class="btn" href="#/story/${next.id}">${esc(next.title)} ›</a>` : '<span class="spacer"></span>'}
    </div>`;

  el.querySelector('#stx').innerHTML = translateButton(el.querySelector('#sbody'));
  // Quick check quiz to "collect" the story
  const qbox = el.querySelector('#quiz');
  let qi = 0, right = 0;
  function showQ() {
    if (qi >= s.quiz.length) {
      const first = !state.stories[s.id];
      state.stories[s.id] = Date.now();
      sfx.play('complete');
      if (first) { state.trivia.xp += 15 + right * 5; confetti(70); toast(`${t('s.collected', 'Story collected!')} +${15 + right * 5} XP`, 'award'); }
      save();
      qbox.innerHTML = `<div class="center"><div style="font-size:46px">${s.art}</div><h2 class="h">${t('s.complete', 'Story complete')}</h2><p class="muted">${right}/${s.quiz.length} ✓${first ? ` · +${15 + right * 5} XP` : ''}</p>
        ${next ? `<a class="btn primary" href="#/story/${next.id}">${t('next')}: ${esc(next.title)} ›</a>` : `<a class="btn primary" href="#/stories">${t('tab.stories')}</a>`}</div>`;
      return;
    }
    const q = s.quiz[qi];
    qbox.innerHTML = `<div class="eyebrow">${already ? t('s.review', 'Review') : t('s.collect', 'Collect this story')} · ${qi + 1}/${s.quiz.length}</div>
      <div class="q-text" style="font-size:20px">${esc(q.q)}</div>
      <div class="answers">${q.a.map((a, j) => `<button class="answer" data-j="${j}">${esc(a)}</button>`).join('')}</div>`;
    qbox.querySelectorAll('.answer').forEach(b => b.onclick = () => {
      const j = +b.dataset.j;
      qbox.querySelectorAll('.answer').forEach(x => x.disabled = true);
      b.classList.add(j === q.c ? 'correct' : 'wrong');
      if (j !== q.c) { qbox.querySelector(`[data-j="${q.c}"]`).classList.add('correct'); sfx.play('wrong'); } else { right++; sfx.play('correct'); }
      setTimeout(() => { qi++; showQ(); }, 1100);
    });
  }
  showQ();

  act.querySelector('#listen').onclick = () => {
    if (tts.isPlaying()) return tts.stop();
    const items = [{ id: 't', text: s.title + '. ' + s.subtitle + '.' }];
    el.querySelectorAll('#sbody [data-tx]:not([hidden])').forEach((n, k) => items.push({ id: 'p' + k, text: n.textContent, lang: n.getAttribute('lang') }));
    if (kv) items.push({ id: 'kv', lang: bible.tr(kv.tr).lang, text: t('s.key', 'Key verse') + '. ' + kv.verses.map(v => v.text).join(' ') + ' ' + bible.refLabel(s.keyverse) });
    items.push({ id: 'w', text: t('s.why', 'Why it matters') + '. ' + s.takeaway });
    tts.play(items, { lang: contentLang(), label: s.title });
  };
  return () => tts.stop(true);
}

import { esc, verseHtml, plain, getJSON, dayOfYear, todayKey, share, toast } from '../ui.js';
import { state, save, streak, level, vkey } from '../store.js';
import * as bible from '../bible.js';
import * as tts from '../tts.js';
import { CONFIG } from '../config.js';

function greeting() {
  const h = new Date().getHours();
  const part = h < 5 ? 'Peace tonight' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  return part + (state.name ? `, ${esc(state.name)}` : '');
}

export async function render(ctx) {
  const { el, setTitle, mode, query } = ctx;
  const daily = await getJSON('data/daily.json');
  const list = daily.verses;
  if (mode === 'archive') return archive(ctx, list);

  setTitle(CONFIG.APP_NAME);
  const offset = +(query.d || 0);
  const date = new Date(); date.setDate(date.getDate() - offset);
  const idx = (dayOfYear(date) - 1 + list.length) % list.length;
  const item = list[idx];
  const r = bible.parseRef(item.ref);
  const { tr, verses } = await bible.passage(item.ref);
  const text = verses.map(v => v.text).join(' ');
  const label = bible.refLabel(item.ref);
  const dk = todayKey(date);
  if (!offset && !state.daily[dk]) { state.daily[dk] = true; save(); }
  const hk = vkey(r.book, r.ch, r.v1);
  const saved = !!state.highlights[hk];

  const stories = await getJSON('data/stories.json').catch(() => ({ stories: [] }));
  const nextStory = stories.stories.find(s => !state.stories[s.id]) || stories.stories[0];
  const lv = level();
  const last = state.last;
  const dateStr = date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const dailyDone = state.trivia.daily[todayKey()];

  el.innerHTML = `
    <div class="greet">
      <div class="eyebrow">${esc(dateStr)}</div>
      <h2>${offset ? 'From the archive' : greeting()}</h2>
    </div>

    <section class="verse-hero">
      <div class="eyebrow">Verse of the day · ${esc(item.title || '')}</div>
      <div class="vh-text">“${verseHtml(text)}”</div>
      <div class="vh-ref">${esc(label)} <span class="muted small">· ${esc(bible.tr(tr).short)}</span></div>
      <div class="vh-actions">
        <button class="btn sm primary" id="listen">🔊 Listen</button>
        <button class="btn sm" id="save">${saved ? '★ Saved' : '☆ Save'}</button>
        <button class="btn sm" id="share">↗ Share</button>
        <a class="btn sm ghost" href="${bible.readerUrl(item.ref, tr)}">Read chapter ›</a>
      </div>
    </section>

    <section class="card explain">
      <h3>📜 The context</h3>
      <p>${esc(item.context)}</p>
      <h3>💡 In plain English</h3>
      <p>${esc(item.meaning)}</p>
      ${item.reflect ? `<div class="reflect">${esc(item.reflect)}</div>` : ''}
    </section>

    <div class="row" style="justify-content:space-between;margin:10px 4px 0">
      <a class="link" href="#/?d=${offset + 1}">‹ Previous day</a>
      ${offset ? `<a class="link" href="#/?d=${offset - 1}">Next day ›</a>` : `<a class="link" href="#/daily">Archive</a>`}
    </div>

    <div class="section stat-row">
      <div class="stat fire"><b>${streak()}🔥</b><span>day streak</span></div>
      <div class="stat"><b>${Object.keys(state.read).length}</b><span>chapters read</span></div>
      <a class="stat" href="#/trivia"><b>${lv.level}</b><span>${esc(lv.title)}</span></a>
    </div>

    <div class="section grid-2">
      ${last ? `<a class="tile" href="${last.x ? `#/x/${last.x}/${last.ch}` : `#/read/${last.tr}/${last.book}/${last.ch}`}">
        <div class="t-emoji">📖</div><div class="t-title">Continue</div>
        <div class="t-sub">${esc(last.x ? (bible.extra(last.x)?.name || '') : bible.bookName(last.book))} ${last.ch}</div></a>`
      : `<a class="tile" href="#/read/${state.settings.tr}/JHN/1"><div class="t-emoji">📖</div><div class="t-title">Start reading</div><div class="t-sub">Try the Gospel of John</div></a>`}
      ${nextStory ? `<a class="tile tile-scene" href="#/story/${nextStory.id}" style="background-image:linear-gradient(180deg,rgba(10,12,20,.15),rgba(10,12,20,.75)),url('assets/scenes/${nextStory.id}-t.webp')"><div class="t-emoji">${nextStory.art}</div><div class="t-title">Story mode</div><div class="t-sub">${esc(nextStory.title)}</div></a>` : ''}
      <a class="tile" href="#/trivia/play?mode=daily"><div class="t-emoji">${dailyDone != null ? '✅' : '🎯'}</div><div class="t-title">Daily Challenge</div><div class="t-sub">${dailyDone != null ? `Done · ${dailyDone}/5` : '5 questions · 2× XP'}</div></a>
      <a class="tile" href="#/worship"><div class="t-emoji">🎧</div><div class="t-title">Worship</div><div class="t-sub">Music while you read</div></a>
    </div>
  `;

  el.querySelector('#listen').onclick = () => {
    const parts = [{ id: 'ref', text: label + '.' }, ...verses.map(v => ({ id: v.v, text: v.text })),
      { id: 'c', text: 'The context. ' + item.context }, { id: 'm', text: 'In plain English. ' + item.meaning }];
    tts.play(parts, { lang: bible.tr(tr).lang, label: 'Verse of the day' });
  };
  el.querySelector('#save').onclick = (e) => {
    for (let v = r.v1; v <= r.v2; v++) {
      const k = vkey(r.book, r.ch, v);
      if (state.highlights[k]) delete state.highlights[k]; else state.highlights[k] = { c: 'yellow', t: Date.now() };
    }
    save();
    const on = !!state.highlights[hk];
    e.target.textContent = on ? '★ Saved' : '☆ Save';
    toast(on ? 'Highlighted in your Bible' : 'Removed highlight');
  };
  el.querySelector('#share').onclick = () => share({ title: label, text: `“${plain(text)}” — ${label}\n\n${item.meaning}`, url: location.origin + location.pathname });
}

async function archive({ el, setTitle }, list) {
  setTitle('Daily archive');
  const rows = [];
  for (let d = 0; d < 60; d++) {
    const date = new Date(); date.setDate(date.getDate() - d);
    const item = list[(dayOfYear(date) - 1 + list.length) % list.length];
    rows.push(`<a class="list-item" href="#/?d=${d}">
      <div class="li-main"><div class="li-title">${esc(bible.refLabel(item.ref))}</div>
      <div class="li-sub">${esc(date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))} · ${esc(item.title || '')}</div></div>
      ${state.daily[todayKey(date)] ? '<span>✓</span>' : ''}<span class="chev">›</span></a>`);
  }
  el.innerHTML = `<p class="muted">The last 60 days of daily verses. A new one arrives every morning, and there are ${list.length} in the full cycle.</p><div class="list">${rows.join('')}</div>`;
}

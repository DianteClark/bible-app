import { esc, verseHtml, nest, plain, dayOfYear, todayKey, share, toast } from '../ui.js';
import { state, save, streak, level, vkey } from '../store.js';
import * as bible from '../bible.js';
import * as tts from '../tts.js';
import { CONFIG } from '../config.js';
import { t, lang as uiLang, content, contentLang } from '../i18n.js';
import { spotsStrip } from '../spots.js';
import { plansCard } from './plans.js';
import { prayerCard } from './pray.js';

function greeting() {
  const h = new Date().getHours();
  const part = t(h < 5 ? 'greet.night' : h < 12 ? 'greet.morning' : h < 17 ? 'greet.afternoon' : 'greet.evening');
  return part + (state.name ? `, ${esc(state.name)}` : '');
}

export async function render(ctx) {
  const { el, setTitle, mode, query } = ctx;
  const daily = await content('daily');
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

  const stories = await content('stories').catch(() => ({ stories: [] }));
  const { ordered } = await import('./stories.js'); const sList = ordered(stories.stories);
  const nextStory = sList.find(s => !state.stories[s.id]) || sList[0];
  const lv = level();
  const memDue = Object.values(state.memory || {}).filter(c => (c.due || 0) <= Date.now()).length;
  const last = state.last;
  // Browsers ship no Esperanto date names, so spell them out here.
  const dateStr = uiLang() === 'eo'
    ? `${['dimanĉo', 'lundo', 'mardo', 'merkredo', 'ĵaŭdo', 'vendredo', 'sabato'][date.getDay()]}, la ${date.getDate()}-a de ${['januaro', 'februaro', 'marto', 'aprilo', 'majo', 'junio', 'julio', 'aŭgusto', 'septembro', 'oktobro', 'novembro', 'decembro'][date.getMonth()]}`
    : date.toLocaleDateString(uiLang(), { weekday: 'long', month: 'long', day: 'numeric' });
  const dailyDone = state.trivia.daily[todayKey()];
  const conns = await content('connections').catch(() => null);
  const conn = conns ? conns.items[(dayOfYear() + 3) % conns.items.length] : null;

  el.innerHTML = `
    <div class="greet">
      <div class="eyebrow">${esc(dateStr)}</div>
      <h2>${offset ? t('h.fromarchive', 'From the archive') : greeting()}</h2>
    </div>

    <section class="verse-hero">
      <div class="eyebrow">${t('votd')} · <span data-tx lang="${contentLang()}">${esc(item.title || '')}</span></div>
      <div class="vh-text" translate="no">“${verseHtml(nest(text))}”</div>
      <div class="vh-ref">${esc(label)} <span class="muted small">· ${esc(bible.tr(tr).short)}</span></div>
      <div class="vh-actions">
        <button class="btn sm primary" id="listen">🔊 ${t('listen')}</button>
        <button class="btn sm" id="save">${saved ? '★ ' + t('saved') : '☆ ' + t('save')}</button>
        <button class="btn sm" id="share">↗ ${t('share')}</button>
        <button class="btn sm" id="img">🖼️ ${t('r.image', 'Image')}</button>
        <button class="btn sm" id="mem" aria-label="${t('r.memorize', 'Memorize')}">🧠</button>
        <a class="btn sm ghost" href="${bible.readerUrl(item.ref, tr)}">${t('readch')} ›</a>
      </div>
    </section>

    ${offset ? '' : `<button class="card lamp-daily" id="ldPlay"><span class="ld-icon">🎧</span><span class="ld-text"><b>${t('ld.title', 'Lamp Daily')}</b><small>${t('ld.sub', 'Today’s verse, what it means and a prayer, read to you · about 3 minutes')}</small></span><span class="ld-play">▶</span></button>`}

    <section class="card explain">
      <h3>📜 ${t('context')}</h3>
      <p data-tx lang="${contentLang()}" id="ctxText">${esc(item.context)}</p>
      <h3>💡 ${t('plain')}</h3>
      <p data-tx lang="${contentLang()}" id="meanText">${esc(item.meaning)}</p>
      ${item.reflect ? `<div class="reflect" data-tx lang="${contentLang()}">${esc(item.reflect)}</div>` : ''}
      ${offset ? '' : `<a class="btn ${state.quiet?.[todayKey()] ? '' : 'primary'} block qt-start" href="#/quiet">${state.quiet?.[todayKey()] ? '✓ ' : '🕯️ '}${t('qt.start', 'Quiet Time · 5 minutes')}</a>`}
    </section>

    <div class="row" style="justify-content:space-between;margin:10px 4px 0">
      <a class="link" href="#/?d=${offset + 1}">‹ ${t('prev')}</a>
      ${offset ? `<a class="link" href="#/?d=${offset - 1}">${t('h.nextday', "Next day")} ›</a>` : `<a class="link" href="#/daily">${t('archive')}</a>`}
    </div>
    ${offset ? '' : '<div class="section" id="prayMini"></div>'}

    <div class="section stat-row">
      <div class="stat fire"><b>${streak()}🔥</b><span>${t('streak')}</span></div>
      <div class="stat"><b>${Object.keys(state.read).length}</b><span>${t('chapters')}</span></div>
      <a class="stat" href="#/trivia"><b>${lv.level}</b><span>${esc(lv.title)}</span></a>
    </div>

    <div class="section"><div class="section-head"><h2>🌱 ${t('h.grow', 'Grow')}</h2><a href="#/plans">${t('pl.all', 'All plans')} ›</a></div>
      <div class="stack">${plansCard()}</div>
      <div class="grow-row">
        <a class="grow-item" href="#/prayer"><span>🙏</span><b>${t('pr.title', 'Prayer Journal')}</b><small>${(state.prayers || []).filter(p => !p.ans).length} ${t('pr.praying', 'Praying')}</small></a>
        <a class="grow-item" href="#/memory"><span>🧠</span><b>${t('mv.title', 'Memory Verses')}</b><small>${memDue ? `⏰ ${memDue} ${t('mv.due', 'Due today')}` : Object.keys(state.memory || {}).length + ' ' + t('mv.verses', 'Verses')}</small></a>
        <a class="grow-item" href="#/promise"><span>🫙</span><b>${t('pj.title', 'Promise Jar')}</b><small>${t('pj.short', 'Draw a promise')}</small></a>
        <a class="grow-item" href="#/journal"><span>✍️</span><b>${t('jr.title', 'Journal')}</b><small>${(state.journal || []).length}</small></a>
        <a class="grow-item" href="#/maps"><span>🗺️</span><b>${t('mp.title', 'Bible Maps')}</b><small>${t('mp.sub', 'Where it happened')}</small></a>
      </div></div>
    ${state.spots?.length ? `<div class="section"><div class="section-head"><h2>📍 ${t('h.spots', 'Your reading spots')}</h2></div>${spotsStrip()}</div>` : ''}
    <div class="section grid-2">
      ${last ? `<a class="tile" href="${last.x ? `#/x/${last.x}/${last.ch}${last.v ? '?v=' + last.v : ''}` : `#/read/${last.tr}/${last.book}/${last.ch}${last.v ? '?v=' + last.v : ''}`}">
        <div class="t-emoji">📖</div><div class="t-title">${t('continue')}</div>
        <div class="t-sub">${esc(last.x ? (bible.extra(last.x)?.name || '') : bible.bookName(last.book))} ${last.ch}${last.v ? ':' + last.v : ''}</div></a>`
      : `<a class="tile" href="#/read/${state.settings.tr}/JHN/1"><div class="t-emoji">📖</div><div class="t-title">${t('start')}</div><div class="t-sub">${t('h.tryjohn', 'Try the Gospel of John')}</div></a>`}
      ${nextStory ? `<a class="tile tile-scene" href="#/story/${nextStory.id}" style="background-image:linear-gradient(180deg,rgba(10,12,20,.15),rgba(10,12,20,.75)),url('assets/scenes/${nextStory.id}-t.webp')"><div class="t-emoji">${nextStory.art}</div><div class="t-title">${t('storymode')}</div><div class="t-sub">${esc(nextStory.title)}</div></a>` : ''}
      <a class="tile" href="#/trivia/play?mode=daily"><div class="t-emoji">${dailyDone != null ? '✅' : '🎯'}</div><div class="t-title">${t('daily')}</div><div class="t-sub">${dailyDone != null ? `✓ ${dailyDone}/5` : t('h.dailysub', '5 questions · 2× XP')}</div></a>
      <a class="tile" href="#/worship"><div class="t-emoji">🎧</div><div class="t-title">${t('tab.worship')}</div><div class="t-sub">${t('h.radiomusic', 'Radio & music')}</div></a>
    </div>
    <a class="kids-banner pop section" href="#/kids"><span class="kb-emoji">🧸</span><span><b>${t('kids')}</b><br><span class="small">${t('h.kidssub', 'Stories, quizzes & memory verses for little ones')}</span></span><span class="chev">›</span></a>
    ${conn ? `<a class="section card conn-today pop" href="#/explore/connections">
      <div class="eyebrow">🧵 ${t('conn')}</div>
      <div class="conn-refs" style="margin-top:6px"><span class="conn-ot">${esc(bible.refLabel(conn.ot))}</span><span class="conn-arrow">→</span><span class="conn-nt">${esc(bible.refLabel(conn.nt))}</span></div>
      <div class="conn-title">${esc(conn.title)}</div><p class="small muted" style="margin:4px 0 0">${esc(conn.summary)}</p></a>` : ''}
    <div class="section explore-strip">
      ${[['timeline', '🕰️', t('x.timeline', 'Timeline')], ['calendar', '🌙', t('x.feasts', 'Feasts')], ['enoch', '📕', 'Enoch'], ['names', '✨', t('x.names', 'Names of God')], ['people', '👥', t('x.people', "Who's Who")], ['jesus', '✝️', t('x.parables', 'Parables')]].map(([id, ic, lbl]) => `<a class="strip-item" href="#/explore/${id}"><span>${ic}</span>${lbl}</a>`).join('')}
    </div>
  `;

  if (state.groups?.buddy) import('../groups.js').then(G => G.push('buddy', streak())).catch(() => { });
  const pm = el.querySelector('#prayMini'); if (pm) prayerCard().then(h => { pm.innerHTML = h; }).catch(() => pm.remove());
  el.querySelector('#listen').onclick = () => {
    const parts = [{ id: 'ref', text: label + '.' }, ...verses.map(v => ({ id: v.v, text: v.text })),
      { id: 'c', text: t('context') + '. ' + el.querySelector('#ctxText').textContent, lang: el.querySelector('#ctxText').getAttribute('lang') },
      { id: 'm', text: t('plain') + '. ' + el.querySelector('#meanText').textContent, lang: el.querySelector('#meanText').getAttribute('lang') }];
    tts.play(parts, { lang: bible.tr(tr).lang, label: t('votd') });
  };
  // Lamp Daily: a short spoken devotional built from today's entry (great for the commute)
  el.querySelector('#ldPlay')?.addEventListener('click', () => {
    if (tts.isPlaying()) { tts.stop(); return; }
    const cl = contentLang(), name = state.name ? ', ' + state.name : '';
    const day = new Date().toLocaleDateString(uiLang(), { weekday: 'long', month: 'long', day: 'numeric' });
    tts.play([
      { id: 'hi', text: t('ld.hello', 'Welcome to Lamp Daily{name}. It’s {date}.').replace('{name}', name).replace('{date}', day), lang: uiLang() },
      { id: 'title', text: (item.title || '') + '.', lang: cl },
      { id: 'ref', text: t('ld.verse', 'Today’s verse is {ref}.').replace('{ref}', label), lang: uiLang() },
      ...verses.map(v => ({ id: v.v, text: v.text })),
      { id: 'c', text: item.context, lang: cl },
      { id: 'm', text: item.meaning, lang: cl },
      ...(item.reflect ? [{ id: 'r', text: t('ld.think', 'Take a moment to think about this.') + ' ' + item.reflect, lang: cl }] : []),
      { id: 'p', text: t('ld.pray', 'Let’s pray. Lord, thank You for Your Word today. Help me remember it and live it, and walk with me through this day. In Jesus’ name, amen.'), lang: uiLang() },
      { id: 'bye', text: t('ld.bye', 'Have a blessed day. See you tomorrow.'), lang: uiLang() },
    ], { lang: bible.tr(tr).lang, label: '🎧 ' + t('ld.title', 'Lamp Daily'), onEnd: () => { state.ldDays = { ...(state.ldDays || {}), [todayKey()]: 1 }; save(); } });
  });
  el.querySelector('#save').onclick = (e) => {
    for (let v = r.v1; v <= r.v2; v++) {
      const k = vkey(r.book, r.ch, v);
      if (state.highlights[k]) delete state.highlights[k]; else state.highlights[k] = { c: 'yellow', t: Date.now() };
    }
    save();
    const on = !!state.highlights[hk];
    e.target.textContent = on ? '★ ' + t('saved') : '☆ ' + t('save');
    toast(on ? t('h.highlighted', 'Highlighted in your Bible') : t('h.unhighlighted', 'Removed highlight'));
  };
  el.querySelector('#img').onclick = () => import('../verseimg.js').then(m => m.open(plain(text), label + ' ' + bible.tr(tr).short));
  el.querySelector('#mem').onclick = () => import('./memory.js').then(m => m.add({ key: item.ref, ref: label, text: plain(text), tr, url: bible.readerUrl(item.ref, tr) }));
  el.querySelector('#share').onclick = () => share({ title: label, text: `“${nest(plain(text))}” — ${label}\n\n${item.meaning}`, url: location.origin + location.pathname });
}

async function archive({ el, setTitle }, list) {
  setTitle(t('archive'));
  const rows = [];
  for (let d = 0; d < 60; d++) {
    const date = new Date(); date.setDate(date.getDate() - d);
    const item = list[(dayOfYear(date) - 1 + list.length) % list.length];
    rows.push(`<a class="list-item" href="#/?d=${d}">
      <div class="li-main"><div class="li-title">${esc(bible.refLabel(item.ref))}</div>
      <div class="li-sub">${esc(date.toLocaleDateString(uiLang(), { month: 'short', day: 'numeric' }))} · ${esc(item.title || '')}</div></div>
      ${state.daily[todayKey(date)] ? '<span>✓</span>' : ''}<span class="chev">›</span></a>`);
  }
  el.innerHTML = `<p class="muted">${t('h.archiveintro', "The last 60 days of daily verses. A new one arrives every morning, and there are {n} in the full cycle.").replace('{n}', list.length)}</p><div class="list">${rows.join('')}</div>`;
}

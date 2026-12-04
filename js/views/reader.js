import { esc, verseHtml, nest, plain, sheet, closeSheet, toast, copy, share } from '../ui.js';
import { state, save, vkey, markActive } from '../store.js';
import * as bible from '../bible.js';
import * as tts from '../tts.js';
import { pickTranslation } from './library.js';
import { explore } from '../achievements.js';
import { applySettings } from '../app.js';
import { t } from '../i18n.js';
import { spots, spotSheet } from '../spots.js';
import * as Sleep from '../sleep.js';

const COLORS = ['yellow', 'green', 'blue', 'pink', 'purple'];
const COMPARE = ['BSB', 'KJV', 'NHEB', 'BBE', 'ASV', 'YLT', 'DRC', 'JPS', 'GNV'];

export async function render(ctx) {
  const { el, setTitle, setActions, params, query, mode } = ctx;
  const isX = mode === 'extra';
  let trId, bookId, ch, name, verses, total, lang = 'en', rtl = false;
  if (isX) {
    const x = bible.extra(params[0]);
    if (!x) { location.replace('#/lost'); return; }
    bookId = x.id; ch = +params[1]; name = x.name; total = x.chapters;
    if (ch < 1 || ch > total) { location.replace(`#/x/${bookId}/${Math.min(Math.max(ch, 1), total)}`); return; }
    verses = await bible.extraChapter(bookId, ch);
    explore().lost++;
  } else {
    [trId, bookId] = params; ch = +params[2];
    const b = bible.book(bookId);
    if (!b) { location.replace('#/read'); return; }
    if (bible.tr(trId).id !== trId) { location.replace(`#/read/${bible.trFor(bookId)}/${bookId}/${ch}`); return; }
    if (!bible.tr(trId).books[bookId]) { location.replace(bible.readerUrl({ book: bookId, ch }, bible.trFor(bookId))); return; }
    const t = bible.tr(trId);
    name = b.name; total = t.books[bookId]; lang = t.lang; rtl = t.rtl;
    if (!(ch >= 1 && ch <= total)) { location.replace(`#/read/${trId}/${bookId}/${Math.min(Math.max(ch || 1, 1), total)}`); return; }
    verses = await bible.chapter(trId, bookId, ch);
    if (['deutero', 'orthodox'].includes(b.section)) explore().deutero++;
    if (t.group === 'original') explore().original++;
    explore().trs[trId] = 1;
  }
  state.last = isX ? { x: bookId, ch } : { tr: trId, book: bookId, ch };
  markActive(); save();

  const chKey = isX ? `x:${bookId}.${ch}` : `${bookId}.${ch}`;
  const keyOf = v => vkey(bookId, ch, v, isX);

  setTitle(`${name} ${ch}`, () => chapterSheet());
  const actions = setActions(`
    ${isX ? '' : `<button class="btn sm" id="trBtn" style="height:32px">${esc(bible.tr(trId).short)}</button>`}
    <button class="icon-btn" id="playBtn" aria-label="${t('listen')}">🔊</button>
    <button class="icon-btn" id="aaBtn" aria-label="${t('r.settings', "Reading settings")}">Aa</button>
    <button class="icon-btn" id="spotBtn" aria-label="${t('sp.title', "Reading spots")}">📍</button>
    <button class="icon-btn ${state.bookmarks[chKey] ? 'on' : ''}" id="bmBtn" aria-label="${t('r.bookmark', "Bookmark")}">${state.bookmarks[chKey] ? '★' : '☆'}</button>`);

  const nums = verses.map((t, i) => t ? i + 1 : null).filter(Boolean);
  const body = verses.map((text, i) => {
    if (!text) return '';
    const v = i + 1, k = keyOf(v), hl = state.highlights[k], note = state.notes[k];
    return `<span class="verse ${hl ? 'hl-' + hl.c : ''}" data-v="${v}"><sup>${v}</sup>${verseHtml(text)}${note ? `<span class="note-dot" title="${t('r.note', 'Note')}">📝</span>` : ''}</span> `;
  }).join('');
  const prev = isX ? (ch > 1 ? { ch: ch - 1 } : null) : bible.prevChapter(bookId, ch, trId);
  const next = isX ? (ch < total ? { ch: ch + 1 } : null) : bible.nextChapter(bookId, ch, trId);
  const url = c => isX ? `#/x/${bookId}/${c.ch}` : `#/read/${trId}/${c.book}/${c.ch}`;
  const isRead = !!state.read[chKey];

  el.innerHTML = `
    <article translate="no" class="reader ${state.settings.layout === 'line' ? 'line-mode' : 'para-mode'}" ${rtl ? 'dir="rtl" lang="he"' : 'dir="ltr"'}>
      <div class="ch-sub">${esc(isX ? t('lost') : bible.secName(bible.book(bookId).section))}</div>
      <h2 class="ch-title">${esc(name)}</h2>
      <span class="ch-num-big">${ch}</span>
      ${(() => { const txt = verses.filter(x => typeof x === 'string').join(' '), cjk = /^(zh|ja|ko)/.test(isX ? '' : bible.tr(trId).lang || ''); const m = Math.max(1, Math.round(cjk ? txt.length / 400 : txt.split(/\s+/).length / 220)); return txt ? `<div class="ch-time" dir="${document.dir || 'ltr'}">⏱ ${t('r.mins', '{n} min read').replace('{n}', m)}${state.read[chKey] ? ' · ✓ ' + t('r.readit', 'Read') : ''}</div>` : ''; })()}
      ${!isX && ch === 1 ? `<div dir="${document.dir || 'ltr'}" class="reader-intro">${await bible.introHtml(bookId)}</div>` : ''}
      <div id="verses">${body || `<p class="muted center">${t('r.empty', "This chapter is empty in this translation.")}</p>`}</div>
    </article>
    ${isX ? '' : '<div id="studyBox"></div>'}
    <div class="mark-read center"><button class="btn ${isRead ? '' : 'primary'}" id="markRead">${isRead ? '✓ ' + t('isread') : t('markread')}</button> <button class="btn" id="journalBtn">✍️ ${t('jr.write', 'Journal')}</button></div>
    <div class="reader-nav">
      ${prev ? `<a class="btn" href="${url(prev)}">‹ ${isX ? t('r.chapter', "Chapter {n}").replace('{n}', prev.ch) : esc(bible.bookName(prev.book)) + ' ' + prev.ch}</a>` : '<span class="spacer"></span>'}
      ${next ? `<a class="btn" href="${url(next)}">${isX ? t('r.chapter', 'Chapter {n}').replace('{n}', next.ch) : esc(bible.bookName(next.book)) + ' ' + next.ch} ›</a>` : '<span class="spacer"></span>'}
    </div>
    ${isX ? '' : `<p class="center small muted" style="margin-top:22px">${esc(bible.tr(trId).name)}</p>`}`;

  // Interlinear: the original Hebrew / Greek words (with transliteration and gloss) under each verse.
  const interlinear = async () => {
    el.querySelectorAll('.il').forEach(n => n.remove());
    const art = el.querySelector('article.reader'); art?.classList.toggle('il-mode', !!state.settings.interlinear);
    if (!state.settings.interlinear || isX) return;
    const ws = await fetch(`data/words/${bookId}/${ch}.json`).then(r => r.ok ? r.json() : null).catch(() => null);
    if (!ws) return;
    const heb = bible.books().findIndex(b => b.id === bookId) < 39; // the first 39 books are the Old Testament (Hebrew)
    for (const [v, words] of Object.entries(ws)) {
      const n = vEl(+v); if (!n || !words?.length) continue;
      n.insertAdjacentHTML('afterend', `<div class="il" dir="${heb ? 'rtl' : 'ltr'}">${words.map(([o, tr, g, st]) => `<a class="il-w" href="#/word/${esc(st || '')}"><span class="il-o" lang="${heb ? 'he' : 'el'}">${esc(o)}</span><span class="il-t" dir="ltr">${esc(tr)}</span><span class="il-g" dir="ltr">${esc(g)}</span></a>`).join('')}</div>`);
    }
  };
  interlinear();
  if (!isX) import('../study.js').then(async S => { const box = el.querySelector('#studyBox'); if (!box) return; box.innerHTML = await S.chapterHtml(bookId, ch); S.wire(box); });

  const vEls = () => [...el.querySelectorAll('.verse')];
  const vEl = v => el.querySelector(`.verse[data-v="${v}"]`);

  // A passage (from a reading plan, a hymn, a topic…): shade every verse in it, not just the first.
  const pFrom = +query.v || 0, pTo = pFrom && +query.to > pFrom ? +query.to : 0;
  if (pTo) {
    nums.filter(v => v >= pFrom && v <= pTo).forEach(v => vEl(v)?.classList.add('passage'));
    vEl(pFrom)?.classList.add('p-start'); vEl(pTo)?.classList.add('p-end');
    const bar = document.createElement('div');
    bar.className = 'passage-bar';
    bar.innerHTML = `<span>📖 ${query.plan ? t('r.passage', 'Today’s reading') : t('r.passage2', 'Passage')}: <b>${esc(name)} ${ch}:${pFrom}–${pTo}</b></span><button class="chip sm-chip" id="pAll">${t('r.wholech', 'Whole chapter')}</button>`;
    el.querySelector('#verses').before(bar);
    bar.querySelector('#pAll').onclick = () => { el.querySelectorAll('.verse.passage').forEach(n => n.classList.remove('passage', 'p-start', 'p-end')); bar.remove(); };
  }
  if (query.v) {
    const target = vEl(+query.v);
    if (target) setTimeout(() => { target.scrollIntoView({ block: pTo ? 'start' : 'center' }); if (pTo) scrollBy(0, -110); target.classList.add('flash'); }, 60);
  }

  // ---------- mark read ----------
  const markRead = (on = true) => {
    if (on) state.read[chKey] = Date.now(); else delete state.read[chKey];
    if (on && query.plan && pFrom) (state.readP ||= {})[`${chKey}.${pFrom}-${pTo || pFrom}`] = Date.now();
    if (on && !isX) import('./plans.js').then(m => { m.onChapterRead(); save(); });
    save();
    const b = el.querySelector('#markRead');
    b.className = 'btn ' + (on ? '' : 'primary');
    b.textContent = on ? '✓ ' + t('isread') : t('markread');
  };
  el.querySelector('#journalBtn').onclick = () => import('./journal.js').then(J => J.openEntry({ ref: chKey, label: `${name} ${ch}`, url: location.hash.split('?')[0] }));
  el.querySelector('#markRead').onclick = () => { const on = !state.read[chKey]; markRead(on); if (on) toast(t('r.done', 'Nice! Chapter complete')); };

  // ---------- selection ----------
  let sel = new Set();
  const clearSel = () => { sel.forEach(v => vEl(v)?.classList.remove('sel')); sel = new Set(); };
  // "You are here": the verse you're on gets the same glow as the read-aloud voice, so you
  // can keep your place while reading. Tap a verse to move it; tap it again for the actions.
  let place = state.place?.k === chKey ? state.place.v : 0;
  const setPlace = v => {
    vEls().forEach(n => n.classList.remove('here'));
    place = v; const n = vEl(v); if (n) n.classList.add('here');
    state.place = { k: chKey, v }; save();
  };
  if (place && vEl(place)) vEl(place).classList.add('here');
  el.querySelector('#verses').addEventListener('click', e => {
    const s = e.target.closest('.verse'); if (!s) return;
    const v = +s.dataset.v;
    if (!sel.size && state.settings.tapTrack !== false && v !== place && !e.target.closest('a')) {
      setPlace(v);
      if (!state.tips?.track) { (state.tips ||= {}).track = 1; save(); toast(t('r.taptip', 'Tap the verse again to highlight, add a note or share.')); }
      return;
    }
    if (!sel.size) setPlace(v);
    if (sel.has(v)) { sel.delete(v); s.classList.remove('sel'); }
    else { sel.add(v); s.classList.add('sel'); }
    if (sel.size) verseSheet(); else closeSheet();
  });

  const selText = () => [...sel].sort((a, b) => a - b).map(v => plain(verses[v - 1])).join(' ');
  const selRef = () => {
    const vs = [...sel].sort((a, b) => a - b);
    const range = vs.length > 1 && vs[vs.length - 1] - vs[0] === vs.length - 1 ? `${vs[0]}–${vs[vs.length - 1]}` : vs.join(',');
    return `${name} ${ch}:${range}`;
  };

  function verseSheet() {
    const first = [...sel][0];
    const cur = state.highlights[keyOf(first)]?.c;
    const s = sheet(`
      <h3>${esc(selRef())}</h3>
      <div class="swatches">${COLORS.map(c => `<button class="swatch sw-${c} ${cur === c ? 'sel' : ''}" data-c="${c}" aria-label="${t('th.' + c, c)}"></button>`).join('')}
        <button class="swatch sw-none" data-c="" aria-label="${t('r.unhl', "Remove highlight")}">✕</button></div>
      <div class="action-grid">
        <button data-a="note"><span>📝</span>${t('r.note', 'Note')}</button>
        <button data-a="copy"><span>📋</span>${t('r.copy', 'Copy')}</button>
        <button data-a="share"><span>↗</span>${t('share')}</button>
        <button data-a="listen"><span>🔊</span>${t('listen')}</button>
        ${isX ? '' : `<button data-a="compare"><span>⚖️</span>${t('r.compare', 'Compare')}</button><button data-a="xref"><span>🔗</span>${t('r.xref', 'Related')}</button>`}
        <button data-a="image"><span>🖼️</span>${t('r.image', 'Image')}</button>
        <button data-a="memorize"><span>🧠</span>${t('r.memorize', 'Memorize')}</button>
        ${isX ? '' : `<button data-a="words"><span>🔍</span>${t('r.words', 'Word study')}</button><button data-a="study"><span>📚</span>${t('sb.commentary', 'Commentary')}</button>`}
      </div>`, { onClose: clearSel });
    s.el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
      const c = b.dataset.c;
      for (const v of sel) {
        const k = keyOf(v);
        if (c) state.highlights[k] = { c, t: Date.now() }; else delete state.highlights[k];
        const node = vEl(v); COLORS.forEach(x => node.classList.remove('hl-' + x)); if (c) node.classList.add('hl-' + c);
      }
      save(); s.close();
    });
    s.el.querySelector('[data-a="copy"]').onclick = () => { copy(`“${nest(selText())}” — ${selRef()}${isX ? '' : ' (' + bible.tr(trId).short + ')'}`); s.close(); };
    s.el.querySelector('[data-a="share"]').onclick = () => { share({ title: selRef(), text: `“${nest(selText())}” — ${selRef()}` }); s.close(); };
    s.el.querySelector('[data-a="listen"]').onclick = () => { const v = Math.min(...sel); s.close(); listen(v); };
    s.el.querySelector('[data-a="note"]').onclick = () => noteSheet();
    const cmp = s.el.querySelector('[data-a="compare"]'); if (cmp) cmp.onclick = () => compareSheet();
    const xr = s.el.querySelector('[data-a="xref"]'); if (xr) xr.onclick = () => xrefSheet();
    const sb = s.el.querySelector('[data-a="study"]'); if (sb) sb.onclick = () => { const v = Math.min(...sel), lbl = selRef(); clearSel(); import('../study.js').then(S => S.verseSheet(bookId, ch, v, lbl)); };
    s.el.querySelector('[data-a="image"]').onclick = () => { const txt = selText(), ref = selRef(); s.close(); import('../verseimg.js').then(m => m.open(txt, ref + (isX ? '' : ' ' + bible.tr(trId).short))); };
    s.el.querySelector('[data-a="memorize"]').onclick = () => { const vs = [...sel].sort((a, b) => a - b); const txt = selText(), ref = selRef(); s.close(); import('./memory.js').then(m => m.add({ key: keyOf(vs[0]) + (vs.length > 1 ? '-' + vs[vs.length - 1] : ''), ref, text: txt, tr: isX ? '' : trId, url: location.hash })); };
    const wd = s.el.querySelector('[data-a="words"]'); if (wd) wd.onclick = () => { const v = Math.min(...sel); s.close(); import('../wordstudy.js').then(m => m.open(bookId, ch, v)); };
  }

  function noteSheet() {
    const v = Math.min(...sel), k = keyOf(v);
    const vs = [...sel];
    const s = sheet(`<h3>${t('r.note', 'Note')} · ${esc(selRef())}</h3>
      <p class="small muted" style="margin-top:-6px">“${esc(selText().slice(0, 220))}${selText().length > 220 ? '…' : ''}”</p>
      <textarea class="input" id="noteText" placeholder="${t('r.noteph', 'What is God showing you here?')}">${esc(state.notes[k]?.text || '')}</textarea>
      <div class="row" style="margin-top:12px"><button class="btn" id="delNote">${t('r.delete', 'Delete')}</button><span class="spacer"></span><button class="btn primary" id="saveNote">${t('r.savenote', 'Save note')}</button></div>`, { onClose: clearSel });
    const ta = s.el.querySelector('#noteText'); setTimeout(() => ta.focus(), 300);
    // Update the note marker in place (re-rendering the whole chapter would lose your scroll and stack up listeners).
    const paintNote = () => {
      const n = vEl(v); if (!n) return;
      n.querySelector('.note-dot')?.remove();
      if (state.notes[k]) n.insertAdjacentHTML('beforeend', `<span class="note-dot" title="${t('r.note', 'Note')}">📝</span>`);
    };
    s.el.querySelector('#saveNote').onclick = () => {
      const text = ta.value.trim();
      if (text) state.notes[k] = { text, t: Date.now(), ref: selRef(), verses: vs };
      else delete state.notes[k];
      save(); s.close(); paintNote();
      if (text) toast(t('r.notesaved', 'Note saved'));
    };
    s.el.querySelector('#delNote').onclick = () => { delete state.notes[k]; save(); s.close(); paintNote(); };
  }

  async function compareSheet() {
    const vs = [...sel].sort((a, b) => a - b);
    const s = sheet(`<h3>${t('r.compare', 'Compare')} · ${esc(selRef())}</h3><div id="cmp"><div class="spinner"></div></div>`, { onClose: clearSel });
    const list = [...new Set([trId, ...COMPARE])].filter(id => bible.tr(id)?.books[bookId]);
    const parts = await Promise.all(list.map(async id => {
      try { const c = await bible.chapter(id, bookId, ch); return `<div class="compare-block"><div class="cb-tr">${esc(bible.tr(id).name)}</div><div class="cb-text">${vs.map(v => c[v - 1] ? verseHtml(c[v - 1]) : '').join(' ') || '<span class="muted">—</span>'}</div></div>`; }
      catch { return ''; }
    }));
    const box = s.el.querySelector('#cmp'); if (box) box.innerHTML = parts.join('') + `<p class="small muted">${t('r.cmpnote', "Verse numbers can differ slightly between Catholic, Jewish and Protestant editions (especially in Psalms).")}</p>`;
  }

  async function xrefSheet() {
    const vs = [...sel].sort((a, b) => a - b);
    const s = sheet(`<h3>🔗 ${t('r.xref', 'Related')} · ${esc(selRef())}</h3><div id="xr"><div class="spinner"></div></div>`, { onClose: clearSel });
    const refs = [...new Set((await bible.xrefs(bookId, ch, vs)).slice(0, 12))];
    const items = await Promise.all(refs.map(async r => {
      try { const { tr, verses: vv } = await bible.passage(r, trId); const txt = vv.map(v => v.text).join(' ');
        return `<a class="xref" href="${bible.readerUrl(r, tr)}"><b>${esc(bible.refLabel(r))}</b><span>${verseHtml(txt.length > 260 ? txt.slice(0, 260) + '…' : txt)}</span></a>`; }
      catch { return ''; }
    }));
    const box = s.el.querySelector('#xr'); if (!box) return;
    box.innerHTML = refs.length ? items.join('') + `<p class="tiny muted" style="margin-top:10px">${t('r.xrefsrc', 'Cross-references from OpenBible.info (CC BY), ranked by readers’ votes.')}</p>`
      : `<p class="muted">${t('r.noxref', 'No cross-references for this verse yet.')}</p>`;
    box.querySelectorAll('a').forEach(a => a.addEventListener('click', () => s.close()));
  }

  // ---------- read aloud ----------
  let userScrollT = 0, autoScrolling = 0;
  const markUser = () => { if (Date.now() - autoScrolling > 900) userScrollT = Date.now(); };
  addEventListener('touchmove', markUser, { passive: true }); addEventListener('wheel', markUser, { passive: true });
  function listen(fromV) {
    const picked = fromV != null && pTo && (fromV < pFrom || fromV > pTo); // you chose a verse outside the passage
    if (fromV == null && pTo && el.querySelector('.verse.passage') && !(place >= pFrom && place <= pTo)) fromV = pFrom;
    if (fromV == null && place && place !== nums[0] && nums.includes(place)) fromV = place;
    if (fromV == null) {
      const at = state.ttsAt;
      fromV = at && at.k === chKey && nums.includes(at.v) && at.v !== nums[0] ? at.v : nums[0];
      if (fromV !== nums[0]) toast('▶ ' + t('au.resumev', 'Picking up at verse {n}').replace('{n}', fromV));
    }
    // In a passage, read just the passage (starting from its first verse unless you picked another inside it).
    const inP = () => !picked && pTo && el.querySelector('.verse.passage');
    if (inP() && (fromV < pFrom || fromV > pTo)) fromV = pFrom;
    const items = nums.filter(v => v >= fromV && (!inP() || v <= pTo)).map(v => ({ id: v, text: verses[v - 1] }));
    if (fromV === nums[0]) items.unshift({ id: 0, text: `${name} ${ch}.` });
    tts.play(items, {
      lang, label: `${name} ${ch}`,
      onItem: id => {
        vEls().forEach(n => n.classList.remove('speaking'));
        if (id) { state.ttsAt = { k: chKey, v: id }; setPlace(id); }
        const n = vEl(id); if (n) { n.classList.add('speaking'); if (Date.now() - userScrollT > 6000) { const r = n.getBoundingClientRect(); if (r.top < 90 || r.bottom > innerHeight - 160) { autoScrolling = Date.now(); n.scrollIntoView({ block: 'center', behavior: 'smooth' }); } } }
      },
      onEnd: () => {
        vEls().forEach(n => n.classList.remove('speaking'));
        if (state.ttsAt?.k === chKey) { delete state.ttsAt; save(); }
        markRead(true);
        if (Sleep.atChapterEnd()) return;
        if (inP()) { toast(t('r.passdone', 'Reading complete')); return; }
        if (state.settings.autoNext && next) { sessionStorage.setItem('lamp.autoplay', '1'); location.hash = url(next); }
      },
      onStop: () => vEls().forEach(n => n.classList.remove('speaking')),
    });
  }
  // ---------- narrated audio (public-domain human narrators) ----------
  const N = await import('../narrators.js');
  async function narrate(n) {
    if (!n) n = (await N.forChapter(bookId, ch))[0];
    if (!n) { toast(t('au.none', 'No narration for this chapter yet')); return listen(); }
    const a = await N.url(n, bookId, ch);
    if (!a) return listen();
    tts.stop(true);
    const m = await import('./worship.js');
    sessionStorage.setItem('lamp.narrator', n.id);
    const match = n.tr && n.tr !== trId && bible.tr(n.tr)?.books[bookId] ? { short: bible.tr(n.tr).short, url: `#/read/${n.tr}/${bookId}/${ch}` } : null;
    if (match && state.settings.matchText) { sessionStorage.setItem('lamp.keepaudio', '1'); location.hash = match.url; }
    const goTo = c => { if (!c) return; sessionStorage.setItem('lamp.autoplay', 'human'); location.hash = match && state.settings.matchText ? `#/read/${n.tr}/${c.book || bookId}/${c.ch}` : url(c); };
    m.playChapter(a.src, `${name} ${ch}`, { start: a.start, resumeKey: `${n.id}:${bookId}.${ch}`, onNext: next ? () => goTo(next) : null, onPrev: prev ? () => goTo(prev) : null, readAlong: state.settings.matchText ? null : match, credit: `${n.name} · ${n.reader} · ${n.credit}`, onEnded: () => { markRead(true); if (Sleep.atChapterEnd()) return; if (state.settings.autoNext && next) { sessionStorage.setItem('lamp.autoplay', 'human'); location.hash = match && state.settings.matchText ? `#/read/${n.tr}/${next.book || bookId}/${next.ch}` : url(next); } } });
  }
  async function listenChoice() {
    const pref = state.settings.listenMode;
    if (isX || pref === 'tts') return listen();
    if (pref === 'human') {
      const ns = await N.forChapter(bookId, ch);
      return ns.length ? narrate(ns[0]) : listen();
    }
    const c = await N.choose(bookId, ch);
    if (c === 'tts') listen(); else if (c) narrate(c);
  }
  const hasNarration = !isX;
  const auto = sessionStorage.getItem('lamp.autoplay');
  if (auto) { sessionStorage.removeItem('lamp.autoplay'); setTimeout(async () => { if (auto === 'human' && hasNarration) { const ns = await N.forChapter(bookId, ch); const keep = ns.find(n => n.id === sessionStorage.getItem('lamp.narrator')); narrate(keep || ns[0]); } else listen(); }, 400); }

  // ---------- top actions ----------
  actions.querySelector('#playBtn').onclick = () => { if (tts.isPlaying()) tts.stop(); else listenChoice(); };
  actions.querySelector('#bmBtn').onclick = (e) => {
    if (state.bookmarks[chKey]) delete state.bookmarks[chKey]; else state.bookmarks[chKey] = Date.now();
    save(); e.currentTarget.textContent = state.bookmarks[chKey] ? '★' : '☆'; e.currentTarget.classList.toggle('on', !!state.bookmarks[chKey]);
    toast(state.bookmarks[chKey] ? t('r.bmadded', "Bookmarked") : t('r.bmremoved', "Bookmark removed"));
  };
  const trBtn = actions.querySelector('#trBtn');
  if (trBtn) trBtn.onclick = () => pickTranslation(id => { state.settings.tr = id; save(); location.hash = `#/read/${id}/${bookId}/${ch}`; }, { bookId, current: trId });
  actions.querySelector('#aaBtn').onclick = () => textSheet();
  const here = () => isX ? { x: bookId, ch, v: curV } : { tr: trId, book: bookId, ch, v: curV };
  const paintSpot = () => { const on = spots().some(p => (isX ? p.x === bookId : p.book === bookId) && p.ch === ch); actions.querySelector('#spotBtn').classList.toggle('on', on); };
  actions.querySelector('#spotBtn').onclick = () => spotSheet(here(), paintSpot);
  paintSpot();

  // ---------- remember the exact verse you're on ----------
  let curV = +query.v || nums[0] || 1, saveT = null;
  const io = new IntersectionObserver(entries => {
    const vis = vEls().filter(n => { const r = n.getBoundingClientRect(); return r.bottom > 90 && r.top < innerHeight * .45; });
    if (!vis.length) return;
    curV = +vis[0].dataset.v;
    clearTimeout(saveT);
    saveT = setTimeout(() => { if (state.last && state.last.ch === ch) { state.last.v = curV; save(); } }, 500);
  }, { threshold: [0, 1] });
  vEls().forEach(n => io.observe(n));
  if (query.v && state.last) state.last.v = +query.v;

  function textSheet() {
    const s = state.settings;
    const sh = sheet(`<h3>${t('r.settings', 'Reading settings')}</h3>
      <div class="stack">
        <div><div class="row"><b>${t('r.size', 'Text size')}</b><span class="spacer"></span><span id="fs">${s.font}px</span></div><input class="range" type="range" min="14" max="30" value="${s.font}" id="font" aria-label="${t('r.size', 'Text size')}"></div>
        <div><div class="row"><b>${t('r.spacing', 'Line spacing')}</b><span class="spacer"></span><span id="ls">${s.leading}</span></div><input class="range" type="range" min="1.4" max="2.2" step="0.05" value="${s.leading}" id="lead" aria-label="${t('r.spacing', 'Line spacing')}"></div>
        <div><b>${t('r.layout', 'Layout')}</b><div class="chips" style="margin-top:6px"><button class="chip ${s.layout !== 'line' ? 'active' : ''}" data-l="para">${t('r.para', 'Paragraph')}</button><button class="chip ${s.layout === 'line' ? 'active' : ''}" data-l="line">${t('r.line', 'Verse by verse')}</button></div></div>
        <div><b>${t('r.theme', 'Theme')}</b><div class="chips" style="margin-top:6px">${['bright', 'light', 'sepia', 'dark', 'auto'].map(x => `<button class="chip ${s.theme === x ? 'active' : ''}" data-t="${x}">${t('th.' + x, x[0].toUpperCase() + x.slice(1))}</button>`).join('')}</div></div>
        <label class="row"><b style="flex:1">${t('r.autonext', 'Keep reading aloud into the next chapter')}</b><span class="toggle"><input type="checkbox" id="autoNext" ${s.autoNext ? 'checked' : ''}><span></span></span></label>
        <label class="row"><span style="flex:1"><b>${t('r.taptrack', 'Tap a verse to mark your place')}</b><br><span class="small muted">${t('r.taptracksub', 'It glows like the read-aloud voice. Tap it again to highlight, add a note or share.')}</span></span><span class="toggle"><input type="checkbox" id="tapTrack" ${s.tapTrack !== false ? 'checked' : ''}><span></span></span></label>
        <label class="row"><span style="flex:1"><b>${t('r.interlinear', 'Original language (interlinear)')}</b><br><span class="small muted">${t('r.ilsub', 'Hebrew or Greek words under each verse. Tap one to study it.')}</span></span><span class="toggle"><input type="checkbox" id="ilin" ${s.interlinear ? 'checked' : ''}><span></span></span></label>
        <label class="row"><b style="flex:1">${t('r.awake', 'Keep the screen on while reading aloud')}</b><span class="toggle"><input type="checkbox" id="keepAwake" ${s.keepAwake !== false ? 'checked' : ''}><span></span></span></label>
      </div>`);
    const q = x => sh.el.querySelector(x);
    q('#font').oninput = e => { s.font = +e.target.value; q('#fs').textContent = s.font + 'px'; applySettings(); save(); };
    q('#lead').oninput = e => { s.leading = +e.target.value; q('#ls').textContent = s.leading; applySettings(); save(); };
    sh.el.querySelectorAll('[data-l]').forEach(b => b.onclick = () => {
      s.layout = b.dataset.l; save();
      const art = el.querySelector('article.reader'); art.classList.toggle('line-mode', s.layout === 'line'); art.classList.toggle('para-mode', s.layout !== 'line');
      sh.el.querySelectorAll('[data-l]').forEach(x => x.classList.toggle('active', x === b));
    });
    sh.el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { s.theme = b.dataset.t; save(); applySettings(); sh.el.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('active', x === b)); });
    q('#autoNext').onchange = e => { s.autoNext = e.target.checked; save(); };
    q('#keepAwake').onchange = e => { s.keepAwake = e.target.checked; save(); tts.refreshAwake(); };
    q('#tapTrack').onchange = e => { s.tapTrack = e.target.checked; save(); };
    q('#ilin').onchange = e => { s.interlinear = e.target.checked; save(); interlinear(); };
  }

  function chapterSheet() {
    const s = sheet(`<h3>${esc(name)}</h3><div class="ch-grid">${Array.from({ length: total }, (_, i) =>
      `<a class="ch-btn row ${i + 1 === ch ? 'read' : ''}" style="justify-content:center" href="${isX ? `#/x/${bookId}/${i + 1}` : `#/read/${trId}/${bookId}/${i + 1}`}">${i + 1}</a>`).join('')}</div>
      <a class="btn block" style="margin-top:16px" href="${isX ? '#/lost' : '#/read'}">${t('r.allbooks', 'All books')}</a>`);
    s.el.querySelectorAll('a').forEach(a => a.addEventListener('click', () => s.close()));
  }

  // ---------- swipe between chapters ----------
  let sx = null, sy = null, st0 = 0;
  const ts = e => { if (e.touches.length > 1 || e.target.closest('.chips, input, textarea, .sheet')) { sx = null; return; } sx = e.touches[0].clientX; sy = e.touches[0].clientY; st0 = Date.now(); };
  const te = e => {
    if (sx == null) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
    if (Math.abs(dx) > 110 && Math.abs(dx) > Math.abs(dy) * 2.5 && Date.now() - st0 < 700 && !window.getSelection()?.toString()) {
      const fwd = rtl ? dx > 0 : dx < 0; // in right-to-left text the next page is to the left
      if (fwd && next) location.hash = url(next);
      if (!fwd && prev) location.hash = url(prev);
    }
  };
  el.addEventListener('touchstart', ts, { passive: true });
  el.addEventListener('touchend', te, { passive: true });

  return () => { removeEventListener('touchmove', markUser); removeEventListener('wheel', markUser); io.disconnect(); el.removeEventListener('touchstart', ts); el.removeEventListener('touchend', te); closeSheet(); if (!sessionStorage.getItem('lamp.autoplay')) tts.stop(true); };
}

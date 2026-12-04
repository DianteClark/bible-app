import { t as tx } from '../i18n.js';
import { esc, plain as plainText, toast, sheet, copy, share } from '../ui.js';
import { state, save, streak, bestStreak, level, mergeState, replaceState } from '../store.js';
import * as bible from '../bible.js';
import * as tts from '../tts.js';
import * as sync from '../sync.js';
import { ACHIEVEMENTS, unlockedCount, explore, evaluate, achName, achDesc } from '../achievements.js';
import { applySettings } from '../app.js';
import { pickLanguage, langInfo } from '../i18n.js';
import { spots, spotUrl, spotRef } from '../spots.js';
import { weekStrip, mountMonth } from '../rhythm.js';

export async function render(ctx) {
  const { el, setTitle, params, mode } = ctx;
  if (mode === 'sub') return SUB[params[0]](ctx);
  setTitle(tx('me'));
  const lv = level();
  const hl = Object.keys(state.highlights).length, notes = Object.keys(state.notes).length, bms = Object.keys(state.bookmarks).length;
  el.innerHTML = `
    <div class="card profile-head">
      <div class="avatar">🕯️</div>
      <div style="flex:1;min-width:0">
        <div class="h" style="font-family:var(--font-display);font-size:22px;font-weight:700">${esc(state.name || tx('m.friend', 'Friend'))}</div>
        <div class="small muted">${tx('tv.level', 'Level')} ${lv.level} ${esc(tx('lvl.' + lv.title, lv.title))} · ${state.trivia.xp} XP</div>
      </div>
      <button class="btn sm" id="editName">✎</button>
    </div>
    <div class="section stat-row">
      <div class="stat fire"><b>${streak()}🔥</b><span>${tx('streak')} (${tx('tv.best', 'Best')} ${bestStreak()})</span></div>
      <div class="stat"><b>${Object.keys(state.read).length}</b><span>${tx('chs', 'chapters')}</span></div>
      <div class="stat"><b>${unlockedCount()}/${ACHIEVEMENTS.length}</b><span>${tx('m.ach', 'Achievements')}</span></div>
    </div>
    <a class="card section rhythm-card" href="#/me/progress"><div class="row"><b style="flex:1">🌿 ${tx('rh.title', 'Your rhythm')}</b><span class="chev">›</span></div>${weekStrip()}</a>
    <div class="section list">
      <a class="list-item" href="#/me/progress"><span>📊</span><div class="li-main"><div class="li-title">${esc(tx('progress'))}</div><div class="li-sub">${(Object.keys(state.read).filter(k => !k.startsWith('x:')).length / 1189 * 100).toFixed(1)}% · 📍 ${spots().length}</div></div><span class="chev">›</span></a>
      <a class="list-item" href="#/plans"><span>📅</span><div class="li-main"><div class="li-title">${tx('pl.title', 'Reading Plans')}</div><div class="li-sub">${Object.keys(state.plans || {}).length}</div></div><span class="chev">›</span></a>
      <a class="list-item" href="#/prayer"><span>🙏</span><div class="li-main"><div class="li-title">${tx('pr.title', 'Prayer Journal')}</div><div class="li-sub">${(state.prayers || []).length}</div></div><span class="chev">›</span></a>
      <a class="list-item" href="#/journal"><span>✍️</span><div class="li-main"><div class="li-title">${tx('jr.title', 'Journal')}</div><div class="li-sub">${(state.journal || []).length}</div></div><span class="chev">›</span></a>
      <a class="list-item" href="#/memory"><span>🧠</span><div class="li-main"><div class="li-title">${tx('mv.title', 'Memory Verses')}</div><div class="li-sub">${Object.keys(state.memory || {}).length}</div></div><span class="chev">›</span></a>
      <a class="list-item" href="#/me/achievements"><span>🏅</span><div class="li-main"><div class="li-title">${tx('m.ach', 'Achievements')}</div><div class="li-sub">${unlockedCount()} / ${ACHIEVEMENTS.length}</div></div><span class="chev">›</span></a>
      <a class="list-item" href="#/me/highlights"><span>🖍️</span><div class="li-main"><div class="li-title">${tx('m.hl', 'Highlights')}</div><div class="li-sub">${hl}</div></div><span class="chev">›</span></a>
      <a class="list-item" href="#/me/notes"><span>📝</span><div class="li-main"><div class="li-title">${tx('m.notes', 'Notes')}</div><div class="li-sub">${notes}</div></div><span class="chev">›</span></a>
      <a class="list-item" href="#/me/bookmarks"><span>★</span><div class="li-main"><div class="li-title">${tx('m.bm', 'Bookmarks')}</div><div class="li-sub">${bms}</div></div><span class="chev">›</span></a>
    </div>
    <div class="section list">
      <a class="list-item" href="#/me/sync"><span>🔄</span><div class="li-main"><div class="li-title">${tx('m.move', 'Move to another device')}</div><div class="li-sub">${tx('m.movesub', 'Transfer code: no account needed')}</div></div><span class="chev">›</span></a>
      <button class="list-item" id="langBtn"><span>🌐</span><div class="li-main"><div class="li-title">${esc(tx('lang'))}</div><div class="li-sub">${esc(langInfo().flag + ' ' + langInfo().name)}</div></div><span class="chev">›</span></button>
      <a class="list-item" href="#/buddy"><span>🤝</span><div class="li-main"><div class="li-title">${tx('bd.title', 'Prayer Buddy')}</div><div class="li-sub">${tx('bd.sub', 'Cheer each other on with a friend')}</div></div><span class="chev">›</span></a>
      <a class="list-item" href="#/drive"><span>🚗</span><div class="li-main"><div class="li-title">${tx('dr.title', 'Driving mode')}</div><div class="li-sub">${tx('dr.sub', 'Big buttons for listening in the car')}</div></div><span class="chev">›</span></a>
      <a class="list-item" href="#/help"><span>📞</span><div class="li-main"><div class="li-title">${tx('hp.now', 'Need help now?')}</div><div class="li-sub">${tx('hp.melink', 'Free crisis lines you can reach any time')}</div></div><span class="chev">›</span></a>
      <a class="list-item" href="#/me/settings"><span>⚙️</span><div class="li-main"><div class="li-title">${tx('settings')}</div><div class="li-sub">${tx('m.setsub', 'Theme, text, voice, translation')}</div></div><span class="chev">›</span></a>
    </div>
    <p class="center small muted" style="margin-top:26px">${tx('m.motto', "“Your word is a lamp to my feet and a light to my path.” — Psalm 119:105")}</p>`;
  el.querySelector('#langBtn').onclick = async () => { await pickLanguage(); location.reload(); };
  el.querySelector('#editName').onclick = () => {
    const s = sheet(`<h3>${tx('m.name', "Your name")}</h3><input class="input" id="nm" value="${esc(state.name)}" placeholder="${tx('m.nameph', "What should we call you?")}" maxlength="40"><button class="btn primary block" style="margin-top:12px" id="ok">${tx('save')}</button>`);
    s.el.querySelector('#ok').onclick = () => { state.name = s.el.querySelector('#nm').value.trim(); save(); s.close(); render(ctx); };
  };
}

function refFromKey(k) {
  const x = k.startsWith('x:'); const [b, c, v] = k.replace(/^x:/, '').split('.');
  return { x, b, c: +c, v: +v };
}
async function verseText(r) {
  try {
    if (r.x) return (await bible.extraChapter(r.b, r.c))[r.v - 1] || '';
    return (await bible.chapter(bible.trFor(r.b), r.b, r.c))[r.v - 1] || '';
  } catch { return ''; }
}
const label = r => r.x ? `${bible.extra(r.b)?.name || r.b} ${r.c}:${r.v}` : `${bible.bookName(r.b)} ${r.c}:${r.v}`;
const link = r => r.x ? `#/x/${r.b}/${r.c}?v=${r.v}` : `#/read/${bible.trFor(r.b)}/${r.b}/${r.c}?v=${r.v}`;
const BOOK_ORDER = () => Object.fromEntries(bible.books().map((b, i) => [b.id, i]));

const SUB = {
  async progress({ el, setTitle }) {
    setTitle(tx('progress'));
    const books = bible.books();
    const OT = ['law', 'history', 'poetry', 'major', 'minor'], NT = ['gospels', 'acts', 'paul', 'general', 'prophecy'];
    const count = id => { const n = bible.tr('BSB').books[id] || bible.book(id).chapters; let c = 0; for (let i = 1; i <= n; i++) if (state.read[`${id}.${i}`]) c++; return [c, n]; };
    const sum = secs => books.filter(b => secs.includes(b.section)).reduce((a, b) => { const [c, n] = count(b.id); return [a[0] + c, a[1] + n]; }, [0, 0]);
    const [oc, on] = sum(OT), [nc, nn] = sum(NT);
    const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;
    const row = b => { const [c, n] = count(b.id); return `<a class="prog-row" href="#/book/${b.id}"><span>${esc(b.name)}</span><span class="progress"><i style="width:${c / n * 100}%"></i></span><span class="small muted">${c}/${n}</span></a>`; };
    const sp = spots();
    el.innerHTML = `<div id="rhythm"></div>
      <div class="prog-big"><div class="eyebrow">${tx('q.all', "Whole Bible")}</div><b>${pct(oc + nc, on + nn)}%</b><div class="progress" style="margin:8px auto 0;max-width:320px"><i style="width:${pct(oc + nc, on + nn)}%"></i></div><div class="small muted" style="margin-top:6px">${tx('p.of', "{a} of {b} chapters").replace('{a}', oc + nc).replace('{b}', on + nn)}</div></div>
      <div class="section grid-2"><div class="stat"><b>${pct(oc, on)}%</b><span>${tx('x.ot', 'Old Testament')} · ${oc}/${on}</span></div><div class="stat"><b>${pct(nc, nn)}%</b><span>${tx('x.nt', 'New Testament')} · ${nc}/${nn}</span></div></div>
      ${state.last ? `<div class="section"><a class="continue-card" href="${state.last.x ? `#/x/${state.last.x}/${state.last.ch}${state.last.v ? '?v=' + state.last.v : ''}` : `#/read/${state.last.tr}/${state.last.book}/${state.last.ch}${state.last.v ? '?v=' + state.last.v : ''}`}"><span class="cc-icon">📖</span><span style="flex:1"><span class="eyebrow">${esc(tx('continueAt'))}</span><br><b>${esc(state.last.x ? bible.extra(state.last.x)?.name : bible.bookName(state.last.book))} ${state.last.ch}${state.last.v ? ':' + state.last.v : ''}</b></span><span class="chev">›</span></a></div>` : ''}
      <div class="section"><div class="section-head"><h2>📍 ${tx('sp.title', "Reading spots")}</h2></div>
        ${sp.length ? `<div class="list">${sp.map((p, i) => `<div class="list-item"><span class="sp-dot" style="background:${p.color}"></span><a class="li-main" href="${spotUrl(p)}"><div class="li-title">${esc(p.label)}</div><div class="li-sub">${esc(spotRef(p))} · ${new Date(p.t).toLocaleDateString()}</div></a><button class="icon-btn sm" data-del="${i}" aria-label="${tx('a.remove', 'Remove')}">✕</button></div>`).join('')}</div>`
          : `<div class="spot-empty">📍 ${tx('sp.emptyme', "While reading, tap 📍 in the top bar to save a spot. You can keep as many as you like, e.g. one for a devotional, one for a study and one for Enoch.")}</div>`}</div>
      <div class="section"><div class="section-head"><h2>${tx('x.ot', 'Old Testament')}</h2></div><div class="list">${books.filter(b => OT.includes(b.section)).map(row).join('')}</div></div>
      <div class="section"><div class="section-head"><h2>${tx('x.nt', 'New Testament')}</h2></div><div class="list">${books.filter(b => NT.includes(b.section)).map(row).join('')}</div></div>`;
    mountMonth(el.querySelector('#rhythm'));
    el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { sp.splice(+b.dataset.del, 1); save(); SUB.progress({ el, setTitle }); });
  },
  async highlights({ el, setTitle }) {
    setTitle(tx('m.hl', 'Highlights'));
    const colors = ['all', 'yellow', 'green', 'blue', 'pink', 'purple'];
    let filter = 'all', sort = 'recent', q = '';
    const texts = {};
    const all = Object.keys(state.highlights);
    el.innerHTML = all.length ? `<input class="input" type="search" id="q" placeholder="${tx('m.searchhl', 'Search your highlights and notes')}" aria-label="${tx('m.searchhl', 'Search your highlights and notes')}">
      <div class="chips" id="flt" style="margin-top:10px"></div><div class="list" id="hl"><div class="spinner"></div></div>`
      : `<div class="empty"><div class="big">🖍️</div>${tx('m.hlempty', "Tap any verse while reading to highlight it.")}</div>`;
    if (!all.length) return;
    await Promise.all(all.slice(0, 600).map(async k => { texts[k] = plainText(await verseText(refFromKey(k))); }));
    const match = k => { if (!q) return true; const r = refFromKey(k); return (label(r) + ' ' + (texts[k] || '') + ' ' + (state.notes[k]?.text || '')).toLowerCase().includes(q); };
    const shown = () => {
      const ord = BOOK_ORDER();
      const keys = all.filter(k => state.highlights[k] && (filter === 'all' || state.highlights[k].c === filter) && match(k));
      return keys.sort(sort === 'recent' ? (a, b) => state.highlights[b].t - state.highlights[a].t : (a, b) => { const x = refFromKey(a), y = refFromKey(b); return (ord[x.b] ?? 999) - (ord[y.b] ?? 999) || x.c - y.c || x.v - y.v; });
    };
    const draw = () => {
      const keys = shown();
      el.querySelector('#flt').innerHTML = `${colors.map(c => `<button class="chip ${c === filter ? 'active' : ''}" data-c="${c}" aria-label="${c === 'all' ? tx('x.all', 'All') : tx('th.' + c, c)}">${c === 'all' ? tx('x.all', 'All') : `<span class="swatch sw-${c}" style="width:14px;height:14px;border:0"></span>`}</button>`).join('')}
        <button class="chip" id="sort">${sort === 'recent' ? tx('m.newest', "Newest first") : tx('m.bibleorder', "Bible order")}</button><button class="chip" id="exp">↗ ${tx('m.exporthl', 'Export')}</button>`;
      el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { filter = b.dataset.c; draw(); });
      el.querySelector('#sort').onclick = () => { sort = sort === 'recent' ? 'bible' : 'recent'; draw(); };
      el.querySelector('#exp').onclick = () => share({ title: tx('m.myhl', 'My Bible highlights'), text: keys.map(k => `${label(refFromKey(k))}\n“${texts[k] || ''}”${state.notes[k] ? '\n📝 ' + state.notes[k].text : ''}`).join('\n\n') });
      el.querySelector('#hl').innerHTML = keys.length ? keys.slice(0, 300).map(k => { const r = refFromKey(k); return `<a class="hl-item" href="${link(r)}"><div class="hl-ref">${esc(label(r))}</div><div class="hl-text" style="background:var(--hl-${state.highlights[k].c})">${esc(texts[k] || '')}</div>${state.notes[k] ? `<div class="hl-note">📝 ${esc(state.notes[k].text)}</div>` : ''}</a>`; }).join('')
        : `<div class="empty">${tx('m.nomatch', 'Nothing matches that search.')}</div>`;
    };
    el.querySelector('#q').oninput = e => { q = e.target.value.trim().toLowerCase(); draw(); };
    draw();
  },
  async notes({ el, setTitle }) {
    setTitle(tx('m.notes', 'Notes'));
    const keys = Object.keys(state.notes).sort((a, b) => state.notes[b].t - state.notes[a].t);
    if (!keys.length) { el.innerHTML = `<div class="empty"><div class="big">📝</div>${tx('m.noteempty', "Tap a verse while reading and choose “Note”.")}</div>`; return; }
    const ref = k => state.notes[k].ref || label(refFromKey(k));
    el.innerHTML = `<input class="input" type="search" id="q" placeholder="${tx('m.searchnotes', 'Search your notes')}" aria-label="${tx('m.searchnotes', 'Search your notes')}">
      <div class="row" style="margin:10px 0"><span class="spacer"></span><button class="btn sm" id="exp">${tx('m.export', "Export notes")}</button></div><div class="list" id="nl"></div>`;
    let shown = keys;
    const draw = q => {
      shown = keys.filter(k => !q || (ref(k) + ' ' + state.notes[k].text).toLowerCase().includes(q));
      el.querySelector('#nl').innerHTML = shown.length ? shown.map(k => { const r = refFromKey(k), n = state.notes[k];
        return `<a class="hl-item" href="${link(r)}"><div class="hl-ref">${esc(ref(k))} · <span class="muted">${new Date(n.t).toLocaleDateString()}</span></div><div class="hl-note" style="color:var(--text);font-size:15px">${esc(n.text)}</div></a>`; }).join('')
        : `<div class="empty">${tx('m.nomatch', 'Nothing matches that search.')}</div>`;
    };
    el.querySelector('#q').oninput = e => draw(e.target.value.trim().toLowerCase());
    el.querySelector('#exp').onclick = () => share({ title: tx('m.mynotes', "My Bible notes"), text: shown.map(k => `${ref(k)}\n${state.notes[k].text}`).join('\n\n') });
    draw('');
  },
  async bookmarks({ el, setTitle }) {
    setTitle(tx('m.bm', 'Bookmarks'));
    const keys = Object.keys(state.bookmarks).sort((a, b) => state.bookmarks[b] - state.bookmarks[a]);
    if (!keys.length) { el.innerHTML = `<div class="empty"><div class="big">☆</div>${tx('m.bmempty', "Tap the star while reading to bookmark a chapter.")}</div>`; return; }
    el.innerHTML = `<div class="list">${keys.map(k => { const x = k.startsWith('x:'); const [b, c] = k.replace(/^x:/, '').split('.');
      return `<a class="list-item" href="${x ? `#/x/${b}/${c}` : `#/read/${bible.trFor(b)}/${b}/${c}`}"><span>★</span><div class="li-main"><div class="li-title">${esc(x ? bible.extra(b)?.name : bible.bookName(b))} ${c}</div><div class="li-sub">${new Date(state.bookmarks[k]).toLocaleDateString()}</div></div><span class="chev">›</span></a>`; }).join('')}</div>`;
  },
  async achievements({ el, setTitle }) {
    setTitle(tx('m.ach', 'Achievements'));
    evaluate(true);
    const cats = [...new Set(ACHIEVEMENTS.map(a => a.cat))];
    el.innerHTML = `<div class="card"><div class="eyebrow">🏅</div><div class="h" style="font-family:var(--font-display);font-size:24px;font-weight:700">${unlockedCount()} / ${ACHIEVEMENTS.length}</div>
      <div class="progress" style="margin-top:10px"><i style="width:${unlockedCount() / ACHIEVEMENTS.length * 100}%"></i></div></div>` +
      cats.map(c => `<div class="section"><div class="section-head"><h2>${tx('achc.' + c, c)}</h2></div><div class="medal-grid">${ACHIEVEMENTS.filter(a => a.cat === c).map(a => `
        <div class="medal ${state.ach[a.id] ? '' : 'locked'}" title="${esc(achDesc(a))}"><div class="m-icon">${a.icon}</div><div class="m-name">${esc(achName(a))}</div><div class="m-sub">${esc(achDesc(a))}</div></div>`).join('')}</div></div>`).join('');
  },
  async settings(ctx) {
    const { el, setTitle } = ctx;
    setTitle(tx('settings'));
    const s = state.settings;
    const t = bible.tr(s.tr);
    el.innerHTML = `
      <div class="card stack">
        <div><b>${tx('m.deftr', 'Default translation')}</b><select class="input" id="tr" style="margin-top:6px">${bible.translations().map(x => `<option value="${x.id}" ${x.id === s.tr ? 'selected' : ''}>${esc(x.name)} (${esc(x.langName)})</option>`).join('')}</select></div>
        <div class="row"><div style="flex:1"><b>📥 ${tx('off.title', 'Read offline')}</b><div class="small muted" id="offInfo">${state.offline?.[s.tr] ? '✓ ' + tx('off.have', 'Downloaded on this device') : tx('off.sub', 'Download this translation so it works with no signal')}</div></div><button class="btn sm" id="offBtn">${state.offline?.[s.tr] ? '↻' : '⬇ ' + tx('off.dl', 'Download')}</button></div>
        <div class="row"><div style="flex:1"><b>🎧 ${tx('oa.title', 'Saved audio chapters')}</b><div class="small muted">${tx('oa.count', 'Chapters on this device: {n}').replace('{n}', Object.keys(state.offAudio || {}).length)} · ${tx('oa.how', 'Tap ⬇ in the audio player to save one.')}</div></div>${Object.keys(state.offAudio || {}).length ? `<button class="btn sm" id="oaClear">${tx('oa.clear', 'Clear')}</button>` : ''}</div>
        <div><b>🎧 ${tx('au.pref', 'When I tap listen')}</b><div class="chips" style="margin-top:6px">${[['', tx('au.ask', 'Ask me')], ['human', '🎙️ ' + tx('au.human', 'Real narrator')], ['tts', '🔊 ' + tx('au.tts', 'Read-aloud voice')]].map(([k, l]) => `<button class="chip ${(s.listenMode || '') === k ? 'active' : ''}" data-lm="${k}">${l}</button>`).join('')}</div></div>
        <div class="row"><div style="flex:1"><b>🎙️ ${tx('au.narrator', 'Favorite narrator')}</b><div class="small muted" id="narName">…</div></div><button class="btn sm" id="narBtn">${tx('au.change', 'Change')}</button></div>
        <label class="row"><b style="flex:1">📖 ${tx('au.match', 'When a narrator plays, switch the text to the translation they read')}</b><span class="toggle"><input type="checkbox" id="matchText" ${s.matchText ? 'checked' : ''}><span></span></span></label>
        <div><b>${tx('r.theme', 'Theme')}</b><div class="chips" style="margin-top:6px">${['bright', 'light', 'sepia', 'dark', 'bedtime', 'auto'].map(x => `<button class="chip ${s.theme === x ? 'active' : ''}" data-t="${x}">${x === 'bedtime' ? '🌙 ' + tx('th.bedtime', 'Bedtime') : tx('th.' + x, x[0].toUpperCase() + x.slice(1))}</button>`).join('')}</div></div>
        <div><div class="row"><b>${tx('r.size', 'Text size')}</b><span class="spacer"></span><span id="fs">${s.font}px</span></div><input class="range" type="range" min="14" max="30" value="${s.font}" id="font" aria-label="${tx('r.size', 'Text size')}"></div>
      </div>
      <div class="section card stack" id="a11y">
        <b>♿ ${tx('a11y.title', 'Accessibility')}</b>
        <div><b class="small">${tx('a11y.scale', 'App text size')}</b><div class="chips" style="margin-top:6px">${[[1, '100%'], [1.12, '112%'], [1.25, '125%'], [1.4, '140%']].map(([v, l]) => `<button class="chip ${(s.uiScale || 1) === v ? 'active' : ''}" data-sc="${v}">${l}</button>`).join('')}</div></div>
        <div><b class="small">${tx('a11y.font', 'Font')}</b><div class="chips" style="margin-top:6px;flex-wrap:wrap">${[['', tx('a11y.fdefault', 'Default')], ['hyper', 'Atkinson Hyperlegible'], ['dyslexic', 'OpenDyslexic']].map(([v, l]) => `<button class="chip ${(s.uiFont || '') === v ? 'active' : ''}" data-ft="${v}" ${v ? `style="font-family:'${v === 'hyper' ? 'Atkinson Hyperlegible' : 'OpenDyslexic'}'"` : ''}>${l}</button>`).join('')}</div>
          <p class="small muted" style="margin:6px 0 0">${tx('a11y.fontsub', 'Easier-to-read letter shapes for low vision or dyslexia.')}</p></div>
        <label class="row"><b style="flex:1">${tx('a11y.motion', 'Reduce motion and animations')}</b><span class="toggle"><input type="checkbox" id="reduceMotion" ${s.reduceMotion ? 'checked' : ''}><span></span></span></label>
      </div>
      <div class="section card stack">
        <b>${tx('m.voice', 'Read-aloud voice')}</b>
        ${tts.supported ? `<button class="btn" id="voicePick">🗣️ ${tx('m.choosevoice', 'Choose voice, style, speed & pitch')}</button>
        <div class="small muted">${tx('v.current', "Current style")}: ${esc(tts.presetName(s.preset))} · ${tx('v.installed', "{n} voices installed on this device").replace('{n}', tts.voices().length)}</div>
        <p class="small muted" style="margin:0">${tx('v.free', "Voices come free with your device. iPhone and Mac can download higher-quality voices in Accessibility → Spoken Content → Voices; Android in Settings → Text-to-speech.")}</p>`
        : `<p class="muted">${tx('v.nosupport', "Read-aloud isn't supported in this browser.")}</p>`}
        <label class="row"><b style="flex:1">${tx('r.autonext', 'Keep reading aloud into the next chapter')}</b><span class="toggle"><input type="checkbox" id="autoNext" ${s.autoNext ? 'checked' : ''}><span></span></span></label>
        <label class="row"><span style="flex:1"><b>${tx('r.awake', 'Keep the screen on while reading aloud')}</b><br><span class="small muted">${tx('r.awakesub', 'Phones stop the reading voice when the screen sleeps. Narrated Bibles keep playing with the screen off.')}</span></span><span class="toggle"><input type="checkbox" id="keepAwake" ${s.keepAwake !== false ? 'checked' : ''}><span></span></span></label>
        <label class="row"><b style="flex:1">${tx('m.sounds', 'Sound effects & vibration')}</b><span class="toggle"><input type="checkbox" id="sounds" ${s.sounds ? 'checked' : ''}><span></span></span></label>
      </div>
      <div class="section card stack" id="remCard">
        <b>🔔 ${tx('rem.head', 'Daily reminder')}</b>
        <label class="row"><span style="flex:1">${tx('rem.sub', 'A gentle nudge to open your daily verse')}</span><span class="toggle"><input type="checkbox" id="remOn" ${s.remind?.on ? 'checked' : ''}><span></span></span></label>
        <label class="row"><span style="flex:1">${tx('rem.time', 'Time')}</span><input type="time" id="remAt" value="${s.remind?.at != null ? (s.remind.at / 60 | 0).toString().padStart(2, '0') + ':' + (s.remind.at % 60).toString().padStart(2, '0') : '07:00'}" style="width:auto"></label>
        <button class="btn sm" id="remTest" ${s.remind?.on ? '' : 'hidden'}>${tx('rem.test', 'Send a test notification')}</button>
        <div class="small muted" id="remInfo"></div>
      </div>
      <div class="section card stack">
        <b>${tx('set.install', "Install as an app")}</b>
        <p class="small muted" style="margin:0">${tx('set.installsub', "iPhone: tap Share → “Add to Home Screen”. Android: tap ⋮ → “Install app”. It works offline for anything you've opened.")}</p>
      </div>
      <div class="section card stack">
        <b>${tx('set.data', "Your data")}</b>
        <button class="btn" id="backup">⬇ ${tx('set.backup', "Download backup file")}</button>
        <label class="btn" style="position:relative">⬆ ${tx('set.restore', "Restore from file")}<input type="file" accept="application/json" id="restore" style="position:absolute;inset:0;opacity:0"></label>
        <button class="btn" id="reset" style="color:var(--bad)">${tx('set.erase', "Erase everything on this device")}</button>
      </div>
      <p class="small muted center" style="margin-top:22px">${tx('set.credits', "Bible texts are public domain (BSB, KJV, WEB-family and others) or freely licensed. Lost books are public-domain translations. Radio by Radio Browser.")}</p>`;
    const q = x => el.querySelector(x);
    el.querySelectorAll('[data-lm]').forEach(b => b.onclick = () => { s.listenMode = b.dataset.lm; save(); el.querySelectorAll('[data-lm]').forEach(x => x.classList.toggle('active', x === b)); });
    import('../narrators.js').then(async N => {
      const all = await N.list(), cur = all.find(n => n.id === s.narrator);
      q('#narName').textContent = cur ? `${cur.name} · ${cur.reader}` : tx('au.auto', 'Automatic (best match for your language)');
      q('#narBtn').onclick = () => {
        const sh = sheet(`<h3>🎙️ ${tx('au.narrator', 'Favorite narrator')}</h3><div class="list card nar-list"><button class="list-item nar" data-id=""><span class="nar-ic">✨</span><div class="li-main"><div class="li-title">${tx('au.auto', 'Automatic (best match for your language)')}</div></div></button>${all.map(n => `<button class="list-item nar" data-id="${n.id}"><span class="nar-ic">🎙️</span><div class="li-main"><div class="li-title">${esc(n.name)}</div><div class="li-sub">${esc(n.lang.toUpperCase())} · ${esc(n.reader)} · ${n.chapters} ${tx('chs', 'chapters')}</div></div>${n.id === s.narrator ? '★' : ''}</button>`).join('')}</div>`);
        sh.el.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { s.narrator = b.dataset.id; save(); sh.close(); SUB.settings(ctx); });
      };
    });
    q('#matchText').onchange = e => { s.matchText = e.target.checked; save(); };
    q('#offBtn').onclick = async () => {
      const b = q('#offBtn'), info = q('#offInfo'); b.disabled = true;
      const ids = Object.keys(t.books), c = await caches.open('lamp-data');
      let n = 0;
      for (const id of ids) {
        const url = new URL(`data/bible/${t.id}/${id}.json${t.gz ? ".gz" : ""}`, location.href).href;
        try { if (!(await c.match(url))) await c.add(url); } catch { }
        info.textContent = `⬇ ${++n} / ${ids.length}`;
      }
      state.offline ||= {}; state.offline[t.id] = Date.now(); save();
      info.textContent = '✓ ' + tx('off.have', 'Downloaded on this device'); b.disabled = false; b.textContent = '↻';
      toast('📥 ' + t.short + ' ' + tx('off.ready', 'is ready offline'));
    };
    el.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { s.uiScale = +b.dataset.sc; save(); applySettings(); el.querySelectorAll('[data-sc]').forEach(x => x.classList.toggle('active', x === b)); });
    el.querySelectorAll('[data-ft]').forEach(b => b.onclick = () => { s.uiFont = b.dataset.ft; save(); applySettings(); el.querySelectorAll('[data-ft]').forEach(x => x.classList.toggle('active', x === b)); });
    q('#oaClear')?.addEventListener('click', async () => { if (!confirm(tx('oa.clearq', 'Remove all saved audio chapters from this device?'))) return; await (await import('../offaudio.js')).clear(); SUB.settings(ctx); });
    q('#reduceMotion').onchange = e => { s.reduceMotion = e.target.checked; save(); applySettings(); };
    q('#tr').onchange = e => { s.tr = e.target.value; explore().trs[s.tr] = 1; save(); toast(tx('set.trupdated', "Translation updated")); SUB.settings(ctx); };
    el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { s.theme = b.dataset.t; save(); applySettings(); el.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('active', x === b)); });
    q('#font').oninput = e => { s.font = +e.target.value; q('#fs').textContent = s.font + 'px'; applySettings(); save(); };
    if (tts.supported) {
      q('#voicePick').onclick = () => tts.voiceSheet(t.lang);
    }
    q('#autoNext').onchange = e => { s.autoNext = e.target.checked; save(); };
    q('#keepAwake').onchange = e => { s.keepAwake = e.target.checked; save(); import('../tts.js').then(m => m.refreshAwake()); };
    q('#sounds').onchange = e => { s.sounds = e.target.checked; save(); };
    import('../remind.js').then(R => {
      const on = q('#remOn'), at = q('#remAt'), info = q('#remInfo'), tb = q('#remTest');
      if (!R.supported()) { on.disabled = true; info.textContent = tx('rem.nosupport', 'This browser can\'t show reminders.'); }
      else if (R.needsInstall()) { on.disabled = true; info.textContent = tx('rem.install', 'On iPhone, first add Lamp to your Home Screen (Share → Add to Home Screen), then open it from there to turn on reminders.'); }
      const apply = async () => {
        on.disabled = true;
        try {
          if (on.checked) { await R.enable(R.toMins(at.value)); toast('🔔 ' + tx('rem.set', 'Reminder set')); }
          else await R.disable();
        } catch (e) { on.checked = false; info.textContent = e.message; }
        tb.hidden = !on.checked; on.disabled = false;
      };
      on.onchange = apply;
      at.onchange = () => { if (on.checked) apply(); };
      tb.onclick = async () => { try { toast((await R.test()) ? '✓' : tx('rem.fail', "Couldn't send the test notification")); } catch (e) { toast(e.message); } };
    });
    q('#backup').onclick = () => sync.downloadFile();
    q('#restore').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { mergeState(JSON.parse(await f.text())); explore().synced++; save(); toast(tx('set.restored', "Backup restored")); }
      catch { toast(tx('set.badfile', "That file couldn't be read")); }
    };
    q('#reset').onclick = () => { if (confirm(tx('set.eraseq', "Erase all highlights, notes, progress and achievements on this device? This can't be undone."))) { replaceState({}); applySettings(); toast(tx('set.erased', "Everything erased")); location.hash = '#/'; } };
  },
  async sync({ el, setTitle }) {
    setTitle(tx('m.move', 'Move to another device'));
    const short = sync.shortCodesEnabled();
    el.innerHTML = `
      <div class="card stack">
        <div class="eyebrow">${tx('sy.step1', "Step 1 · On this device")}</div>
        <b>${tx('sy.create', "Create your transfer code")}</b>
        <p class="small muted" style="margin:0">${short ? tx('sy.packedshort', "Your highlights, notes, plans, prayers, progress and saved music are packed into one code. Nothing is uploaded unless you choose a short code.") : tx('sy.packed', "Your highlights, notes, plans, prayers, progress and saved music are packed into one code. Nothing is uploaded.")}</p>
        <button class="btn primary" id="make">${tx('sy.make', "Create transfer code")}</button>
        <div id="out"></div>
      </div>
      <div class="section card stack">
        <div class="eyebrow">${tx('sy.step2', "Step 2 · On your other device")}</div>
        <b>${tx('sy.enter', "Enter a transfer code")}</b>
        <textarea class="input" id="code" placeholder="${short ? tx('sy.phshort', "Paste the long code or type the 6-letter code") : tx('sy.ph', "Paste the code (starts with LAMP1.)")}" style="min-height:90px"></textarea>
        <div class="chips"><button class="chip active" data-m="merge">${tx('sy.merge', "Merge with this device")}</button><button class="chip" data-m="replace">${tx('sy.replace', "Replace this device")}</button></div>
        <button class="btn primary" id="apply">${tx('sy.load', "Load my data")}</button>
      </div>`;
    let how = 'merge';
    el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { how = b.dataset.m; el.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('active', x === b)); });
    el.querySelector('#make').onclick = async () => {
      const out = el.querySelector('#out');
      const code = await sync.makeCode();
      out.innerHTML = `<div class="code-box">${esc(code)}</div>
        <div class="row" style="margin-top:10px"><button class="btn sm" id="cp">${tx('r.copy', 'Copy')}</button><button class="btn sm" id="sh">${tx('share')}</button><span class="spacer"></span><span class="small muted">${tx('sy.chars', "{n} characters").replace('{n}', code.length.toLocaleString())}</span></div>
        ${short ? `<button class="btn block" id="shortBtn" style="margin-top:10px">${tx('sy.getshort', "Get a short 6-letter code instead")}</button>` : ''}`;
      out.querySelector('#cp').onclick = () => copy(code);
      out.querySelector('#sh').onclick = () => share({ title: tx('sy.sharetitle', "My Lamp transfer code"), text: code });
      const sb = out.querySelector('#shortBtn');
      if (sb) sb.onclick = async () => {
        sb.disabled = true; sb.textContent = tx('sy.creating', "Creating…");
        try { const c = await sync.uploadShort(); sb.outerHTML = `<div class="short-code" style="margin-top:12px">${esc(c)}</div><p class="small muted center">${tx('sy.within', "Enter this on your other device within 30 days.")}</p>`; }
        catch (e) { sb.disabled = false; sb.textContent = tx('sy.shortfail', "Couldn't make a short code. Use the long code instead."); }
      };
    };
    el.querySelector('#apply').onclick = async () => {
      const v = el.querySelector('#code').value.trim();
      if (!v) return toast(tx('sy.pastefirst', "Paste a code first"));
      try {
        const data = /^[A-Za-z0-9]{6}$/.test(v) && short ? await sync.downloadShort(v) : await sync.readCode(v);
        if (how === 'replace') replaceState(data); else mergeState(data);
        explore().synced++; save(); applySettings();
        toast(tx('sy.done', "Your data is here!") + ' 🎉'); location.hash = '#/me';
      } catch (e) { toast(e.message || tx('sy.badcode', "That code didn't work")); }
    };
  },
};

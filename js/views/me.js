import { esc, verseHtml, toast, sheet, copy, share } from '../ui.js';
import { state, save, streak, bestStreak, level, mergeState, replaceState } from '../store.js';
import * as bible from '../bible.js';
import * as tts from '../tts.js';
import * as sync from '../sync.js';
import { ACHIEVEMENTS, unlockedCount, explore, evaluate } from '../achievements.js';
import { applySettings } from '../app.js';

export async function render(ctx) {
  const { el, setTitle, params, mode } = ctx;
  if (mode === 'sub') return SUB[params[0]](ctx);
  setTitle('Me');
  const lv = level();
  const hl = Object.keys(state.highlights).length, notes = Object.keys(state.notes).length, bms = Object.keys(state.bookmarks).length;
  el.innerHTML = `
    <div class="card profile-head">
      <div class="avatar">🕯️</div>
      <div style="flex:1;min-width:0">
        <div class="h" style="font-family:var(--font-display);font-size:22px;font-weight:700">${esc(state.name || 'Friend')}</div>
        <div class="small muted">Level ${lv.level} ${esc(lv.title)} · ${state.trivia.xp} XP</div>
      </div>
      <button class="btn sm" id="editName">Edit</button>
    </div>
    <div class="section stat-row">
      <div class="stat fire"><b>${streak()}🔥</b><span>streak (best ${bestStreak()})</span></div>
      <div class="stat"><b>${Object.keys(state.read).length}</b><span>chapters</span></div>
      <div class="stat"><b>${unlockedCount()}/${ACHIEVEMENTS.length}</b><span>achievements</span></div>
    </div>
    <div class="section list">
      <a class="list-item" href="#/me/achievements"><span>🏅</span><div class="li-main"><div class="li-title">Achievements</div><div class="li-sub">${unlockedCount()} unlocked</div></div><span class="chev">›</span></a>
      <a class="list-item" href="#/me/highlights"><span>🖍️</span><div class="li-main"><div class="li-title">Highlights</div><div class="li-sub">${hl} verses</div></div><span class="chev">›</span></a>
      <a class="list-item" href="#/me/notes"><span>📝</span><div class="li-main"><div class="li-title">Notes</div><div class="li-sub">${notes} notes</div></div><span class="chev">›</span></a>
      <a class="list-item" href="#/me/bookmarks"><span>★</span><div class="li-main"><div class="li-title">Bookmarks</div><div class="li-sub">${bms} chapters</div></div><span class="chev">›</span></a>
    </div>
    <div class="section list">
      <a class="list-item" href="#/me/sync"><span>🔄</span><div class="li-main"><div class="li-title">Move to another device</div><div class="li-sub">Transfer code: no account needed</div></div><span class="chev">›</span></a>
      <a class="list-item" href="#/me/settings"><span>⚙️</span><div class="li-main"><div class="li-title">Settings</div><div class="li-sub">Theme, text, voice, translation</div></div><span class="chev">›</span></a>
    </div>
    <p class="center small muted" style="margin-top:26px">“Your word is a lamp to my feet and a light to my path.” — Psalm 119:105</p>`;
  el.querySelector('#editName').onclick = () => {
    const s = sheet(`<h3>Your name</h3><input class="input" id="nm" value="${esc(state.name)}" placeholder="What should we call you?" maxlength="40"><button class="btn primary block" style="margin-top:12px" id="ok">Save</button>`);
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
  async highlights({ el, setTitle }) {
    setTitle('Highlights');
    const colors = ['all', 'yellow', 'green', 'blue', 'pink', 'purple'];
    let filter = 'all', sort = 'recent';
    const draw = async () => {
      const ord = BOOK_ORDER();
      let keys = Object.keys(state.highlights).filter(k => filter === 'all' || state.highlights[k].c === filter);
      keys.sort(sort === 'recent' ? (a, b) => state.highlights[b].t - state.highlights[a].t : (a, b) => { const x = refFromKey(a), y = refFromKey(b); return (ord[x.b] ?? 999) - (ord[y.b] ?? 999) || x.c - y.c || x.v - y.v; });
      el.innerHTML = `<div class="chips">${colors.map(c => `<button class="chip ${c === filter ? 'active' : ''}" data-c="${c}">${c === 'all' ? 'All' : `<span class="swatch sw-${c}" style="width:14px;height:14px;border:0"></span>`}</button>`).join('')}
        <button class="chip" id="sort">${sort === 'recent' ? 'Newest first' : 'Bible order'}</button></div>
        <div class="list" id="hl">${keys.length ? '<div class="spinner"></div>' : ''}</div>${keys.length ? '' : '<div class="empty"><div class="big">🖍️</div>Tap any verse while reading to highlight it.</div>'}`;
      el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { filter = b.dataset.c; draw(); });
      el.querySelector('#sort').onclick = () => { sort = sort === 'recent' ? 'bible' : 'recent'; draw(); };
      const items = await Promise.all(keys.slice(0, 300).map(async k => { const r = refFromKey(k); return `<a class="hl-item" href="${link(r)}"><div class="hl-ref">${esc(label(r))}</div><div class="hl-text" style="background:var(--hl-${state.highlights[k].c})">${verseHtml(await verseText(r))}</div>${state.notes[k] ? `<div class="hl-note">📝 ${esc(state.notes[k].text)}</div>` : ''}</a>`; }));
      const box = el.querySelector('#hl'); if (box && keys.length) box.innerHTML = items.join('');
    };
    draw();
  },
  async notes({ el, setTitle }) {
    setTitle('Notes');
    const keys = Object.keys(state.notes).sort((a, b) => state.notes[b].t - state.notes[a].t);
    if (!keys.length) { el.innerHTML = '<div class="empty"><div class="big">📝</div>Tap a verse while reading and choose <b>Note</b>.</div>'; return; }
    el.innerHTML = `<div class="row" style="margin-bottom:10px"><span class="spacer"></span><button class="btn sm" id="exp">Export notes</button></div><div class="list">${keys.map(k => { const r = refFromKey(k), n = state.notes[k];
      return `<a class="hl-item" href="${link(r)}"><div class="hl-ref">${esc(n.ref || label(r))} · <span class="muted">${new Date(n.t).toLocaleDateString()}</span></div><div class="hl-note" style="color:var(--text);font-size:15px">${esc(n.text)}</div></a>`; }).join('')}</div>`;
    el.querySelector('#exp').onclick = () => share({ title: 'My Bible notes', text: keys.map(k => `${state.notes[k].ref || label(refFromKey(k))}\n${state.notes[k].text}`).join('\n\n') });
  },
  async bookmarks({ el, setTitle }) {
    setTitle('Bookmarks');
    const keys = Object.keys(state.bookmarks).sort((a, b) => state.bookmarks[b] - state.bookmarks[a]);
    if (!keys.length) { el.innerHTML = '<div class="empty"><div class="big">☆</div>Tap the star while reading to bookmark a chapter.</div>'; return; }
    el.innerHTML = `<div class="list">${keys.map(k => { const x = k.startsWith('x:'); const [b, c] = k.replace(/^x:/, '').split('.');
      return `<a class="list-item" href="${x ? `#/x/${b}/${c}` : `#/read/${bible.trFor(b)}/${b}/${c}`}"><span>★</span><div class="li-main"><div class="li-title">${esc(x ? bible.extra(b)?.name : bible.bookName(b))} ${c}</div><div class="li-sub">${new Date(state.bookmarks[k]).toLocaleDateString()}</div></div><span class="chev">›</span></a>`; }).join('')}</div>`;
  },
  async achievements({ el, setTitle }) {
    setTitle('Achievements');
    evaluate(true);
    const cats = [...new Set(ACHIEVEMENTS.map(a => a.cat))];
    el.innerHTML = `<div class="card"><div class="eyebrow">Collection</div><div class="h" style="font-family:var(--font-display);font-size:24px;font-weight:700">${unlockedCount()} of ${ACHIEVEMENTS.length} unlocked</div>
      <div class="progress" style="margin-top:10px"><i style="width:${unlockedCount() / ACHIEVEMENTS.length * 100}%"></i></div></div>` +
      cats.map(c => `<div class="section"><div class="section-head"><h2>${c}</h2></div><div class="medal-grid">${ACHIEVEMENTS.filter(a => a.cat === c).map(a => `
        <div class="medal ${state.ach[a.id] ? '' : 'locked'}" title="${esc(a.desc)}"><div class="m-icon">${a.icon}</div><div class="m-name">${esc(a.name)}</div><div class="m-sub">${esc(a.desc)}</div></div>`).join('')}</div></div>`).join('');
  },
  async settings(ctx) {
    const { el, setTitle } = ctx;
    setTitle('Settings');
    const s = state.settings;
    const t = bible.tr(s.tr);
    const vs = tts.voices(t.lang);
    el.innerHTML = `
      <div class="card stack">
        <div><b>Default translation</b><select class="input" id="tr" style="margin-top:6px">${bible.translations().map(x => `<option value="${x.id}" ${x.id === s.tr ? 'selected' : ''}>${esc(x.name)} (${esc(x.langName)})</option>`).join('')}</select></div>
        <div><b>Theme</b><div class="chips" style="margin-top:6px">${['dark', 'light', 'sepia', 'auto'].map(x => `<button class="chip ${s.theme === x ? 'active' : ''}" data-t="${x}">${x[0].toUpperCase() + x.slice(1)}</button>`).join('')}</div></div>
        <div><div class="row"><b>Text size</b><span class="spacer"></span><span id="fs">${s.font}px</span></div><input class="range" type="range" min="14" max="30" value="${s.font}" id="font"></div>
      </div>
      <div class="section card stack">
        <b>Read-aloud voice</b>
        ${tts.supported ? `<select class="input" id="voice"><option value="">Automatic (best available)</option>${vs.map(v => `<option ${v.name === s.voice ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select>
        <div><div class="row"><b>Speed</b><span class="spacer"></span><span id="rt">${s.rate}×</span></div><input class="range" type="range" min="0.6" max="1.8" step="0.05" value="${s.rate}" id="rate"></div>
        <button class="btn" id="test">🔊 Test voice</button>
        <p class="small muted" style="margin:0">Voices come free with your device. On iPhone, add higher-quality voices in Settings → Accessibility → Spoken Content → Voices.</p>`
        : '<p class="muted">Your browser doesn\'t support read-aloud.</p>'}
        <label class="row"><b style="flex:1">Continue into the next chapter</b><span class="toggle"><input type="checkbox" id="autoNext" ${s.autoNext ? 'checked' : ''}><span></span></span></label>
        <label class="row"><b style="flex:1">Sound effects & vibration</b><span class="toggle"><input type="checkbox" id="sounds" ${s.sounds ? 'checked' : ''}><span></span></span></label>
      </div>
      <div class="section card stack">
        <b>Install as an app</b>
        <p class="small muted" style="margin:0">iPhone: tap Share → “Add to Home Screen”. Android: tap ⋮ → “Install app”. It works offline for anything you've opened.</p>
      </div>
      <div class="section card stack">
        <b>Your data</b>
        <button class="btn" id="backup">⬇ Download backup file</button>
        <label class="btn" style="position:relative">⬆ Restore from file<input type="file" accept="application/json" id="restore" style="position:absolute;inset:0;opacity:0"></label>
        <button class="btn" id="reset" style="color:var(--bad)">Erase everything on this device</button>
      </div>
      <p class="small muted center" style="margin-top:22px">Bible texts are public domain (BSB, KJV, WEB-family, and others) or freely licensed. Lost books are public-domain translations. Radio by Radio Browser.</p>`;
    const q = x => el.querySelector(x);
    q('#tr').onchange = e => { s.tr = e.target.value; explore().trs[s.tr] = 1; save(); toast('Translation updated'); SUB.settings(ctx); };
    el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { s.theme = b.dataset.t; save(); applySettings(); el.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('active', x === b)); });
    q('#font').oninput = e => { s.font = +e.target.value; q('#fs').textContent = s.font + 'px'; applySettings(); save(); };
    if (tts.supported) {
      q('#voice').onchange = e => { s.voice = e.target.value; save(); };
      q('#rate').oninput = e => { s.rate = +e.target.value; q('#rt').textContent = s.rate + '×'; save(); };
      q('#test').onclick = () => tts.play([{ id: 1, text: 'The Lord is my shepherd; I shall not want.' }], { lang: t.lang === 'en' ? 'en' : t.lang, label: 'Voice test' });
    }
    q('#autoNext').onchange = e => { s.autoNext = e.target.checked; save(); };
    q('#sounds').onchange = e => { s.sounds = e.target.checked; save(); };
    q('#backup').onclick = () => sync.downloadFile();
    q('#restore').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { mergeState(JSON.parse(await f.text())); explore().synced++; save(); toast('Backup restored'); }
      catch { toast('That file couldn\'t be read'); }
    };
    q('#reset').onclick = () => { if (confirm('Erase all highlights, notes, progress and achievements on this device? This can\'t be undone.')) { replaceState({}); applySettings(); toast('Everything erased'); location.hash = '#/'; } };
  },
  async sync({ el, setTitle }) {
    setTitle('Move to another device');
    const short = sync.shortCodesEnabled();
    el.innerHTML = `
      <div class="card stack">
        <div class="eyebrow">Step 1 · On this device</div>
        <b>Create your transfer code</b>
        <p class="small muted" style="margin:0">Your highlights, notes, progress, streak, XP, medals and saved music are packed into one code. Nothing is uploaded${short ? ' unless you choose a short code' : ''}.</p>
        <button class="btn primary" id="make">Create transfer code</button>
        <div id="out"></div>
      </div>
      <div class="section card stack">
        <div class="eyebrow">Step 2 · On your other device</div>
        <b>Enter a transfer code</b>
        <textarea class="input" id="code" placeholder="${short ? 'Paste the long code or type the 6-letter code' : 'Paste the code (starts with LAMP1.)'}" style="min-height:90px"></textarea>
        <div class="chips"><button class="chip active" data-m="merge">Merge with this device</button><button class="chip" data-m="replace">Replace this device</button></div>
        <button class="btn primary" id="apply">Load my data</button>
      </div>`;
    let how = 'merge';
    el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { how = b.dataset.m; el.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('active', x === b)); });
    el.querySelector('#make').onclick = async () => {
      const out = el.querySelector('#out');
      const code = await sync.makeCode();
      out.innerHTML = `<div class="code-box">${esc(code)}</div>
        <div class="row" style="margin-top:10px"><button class="btn sm" id="cp">Copy</button><button class="btn sm" id="sh">Share</button><span class="spacer"></span><span class="small muted">${code.length.toLocaleString()} characters</span></div>
        ${short ? '<button class="btn block" id="shortBtn" style="margin-top:10px">Get a short 6-letter code instead</button>' : ''}`;
      out.querySelector('#cp').onclick = () => copy(code);
      out.querySelector('#sh').onclick = () => share({ title: 'My Lamp transfer code', text: code });
      const sb = out.querySelector('#shortBtn');
      if (sb) sb.onclick = async () => {
        sb.disabled = true; sb.textContent = 'Creating…';
        try { const c = await sync.uploadShort(); sb.outerHTML = `<div class="short-code" style="margin-top:12px">${esc(c)}</div><p class="small muted center">Enter this on your other device within 30 days.</p>`; }
        catch (e) { sb.disabled = false; sb.textContent = 'Short code failed. Use the long code.'; }
      };
    };
    el.querySelector('#apply').onclick = async () => {
      const v = el.querySelector('#code').value.trim();
      if (!v) return toast('Paste a code first');
      try {
        const data = /^[A-Za-z0-9]{6}$/.test(v) && short ? await sync.downloadShort(v) : await sync.readCode(v);
        if (how === 'replace') replaceState(data); else mergeState(data);
        explore().synced++; save(); applySettings();
        toast('Your data is here! 🎉'); location.hash = '#/me';
      } catch (e) { toast(e.message || 'That code didn\'t work'); }
    };
  },
};

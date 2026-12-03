import { t as tx, lang as uiLang } from '../i18n.js';
import { esc, sheet } from '../ui.js';
import { state, save } from '../store.js';
import * as bible from '../bible.js';
import { explore } from '../achievements.js';
import { spotsStrip } from '../spots.js';

const GROUPS = { modern: 'Modern English', classic: 'Classic English', literal: 'Word-for-word', catholic: 'Catholic', jewish: 'Jewish', historic: 'Historic English', original: 'Original languages', world: 'Other languages' };

export function pickTranslation(onPick, { bookId, current } = {}) {
  const trs = bible.translations();
  const cur = current || state.settings.tr;
  const ul = uiLang();
  const row = t => {
    const has = !bookId || t.books[bookId];
    return `<button class="list-item tr-item" data-tr="${t.id}" ${has ? '' : 'disabled style="opacity:.4"'}>
      <div class="li-main"><div class="li-title">${esc(t.name)} ${t.id === cur ? `<span class="badge-new">${tx('tr.current', 'CURRENT')}</span>` : ''}</div>
      <div class="li-sub">${esc(t.short)} · ${esc(t.langName)}${t.langEn && t.langEn !== t.langName ? ' (' + esc(t.langEn) + ')' : ''} · ${esc(t.note)}${has ? '' : ' (not in this book)'}</div></div></button>`;
  };
  const mine = trs.filter(t => t.lang === ul && ul !== 'en');
  const english = trs.filter(t => t.lang === 'en' || t.group === 'original');
  const others = trs.filter(t => t.lang !== 'en' && t.group !== 'original' && t.lang !== ul);
  const byLang = {};
  others.forEach(t => (byLang[t.langEn || t.langName] ||= []).push(t));
  const langs = Object.keys(byLang).sort((x, y) => x.localeCompare(y));
  let out = `<h3>${tx('tr.choose', 'Choose a translation')}</h3>
    <p class="small muted" style="margin-top:-6px">${tx('tr.free', 'All are public domain or free to share.')} ${trs.length} ${tx('tr.count', 'translations')} · ${langs.length + 2} ${tx('tr.langs', 'languages')}</p>
    <input class="input" id="trq" type="search" placeholder="${tx('tr.search', 'Search by name or language…')}" autocomplete="off" style="margin-bottom:10px">
    <div id="trAll">`;
  if (mine.length) out += `<div class="book-group"><h3>${esc(mine[0].langName)}</h3></div><div class="list">${mine.map(row).join('')}</div>`;
  for (const g of Object.keys(GROUPS)) {
    const items = english.filter(t => t.group === g);
    if (items.length) out += `<div class="book-group"><h3>${tx('trg.' + g, GROUPS[g])}</h3></div><div class="list">${items.map(row).join('')}</div>`;
  }
  out += `<div class="book-group"><h3>🌍 ${tx('trg.world', 'Other languages')}</h3></div>` + langs.map(l => `<details class="tr-lang"><summary><b>${esc(l)}</b> <span class="muted small">${byLang[l].length}</span></summary><div class="list" data-lang="${esc(l)}"></div></details>`).join('');
  out += `</div><div id="trRes" class="list" hidden></div>`;
  const s = sheet(out);
  const wire = root => root.querySelectorAll('[data-tr]').forEach(b => b.onclick = () => { s.close(); onPick(b.dataset.tr); });
  wire(s.el);
  s.el.querySelectorAll('details.tr-lang').forEach(d => d.addEventListener('toggle', () => {
    const box = d.querySelector('[data-lang]'); if (d.open && !box.childElementCount) { box.innerHTML = byLang[box.dataset.lang].map(row).join(''); wire(box); }
  }));
  const res = s.el.querySelector('#trRes'), all = s.el.querySelector('#trAll');
  s.el.querySelector('#trq').oninput = e => {
    const q = e.target.value.trim().toLowerCase();
    if (q.length < 2) { res.hidden = true; all.hidden = false; return; }
    const hits = trs.filter(t => `${t.name} ${t.short} ${t.langName} ${t.langEn || ''} ${t.lang}`.toLowerCase().includes(q)).slice(0, 80);
    res.innerHTML = hits.length ? hits.map(row).join('') : `<div class="empty small">—</div>`; wire(res);
    res.hidden = false; all.hidden = true;
  };
}

function bookProgress(id, n) {
  let c = 0; for (let i = 1; i <= n; i++) if (state.read[`${id}.${i}`]) c++;
  return c / n;
}

export async function render(ctx) {
  const { el, setTitle, setActions, mode, params } = ctx;
  const t = bible.tr(state.settings.tr);

  if (mode === 'book') {
    const b = bible.book(params[0]);
    if (!b) { location.replace('#/read'); return; }
    const trId = bible.trFor(b.id);
    const n = bible.tr(trId).books[b.id];
    setTitle(b.name);
    el.innerHTML = `<p class="muted small" style="margin:0 2px 14px">${esc(bible.secName(b.section))} · ${n} ${tx('chs', 'chapters')} · ${esc(bible.tr(trId).short)}</p>
      ${await bible.introHtml(b.id, { open: true })}
      <div class="ch-grid section">${Array.from({ length: n }, (_, i) => `<a class="ch-btn row ${state.read[`${b.id}.${i + 1}`] ? 'read' : ''}" style="justify-content:center" href="#/read/${trId}/${b.id}/${i + 1}">${i + 1}</a>`).join('')}</div>
      <div id="bookAudio" class="section"></div>`;
    bookAudio(el.querySelector('#bookAudio'), b, n);
    return;
  }
  if (mode === 'xbook') {
    const x = bible.extra(params[0]);
    if (!x) { location.replace('#/lost'); return; }
    setTitle(x.name);
    el.innerHTML = `<div class="canon-note">${esc(x.blurb)}</div>
      <div class="section ch-grid">${Array.from({ length: x.chapters }, (_, i) => `<a class="ch-btn row ${state.read[`x:${x.id}.${i + 1}`] ? 'read' : ''}" style="justify-content:center" href="#/x/${x.id}/${i + 1}">${i + 1}</a>`).join('')}</div>`;
    return;
  }
  if (mode === 'lost') {
    setTitle(tx('lost'));
    const all = bible.extras();
    const sec = (title, coll, intro) => `<div class="section"><div class="section-head"><h2>${title}</h2></div><p class="small muted" style="margin:-4px 2px 10px">${intro}</p><div class="list">` +
      all.filter(x => x.collection === coll).map(x => `<a class="list-item" href="#/xbook/${x.id}"><div class="li-main"><div class="li-title">${esc(x.name)}</div><div class="li-sub">${esc(x.blurb)}</div></div><span class="chev">›</span></a>`).join('') + '</div></div>';
    el.innerHTML = `<div class="canon-note">${tx('lost.intro', 'These writings are not part of the Bible for most churches, but they were widely read by ancient Jews and early Christians, and some are scripture in the Ethiopian church. They are here so you can explore them for yourself. All are public-domain translations, mostly from the early 1900s.')}</div>` +
      sec(tx('lost.pseud', 'Pseudepigrapha'), 'pseud', tx('lost.pseudsub', 'Jewish writings from roughly 300 BC–AD 100, many written in the names of ancient heroes.')) +
      sec(tx('lost.twelve', 'Testaments of the Twelve Patriarchs'), 'twelve', tx('lost.twelvesub', 'Deathbed speeches attributed to the twelve sons of Jacob.')) +
      sec(tx('lost.church', 'Early Church Writings'), 'church', tx('lost.churchsub', 'Written by Christians in the first two centuries. Some were read aloud in churches alongside scripture.'));
    return;
  }

  // ----- default: library -----
  setTitle(tx('tab.bible'));
  setActions(`<a class="icon-btn" href="#/search" aria-label="${tx('search')}">⌕</a>`);
  const canon = state.settings.canon || 'protestant';
  const byOrder = state.settings.bookOrder === 'bible';
  const groups = byOrder ? bible.canonOrder(canon) : bible.canonGroups(canon);
  const trId = state.settings.tr;
  el.innerHTML = `
    <div class="row" style="margin-bottom:12px">
      <button class="tr-pill" id="trPick">📖 ${esc(t.short)} ▾</button>
      <span class="small muted" style="flex:1">${esc(t.name)}</span>
    </div>
    ${state.last ? `<a class="continue-card pop" href="${state.last.x ? `#/x/${state.last.x}/${state.last.ch}${state.last.v ? '?v=' + state.last.v : ''}` : `#/read/${state.last.tr}/${state.last.book}/${state.last.ch}${state.last.v ? '?v=' + state.last.v : ''}`}">
      <span class="cc-icon">📖</span><span style="flex:1"><span class="eyebrow">${esc(tx('continueAt'))}</span><br><b>${esc(state.last.x ? (bible.extra(state.last.x)?.name || '') : bible.bookName(state.last.book))} ${state.last.ch}${state.last.v ? ':' + state.last.v : ''}</b></span><span class="chev">›</span></a>` : ''}
    ${spotsStrip()}
    <div class="lib-shortcuts">
      <a class="lib-sc" href="#/explore/enoch">📕 ${esc(bible.extra('1-enoch')?.name || 'Enoch')}</a>
      <a class="lib-sc" href="#/lost">🗝️ ${tx('lib.lostshort', 'Lost Books')}</a>
      <a class="lib-sc" href="#/me/progress">📊 ${tx('lib.progress', 'Progress')}</a>
      <a class="lib-sc" href="#/search">🔍 ${esc(tx('search'))}</a>
    </div>
    <div class="chips" id="canons">${Object.entries(bible.CANONS).map(([k, c]) => `<button class="chip ${k === canon ? 'active' : ''}" data-canon="${k}">${esc(bible.canonName(k))}</button>`).join('')}</div>
    <div class="canon-note">${esc(bible.canonNote(canon))}</div>
    <div class="seg" id="order" role="group"><button class="${byOrder ? '' : 'on'}" data-order="cat">${tx('lib.bycat', 'By category')}</button><button class="${byOrder ? 'on' : ''}" data-order="bible">${tx('m.bibleorder', 'Bible order')}</button></div>
    ${groups.map(g => `<div class="book-group"><h3>${esc(g.title)}</h3><div class="book-grid ${byOrder ? 'numbered' : ''}">${g.ids.map((id, i) => {
      const b = bible.book(id); if (!b) return '';
      const use = bible.trFor(id, trId);
      const n = bible.tr(use).books[id] || b.chapters;
      const p = bookProgress(id, n);
      return `<a class="book-btn" href="#/book/${id}">${byOrder ? `<span class="book-num">${i + 1}</span>` : ''}${esc(b.name)}<small>${n} ${tx('chs', 'ch.')}${use !== trId ? ' · ' + esc(bible.tr(use).short) : ''}</small>${p ? `<span class="bp" style="width:${p * 100}%"></span>` : ''}</a>`;
    }).join('')}</div></div>`).join('')}
    ${canon === 'ethiopian' ? `<div class="book-group"><h3>${tx('lib.ethiopian', 'Ethiopian canon: Enoch & Jubilees')}</h3><div class="book-grid">
      <a class="book-btn" href="#/xbook/1-enoch">${esc(bible.extra('1-enoch')?.name || '1 Enoch')}<small>108 ${tx('chs', 'ch.')} · ${tx('lib.lostshort', 'Lost Books')}</small></a>
      <a class="book-btn" href="#/xbook/book-of-jubilees">${esc(bible.extra('book-of-jubilees')?.name || 'Jubilees')}<small>50 ${tx('chs', 'ch.')} · ${tx('lib.lostshort', 'Lost Books')}</small></a></div></div>` : ''}
    <div class="section">
      <a class="collection-card" href="#/lost">
        <div class="eyebrow">${tx('lib.beyond', 'Beyond the canon')}</div>
        <div class="cc-title">🗝️ ${tx('lost')}</div>
        <div class="small muted">${tx('lib.lostsub', '1 Enoch, Jubilees, Jasher, the Testaments of the Twelve Patriarchs, the Didache, Shepherd of Hermas and more')} (${bible.extras().length}).</div>
      </a>
    </div>`;
  el.querySelector('#trPick').onclick = () => pickTranslation(id => { state.settings.tr = id; explore().trs[id] = 1; save(); render(ctx); });
  el.querySelectorAll('[data-canon]').forEach(b => b.onclick = () => { state.settings.canon = b.dataset.canon; save(); render(ctx); });
  el.querySelectorAll('[data-order]').forEach(b => b.onclick = () => { state.settings.bookOrder = b.dataset.order; save(); render(ctx); });
}

/** "Listen offline": save a whole book of narrated audio in one go, for trips and flights. */
async function bookAudio(box, b, n) {
  const N = await import('../narrators.js'), OA = await import('../offaudio.js');
  const ns = (await N.forChapter(b.id, 1)).filter(x => N.has(x, b.id, Math.min(n, 2)));
  if (!ns.length || !box) return;
  let cur = ns[0], busy = false, stop = false;
  const srcs = async () => {
    const out = [];
    for (let c = 1; c <= n; c++) { if (!N.has(cur, b.id, c)) continue; const a = await N.url(cur, b.id, c); if (a && !out.some(x => x.src === a.src)) out.push({ src: a.src, c }); }
    return out;
  };
  const draw = async () => {
    const list = await srcs(), have = list.filter(x => OA.has(x.src)).length;
    box.innerHTML = `<div class="card">
      <div class="row" style="gap:10px"><span style="font-size:26px">🎧</span><div style="flex:1;min-width:0"><b>${tx('ba.title', 'Listen offline')}</b>
        <div class="small muted">${esc(cur.name)} · ${esc(cur.reader)}</div></div></div>
      ${ns.length > 1 ? `<div class="chips" style="margin-top:10px">${ns.map(x => `<button class="chip sm-chip ${x.id === cur.id ? 'active' : ''}" data-n="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}
      <div class="pbar" style="margin-top:12px"><i style="width:${list.length ? (have / list.length * 100).toFixed(0) : 0}%"></i></div>
      <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><span class="small muted" id="baInfo">${tx('ba.have', '{n} of {total} saved').replace('{n}', have).replace('{total}', list.length)}</span><span class="spacer"></span>
        ${have < list.length ? `<button class="btn sm primary" id="baGo">⬇ ${tx('ba.save', 'Save this book')}</button>` : `<span class="small">✓ ${tx('ba.ready', 'Ready with no signal')}</span>`}
        ${have ? `<button class="btn sm" id="baDel">🗑 ${tx('ba.remove', 'Remove')}</button>` : ''}</div>
      <p class="tiny muted" style="margin:8px 0 0">${tx('ba.wifi', 'Audio files are large. Best on Wi-Fi.')}</p>
      <a class="btn block" style="margin-top:10px" href="#/drive?b=${b.id}">🚗 ${tx('dr.title', 'Driving mode')}</a></div>`;
    box.querySelectorAll('[data-n]').forEach(x => x.onclick = () => { if (busy) return; cur = ns.find(y => y.id === x.dataset.n); draw(); });
    box.querySelector('#baDel')?.addEventListener('click', async () => { if (!confirm(tx('ba.removeq', 'Remove this book’s saved audio from your device?'))) return; for (const x of list) if (OA.has(x.src)) await OA.remove(x.src); draw(); });
    const go = box.querySelector('#baGo');
    if (go) go.onclick = async () => {
      if (busy) { stop = true; return; }
      busy = true; stop = false; go.textContent = '■ ' + tx('ba.cancel', 'Stop');
      let done = have, failed = 0;
      for (const x of list) {
        if (stop) break;
        if (OA.has(x.src)) continue;
        try { await OA.add(x.src, `${bible.bookName(b.id)} ${x.c}`); done++; } catch { failed++; }
        const info = box.querySelector('#baInfo'); if (info) info.textContent = tx('ba.have', '{n} of {total} saved').replace('{n}', done).replace('{total}', list.length);
        const bar = box.querySelector('.pbar i'); if (bar) bar.style.width = (done / list.length * 100).toFixed(0) + '%';
      }
      busy = false;
      if (failed) (await import('../ui.js')).toast(tx('oa.fail', 'Couldn’t save this one. Try again with a connection.'));
      draw();
    };
  };
  draw();
}

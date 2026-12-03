import { t as tx, content } from '../i18n.js';
import { esc, verseHtml } from '../ui.js';
import { state } from '../store.js';
import * as bible from '../bible.js';

const SCOPES = () => ({ all: tx('q.all', "Whole Bible"), ot: tx('x.ot', 'Old Testament'), nt: tx('x.nt', 'New Testament'), gospels: tx('sec.gospels', 'Gospels') });
const NT_SECS = ['gospels', 'acts', 'paul', 'general', 'prophecy'];
let token = 0;

export async function render(ctx) {
  const { el, setTitle, query } = ctx;
  setTitle(tx('search'));
  const trId = state.settings.tr;
  const scope = query.s || 'all';
  el.innerHTML = `
    <form id="f" class="row"><input class="input" id="q" type="search" placeholder="${tx('q.ph', "Search words, e.g. “peace”, “good shepherd”")}" value="${esc(query.q || '')}" autocomplete="off"><button class="btn primary">${tx('q.go', "Go")}</button></form>
    <div class="chips" style="margin-top:10px">${Object.entries(SCOPES()).map(([k, v]) => `<a class="chip ${k === scope ? 'active' : ''}" href="#/search?q=${encodeURIComponent(query.q || '')}&s=${k}">${v}</a>`).join('')}</div>
    <p class="small muted" id="status">${tx('q.intro', 'Searching the {tr}. Tip: try a reference like “{ref}”.').replace('{tr}', esc(bible.tr(trId).name)).replace('{ref}', esc(bible.bookName('JHN')) + ' 3:16')}</p>
    <div id="topic"></div>
    <div class="list" id="res" hidden></div>`;
  const input = el.querySelector('#q');
  el.querySelector('#f').onsubmit = e => { e.preventDefault(); location.hash = `#/search?q=${encodeURIComponent(input.value.trim())}&s=${scope}`; };
  if (!query.q) {
    setTimeout(() => input.focus(), 50);
    const all = await topics();
    el.querySelector('#topic').innerHTML = `<div class="section-head" style="margin-top:14px"><h2>🧭 ${tx('ts.browse', 'Browse by topic')}</h2></div>
      <div class="chips topic-chips">${all.filter(x => !x.hard).map(x => `<a class="chip" href="#/search?q=${encodeURIComponent(x.title)}">${x.icon} ${esc(x.title)}</a>`).join('')}</div>`;
    return;
  }

  // Reference jump: "john 3:16", "1 cor 13", "ps 23"
  const ref = parseHumanRef(query.q);
  if (ref) { location.replace(bible.readerUrl(ref, bible.trFor(ref.book, trId))); return; }

  const my = ++token;
  const tp = findTopic(await topics(), query.q);
  if (tp) showTopic(el.querySelector('#topic'), tp, trId);
  const terms = query.q.toLowerCase().split(/\s+/).filter(Boolean);
  const phrase = query.q.toLowerCase().replace(/[“”"]/g, '');
  const t = bible.tr(trId);
  let ids = bible.books().filter(b => t.books[b.id]);
  if (scope === 'ot') ids = ids.filter(b => !NT_SECS.includes(b.section) && !['deutero', 'orthodox'].includes(b.section));
  if (scope === 'nt') ids = ids.filter(b => NT_SECS.includes(b.section));
  if (scope === 'gospels') ids = ids.filter(b => b.section === 'gospels');
  const status = el.querySelector('#status'), res = el.querySelector('#res');
  const results = [];
  const re = new RegExp('(' + terms.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
  for (const [i, b] of ids.entries()) {
    if (my !== token) return;
    status.textContent = tx('q.searching', "Searching {book}…").replace('{book}', b.name) + ` (${i + 1}/${ids.length})`;
    let data; try { data = await bible.bookData(trId, b.id); } catch { continue; }
    data.forEach((chap, ci) => chap.forEach((v, vi) => {
      if (!v) return;
      const low = v.toLowerCase().replace(/[{}]/g, '');
      if (low.includes(phrase) || terms.every(x => low.includes(x))) results.push({ b, c: ci + 1, v: vi + 1, text: v, exact: low.includes(phrase) });
    }));
    if (results.length > 500) break;
  }
  if (my !== token) return;
  results.sort((a, b) => (b.exact - a.exact));
  status.textContent = results.length ? tx('q.found', "{n} verses found").replace('{n}', results.length > 500 ? '500+' : results.length) : tx('q.none', "No verses found. Try fewer or different words.");
  res.hidden = !results.length;
  res.innerHTML = results.slice(0, 300).map(r => `<a class="search-result" href="#/read/${trId}/${r.b.id}/${r.c}?v=${r.v}">
    <div class="sr-ref">${esc(r.b.name)} ${r.c}:${r.v}</div><div class="sr-text">${verseHtml(r.text).replace(re, '<mark>$1</mark>')}</div></a>`).join('');
}

// ---------- topics: "anxiety", "forgiveness", "amor"… → the best verses on it ----------
const fold = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
let _topics = null;
async function topics() {
  // Your language first, with the English names as extra keywords so "forgiveness" works everywhere.
  const en = fetch('data/topics.json').then(r => r.json()).then(d => Object.fromEntries(d.topics.map(x => [x.id, x.title + ',' + x.alt]))).catch(() => ({}));
  _topics ||= Promise.all([content('topics').catch(() => ({ topics: [] })), import('./pray.js').then(m => m.prayers()).catch(() => ({ topics: [] })), en])
    .then(([a, b, e]) => [...a.topics.map(x => ({ ...x, alt: `${x.alt || ''},${e[x.id] || ''}` })), ...b.topics.map(x => ({ ...x, alt: '', hard: true }))]);
  return _topics;
}
function findTopic(list, q) {
  const f = fold(q), cjk = /[\u3040-\u9fff\uac00-\ud7af]/.test(f), min = cjk ? 2 : 3;
  if (f.length < min) return null;
  let best = null, score = 0;
  for (const x of list) {
    const names = [x.title, ...String(x.alt || '').split(',')].map(fold).filter(Boolean);
    for (const n of names) {
      const sc = n === f ? 3 : n.split(' ').includes(f) || (f.length >= min + 1 && n.startsWith(f)) ? 2 : f.length >= min + 2 && n.includes(f) ? 1 : 0;
      if (sc > score) { score = sc; best = x; }
    }
  }
  return best;
}
async function showTopic(box, tp, trId) {
  const rows = await Promise.all(tp.refs.slice(0, 10).map(async r => {
    try { const { tr, verses } = await bible.passage(r, trId); return `<a class="search-result" href="${bible.readerUrl(r, tr)}"><div class="sr-ref">${esc(bible.refLabel(r))}</div><div class="sr-text">${verseHtml(verses.map(v => v.text).join(' '))}</div></a>`; }
    catch { return ''; }
  }));
  box.innerHTML = `<div class="card topic-card section"><div class="eyebrow">🧭 ${tx('ts.topic', 'Topic')}</div><h3 class="h" style="margin:4px 0 8px">${tp.icon || ''} ${esc(tp.title)}</h3>
    <div class="list">${rows.join('')}</div>
    ${tp.hard ? `<a class="btn sm block" style="margin-top:10px" href="#/pray/${tp.id}">🙏 ${tx('ts.pray', 'Scripture and a prayer for this')} ›</a>` : ''}
    <p class="small muted" style="margin:10px 0 0">${tx('ts.below', 'Every verse with your search words is below.')}</p></div>`;
}

const ABBR = { gen: 'GEN', ge: 'GEN', exo: 'EXO', ex: 'EXO', lev: 'LEV', num: 'NUM', deu: 'DEU', deut: 'DEU', jos: 'JOS', josh: 'JOS', jdg: 'JDG', judg: 'JDG', judges: 'JDG', rut: 'RUT', ruth: 'RUT',
  '1sam': '1SA', '2sam': '2SA', '1sa': '1SA', '2sa': '2SA', '1ki': '1KI', '2ki': '2KI', '1kings': '1KI', '2kings': '2KI', '1chr': '1CH', '2chr': '2CH', '1ch': '1CH', '2ch': '2CH',
  ezr: 'EZR', ezra: 'EZR', neh: 'NEH', est: 'EST', esth: 'EST', job: 'JOB', ps: 'PSA', psa: 'PSA', psalm: 'PSA', psalms: 'PSA', pro: 'PRO', prov: 'PRO', ecc: 'ECC', eccl: 'ECC', song: 'SNG', sos: 'SNG', sng: 'SNG',
  isa: 'ISA', jer: 'JER', lam: 'LAM', eze: 'EZK', ezek: 'EZK', ezk: 'EZK', dan: 'DAN', hos: 'HOS', joel: 'JOL', jol: 'JOL', amos: 'AMO', amo: 'AMO', oba: 'OBA', obad: 'OBA', jon: 'JON', jonah: 'JON', mic: 'MIC', nah: 'NAM', nam: 'NAM', hab: 'HAB', zep: 'ZEP', zeph: 'ZEP', hag: 'HAG', zec: 'ZEC', zech: 'ZEC', mal: 'MAL',
  mat: 'MAT', matt: 'MAT', mt: 'MAT', mar: 'MRK', mk: 'MRK', mrk: 'MRK', luk: 'LUK', lk: 'LUK', jn: 'JHN', jhn: 'JHN', joh: 'JHN', act: 'ACT', acts: 'ACT', rom: 'ROM', '1cor': '1CO', '2cor': '2CO', '1co': '1CO', '2co': '2CO',
  gal: 'GAL', eph: 'EPH', phil: 'PHP', php: 'PHP', col: 'COL', '1th': '1TH', '2th': '2TH', '1thess': '1TH', '2thess': '2TH', '1tim': '1TI', '2tim': '2TI', '1ti': '1TI', '2ti': '2TI', tit: 'TIT', phm: 'PHM', philem: 'PHM',
  heb: 'HEB', jas: 'JAS', jam: 'JAS', '1pe': '1PE', '2pe': '2PE', '1pet': '1PE', '2pet': '2PE', '1jn': '1JN', '2jn': '2JN', '3jn': '3JN', '1john': '1JN', '2john': '2JN', '3john': '3JN', jud: 'JUD', jude: 'JUD', rev: 'REV', re: 'REV' };
export function parseHumanRef(q) {
  // "john 3:16", "1 cor 13", "ii kings 2", "Johano 3:16", "Иоанна 3", "约翰福音3:16" …
  // an optional verse range at the end ("3:16-18"); parsed off first so the rest stays as before
  let v2 = null;
  const rg = q.trim().match(/^(.*?\d+\s*[:.,]\s*\d+)\s*[-–—]\s*(\d+)$/);
  if (rg) { q = rg[1]; v2 = +rg[2]; }
  const m = q.trim().toLowerCase().match(/^(?:([1-3]|i{1,3})(\s*))?(\p{L}[\p{L}\p{M}\s.'’-]*?)\.?\s*(\d+)(?:\s*[:.,]\s*(\d+))?$/u);
  if (!m) return null;
  const [, pre, gap, rest, ch, v] = m;
  // A roman numeral only counts when it stands apart ("ii kings"); "isa" is Isaiah, not 1 Samuel.
  let num = pre;
  if (pre && /^i+$/.test(pre)) num = gap ? String(pre.length) : null;
  const key = (num || '') + (pre && !num ? pre : '') + rest.replace(/[\s.'’-]+/g, '');
  const norm = n => n.toLowerCase().replace(/[\s.'’-]+/g, '');
  let id = ABBR[key];
  if (!id) {
    const all = bible.books();
    const hit = (f) => all.find(b => f(norm(b.name)) || (b.en && f(norm(b.en))));
    id = (hit(n => n === key) || (key.length >= 2 && hit(n => n.startsWith(key))))?.id;
  }
  if (!id) return null;
  return { book: id, ch: +ch, v1: v ? +v : null, v2: v && v2 > +v ? v2 : null };
}

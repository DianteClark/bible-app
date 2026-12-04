// Bible data access: translations, books, chapters, references, canons.
import { getJSON } from './ui.js';
import { state } from './store.js';
import { overlay, bookNameTx, loadPack, t } from './i18n.js';

let _trs = null, _books = null, _extra = null;
export async function init() {
  await loadPack();
  [_trs, _books, _extra] = await Promise.all([
    getJSON('data/translations.json'), getJSON('data/books.json'), getJSON('data/extra.json').then(d => overlay('extra', d)),
  ]);
  _books.forEach(b => { b.en ||= b.name; const n = bookNameTx(b.id); if (n) b.name = n; }); // keep the English name so English references still work
}
export const translations = () => _trs;
export const books = () => _books;
export const extras = () => _extra;
export const tr = id => _trs.find(t => t.id === id) || _trs[0];
export const book = id => _books.find(b => b.id === id);
export const extra = id => _extra.find(b => b.id === id);
export const bookName = id => bookNameTx(id) || book(id)?.name || id;

/** Pick the best translation that actually contains a book. */
export function trFor(bookId, preferred = state.settings.tr) {
  const p = tr(preferred);
  if (p && p.books[bookId]) return p.id;
  for (const id of ['BSB', 'KJV', 'DRC', 'CPDV', 'SYN', 'SV1917', 'WYC']) if (tr(id)?.books[bookId]) return id;
  return _trs.find(t => t.books[bookId])?.id || 'BSB';
}

const gzCache = new Map();
/** Books of the larger eBible collection are stored gzip-compressed to keep the site small. */
async function gzJSON(url) {
  if (gzCache.has(url)) return gzCache.get(url);
  const p = (async () => {
    const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url);
    const buf = new Uint8Array(await r.arrayBuffer());
    if (buf[0] === 0x1f && buf[1] === 0x8b) {
      const ds = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
      return JSON.parse(await new Response(ds).text());
    }
    return JSON.parse(new TextDecoder().decode(buf)); // server already decompressed it
  })();
  gzCache.set(url, p); p.catch(() => gzCache.delete(url));
  return p;
}
export async function bookData(trId, bookId) {
  const t = tr(trId);
  return t?.gz ? gzJSON(`data/bible/${trId}/${bookId}.json.gz`) : getJSON(`data/bible/${trId}/${bookId}.json`);
}
export async function chapter(trId, bookId, ch) {
  const data = await bookData(trId, bookId);
  return data[ch - 1] || [];
}
export async function extraChapter(slug, ch) {
  const data = await getJSON(`data/extra/${slug}.json`);
  return data[ch - 1] || [];
}

/** Parse "JHN.3.16" / "JHN.3.16-18" / "PSA.23" into an object. */
export function parseRef(ref) {
  const [b, c, v] = ref.split('.');
  let v1 = null, v2 = null;
  if (v) { const [a, z] = v.split('-'); v1 = +a; v2 = z ? +z : +a; }
  return { book: b, ch: +c, v1, v2 };
}
export function refLabel(ref) {
  const r = typeof ref === 'string' ? parseRef(ref) : ref;
  const name = bookName(r.book);
  if (!r.v1) return `${name} ${r.ch}`;
  return `${name} ${r.ch}:${r.v1}${r.v2 && r.v2 !== r.v1 ? '–' + r.v2 : ''}`;
}
/** Fetch the verse text for a reference in a translation (falls back if missing). */
const PS_HEAD = /^([^.]{1,80}\.)\s+/, PS_KW = /psalm|song|maskil|miktam|prayer|choirmaster|chief musician|sons of korah|david|asaph|alamoth|sheminith|shiggaion|according to|stringed|flutes|tune/i;
export function stripPsalmTitle(text) {
  for (let m; (m = PS_HEAD.exec(text)) && PS_KW.test(m[1]);) text = text.slice(m[0].length);
  return text;
}

export async function passage(ref, trId = state.settings.tr) {
  const r = typeof ref === 'string' ? parseRef(ref) : ref;
  const use = trFor(r.book, trId);
  const verses = await chapter(use, r.book, r.ch);
  const from = r.v1 || 1, to = r.v2 || verses.length;
  const out = [];
  for (let v = from; v <= to; v++) if (verses[v - 1]) out.push({ v, text: verses[v - 1] });
  // English editions fold a psalm's title ("A Psalm of David.") into verse 1. When quoting a verse on its own
  // (a card, the verse of the day, a promise) the title reads as if it were part of the verse, so drop it.
  if (r.book === 'PSA' && r.v1 === 1 && out[0] && /^en/.test(tr(use)?.lang || '')) out[0] = { v: 1, text: stripPsalmTitle(out[0].text) };
  return { tr: use, verses: out };
}

export function readerUrl(ref, trId) {
  const r = typeof ref === 'string' ? parseRef(ref) : ref;
  // A range (e.g. a plan's reading, JHN.1.1-14) also passes its end, so the reader can show the whole passage.
  return `#/read/${trId || trFor(r.book)}/${r.book}/${r.ch}${r.v1 ? '?v=' + r.v1 + (r.v2 && r.v2 > r.v1 ? '&to=' + r.v2 : '') : ''}`;
}

export const secName = k => t('sec.' + k, SECTIONS[k]);
export const canonName = k => t('canon.' + k, CANONS[k].name);
export const canonNote = k => t('canonNote.' + k, CANONS[k].note);
export const SECTIONS = {
  law: 'The Law', history: 'History', poetry: 'Poetry & Wisdom', major: 'Major Prophets', minor: 'Minor Prophets',
  gospels: 'Gospels', acts: 'Church History', paul: "Paul's Letters", general: 'General Letters', prophecy: 'Prophecy',
  deutero: 'Deuterocanon / Apocrypha', orthodox: 'Orthodox & Other Traditions',
};
const OT = ['law', 'history', 'poetry', 'major', 'minor'];
const NT = ['gospels', 'acts', 'paul', 'general', 'prophecy'];
const CATHOLIC = ['TOB', 'JDT', 'ESG', 'WIS', 'SIR', 'BAR', 'LJE', 'S3Y', 'SUS', 'BEL', '1MA', '2MA'];
const ORTHODOX_EXTRA = ['1ES', '2ES', 'MAN', 'PS2', '3MA', '4MA'];
export const TANAKH = [
  ['Torah — The Law', ['GEN', 'EXO', 'LEV', 'NUM', 'DEU']],
  ["Nevi'im — The Prophets", ['JOS', 'JDG', '1SA', '2SA', '1KI', '2KI', 'ISA', 'JER', 'EZK', 'HOS', 'JOL', 'AMO', 'OBA', 'JON', 'MIC', 'NAM', 'HAB', 'ZEP', 'HAG', 'ZEC', 'MAL']],
  ['Ketuvim — The Writings', ['PSA', 'PRO', 'JOB', 'SNG', 'RUT', 'LAM', 'ECC', 'EST', 'DAN', 'EZR', 'NEH', '1CH', '2CH']],
];
export const CANONS = {
  protestant: { name: 'Protestant', count: 66, note: 'The 66 books used by most Protestant churches: 39 Old Testament, 27 New Testament.' },
  catholic: { name: 'Catholic', count: 73, note: 'Adds 7 deuterocanonical books (Tobit, Judith, Wisdom, Sirach, Baruch, 1–2 Maccabees) plus longer Esther and Daniel. Best read in the Douay-Rheims or CPDV.' },
  orthodox: { name: 'Orthodox', count: 79, note: 'Eastern Orthodox Bibles also include 1 Esdras, the Prayer of Manasseh, Psalm 151 and 3 Maccabees (with 4 Maccabees in an appendix). Best read in the KJV (Apocrypha) or Russian Synodal.' },
  jewish: { name: 'Jewish (Tanakh)', count: 24, note: 'The Hebrew Bible: the same text as the Protestant Old Testament, arranged as Torah, Prophets and Writings (counted as 24 books). Try the JPS 1917 or the Hebrew WLC.' },
  ethiopian: { name: 'Ethiopian', count: 81, note: 'The Ethiopian Orthodox Tewahedo Church has the largest canon, including 1 Enoch and Jubilees. Find them under Lost Books.' },
};
/** Returns [{ title, ids }] groups to show in the library for the chosen canon. */
export function canonGroups(canon) {
  if (canon === 'jewish') return TANAKH.map(([title, ids], i) => ({ title: t('tanakh.' + i, title), ids }));
  const groups = [];
  const add = (secs) => secs.forEach(s => groups.push({ title: secName(s), ids: _books.filter(b => b.section === s).map(b => b.id) }));
  add(OT);
  if (canon !== 'protestant') groups.push({ title: secName('deutero'), ids: CATHOLIC.filter(id => book(id)) });
  if (canon === 'orthodox' || canon === 'ethiopian') groups.push({ title: secName('orthodox'), ids: ORTHODOX_EXTRA.filter(id => book(id)) });
  add(NT);
  return groups;
}
// Where the extra books sit in Catholic / Orthodox Bibles: inserted right after the listed book.
const AFTER_CATHOLIC = { NEH: ['TOB', 'JDT'], EST: ['ESG', '1MA', '2MA'], SNG: ['WIS', 'SIR'], LAM: ['BAR', 'LJE'], DAN: ['S3Y', 'SUS', 'BEL'] };
const AFTER_ORTHODOX = { '2CH': ['MAN', '1ES'], PSA: ['PS2'], '2MA': ['3MA', '4MA'], MAL: ['2ES'] };
/** The books in the order they appear in a printed Bible of this tradition, as Old/New Testament lists. */
export function canonOrder(canon) {
  if (canon === 'jewish') return [{ title: canonName('jewish'), ids: TANAKH.flatMap(([, ids]) => ids) }];
  const extra = canon === 'protestant' ? {} : canon === 'catholic' ? AFTER_CATHOLIC : { ...AFTER_CATHOLIC, ...AFTER_ORTHODOX, EST: ['ESG', '1MA', '2MA'] };
  const ot = [];
  for (const b of _books.filter(b => OT.includes(b.section))) { ot.push(b.id); for (const id of extra[b.id] || []) if (book(id)) ot.push(id); }
  return [{ title: t('x.ot', 'Old Testament'), ids: ot }, { title: t('x.nt', 'New Testament'), ids: _books.filter(b => NT.includes(b.section)).map(b => b.id) }];
}
export const PROTESTANT_IDS = () => _books.filter(b => [...OT, ...NT].includes(b.section)).map(b => b.id);
export function nextChapter(bookId, ch, trId) {
  const t = tr(trId), n = t.books[bookId] || book(bookId).chapters;
  if (ch < n) return { book: bookId, ch: ch + 1 };
  const order = _books.map(b => b.id).filter(id => t.books[id]);
  const i = order.indexOf(bookId);
  return i >= 0 && i + 1 < order.length ? { book: order[i + 1], ch: 1 } : null;
}
export function prevChapter(bookId, ch, trId) {
  if (ch > 1) return { book: bookId, ch: ch - 1 };
  const t = tr(trId);
  const order = _books.map(b => b.id).filter(id => t.books[id]);
  const i = order.indexOf(bookId);
  return i > 0 ? { book: order[i - 1], ch: t.books[order[i - 1]] } : null;
}

// Cross-references (OpenBible.info, CC BY), one small file per book, top-voted first.
const _xr = {};
export async function xrefs(bookId, ch, vs) {
  _xr[bookId] ||= fetch(`data/xref/${bookId}.json`).then(r => r.ok ? r.json() : {}).catch(() => ({}));
  const m = await _xr[bookId];
  const lists = vs.map(v => m[`${ch}.${v}`] || []);
  const out = [];
  for (let i = 0; i < 8; i++) for (const l of lists) if (l[i] && !out.includes(l[i])) out.push(l[i]);
  return out;
}

// Book introductions (who wrote it, when, what it's about, a key verse).
let _intros = null;
export async function intro(bookId) {
  _intros ||= import('./i18n.js').then(m => m.content('intros')).then(d => Object.fromEntries(d.books.map(b => [b.id, b]))).catch(() => ({}));
  return (await _intros)[bookId] || null;
}
/** A compact "About this book" card; `open` shows it expanded. */
export async function introHtml(bookId, { open = false } = {}) {
  const b = await intro(bookId); if (!b) return '';
  const { esc } = await import('./ui.js');
  const { t, contentLang } = await import('./i18n.js');
  return `<details class="card book-intro" ${open ? 'open' : ''}><summary><b>📘 ${t('bi.about', 'About this book')}</b></summary>
    <p data-tx lang="${contentLang()}">${esc(b.about)}</p>
    <div class="bi-meta small"><div><span class="muted">${t('bi.who', 'Written by')}</span> <span data-tx lang="${contentLang()}">${esc(b.who)}</span></div><div><span class="muted">${t('bi.when', 'When')}</span> <span data-tx lang="${contentLang()}">${esc(b.when)}</span></div>
    <div><span class="muted">${t('bi.key', 'Key verse')}</span> <a href="${readerUrl(b.key)}">${esc(refLabel(b.key))}</a></div></div></details>`;
}

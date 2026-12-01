// Study Bible: Matthew Henry's Concise Commentary (public domain) for every chapter,
// and Easton's Bible Dictionary (1897, public domain) for the people and places in it.
import { t, lang } from './i18n.js';
import { esc, sheet } from './ui.js';
import * as bible from './bible.js';

const cache = {};
const load = (url) => (cache[url] ||= fetch(url).then(r => r.ok ? r.json() : null).catch(() => { delete cache[url]; return null; }));

export const commentary = (bookId) => load(`data/mhcc/${bookId}.json`);
const chapterTerms = (bookId) => load(`data/dict/ch_${bookId}.json`);
const letter = (L) => load(`data/dict/${L}.json`);
export const terms = () => load('data/dict/terms.json');
const maps = () => load('data/maps.json');

const enOnly = () => lang() === 'en' ? '' : `<p class="tiny muted sb-en">🌐 ${t('sb.english', 'This study material is only available in English.')}</p>`;

/** Turn "[[JHN.3.16|John 3:16]]" markers into reader links. */
export function richText(s = '') {
  return esc(s).replace(/\[\[([1-3A-Z]{3}\.\d+(?:\.\d+(?:-\d+)?)?)\|([^\]]*)\]\]/g, (_, ref, label) => {
    try { return `<a class="sb-ref" href="${bible.readerUrl(ref)}">${label}</a>`; } catch { return label; }
  });
}

const inRange = (rng, v) => {
  if (!rng) return true;
  return rng.split(',').some(p => { const [a, b] = p.split('-').map(Number); return v >= a && v <= (b || a); });
};
const startOf = (rng) => parseInt(rng, 10) || 0;

/** The commentary sections that cover a verse (or the closest one before it). */
export async function forVerse(bookId, ch, v) {
  const c = (await commentary(bookId))?.ch?.[ch];
  if (!c?.sec?.length) return [];
  const hit = c.sec.filter(s => inRange(s.v, v));
  if (hit.length) return hit;
  const before = c.sec.filter(s => startOf(s.v) <= v);
  return [before[before.length - 1] || c.sec[0]];
}

const secHtml = (bookId, ch, s) => `<div class="sb-sec">${s.v ? `<a class="sb-v" href="${bible.readerUrl(`${bookId}.${ch}.${startOf(s.v)}`)}">${esc(bible.bookName(bookId))} ${ch}:${esc(s.v.replace('-', '–'))}</a>` : ''}<p>${richText(s.t)}</p></div>`;
const MH = () => `<p class="tiny muted">${t('sb.mhsrc', "Matthew Henry's Concise Commentary (1706), public domain.")}</p>`;

/** The collapsible "Study this chapter" card shown under the text. */
export async function chapterHtml(bookId, ch) {
  const [com, names] = await Promise.all([commentary(bookId), chapterTerms(bookId)]);
  const c = com?.ch?.[ch];
  const list = names?.[ch] || [];
  if (!c?.sec?.length && !list.length) return '';
  const intro = ch === 1 && com?.intro ? `<details class="sb-sub"><summary>${t('sb.bookintro', 'Introduction to the book')}</summary><p>${richText(com.intro)}</p></details>` : '';
  const outline = c?.outline?.length ? `<ol class="sb-outline">${c.outline.map(([title, rng]) => `<li><a href="${bible.readerUrl(`${bookId}.${ch}.${startOf(rng)}`)}">${esc(title)}</a> <span class="muted tiny">${esc(rng.replace('-', '–'))}</span></li>`).join('')}</ol>` : '';
  const chips = list.length ? `<div class="sb-people"><b class="small">👥 ${t('sb.people', 'People & places')}</b>
    <div class="chips">${list.map(x => { const [shown, key] = x.split('='); return `<button class="chip sm-chip" data-term="${esc(key || shown)}">${esc(shown)}</button>`; }).join('')}</div></div>` : '';
  return `<details class="card study-card" translate="no" dir="ltr" lang="en">
    <summary><b>📚 ${t('sb.study', 'Study this chapter')}</b></summary>
    ${enOnly()}${chips}${intro}
    ${c?.sec?.length ? `<h4>${t('sb.commentary', 'Commentary')}</h4>${outline}${c.sec.map(s => secHtml(bookId, ch, s)).join('')}${MH()}` : ''}
  </details>`;
}

/** Wire the chips inside a rendered chapterHtml. */
export function wire(root) {
  root.querySelectorAll('[data-term]').forEach(b => b.onclick = () => openTerm(b.dataset.term));
}

/** Sheet with the commentary for the selected verse(s). */
export async function verseSheet(bookId, ch, v, label) {
  const s = sheet(`<h3>📚 ${t('sb.commentary', 'Commentary')} · ${esc(label)}</h3><div id="sbv"><div class="spinner"></div></div>`);
  const secs = await forVerse(bookId, ch, v);
  const box = s.el.querySelector('#sbv'); if (!box) return;
  box.setAttribute('lang', 'en'); box.setAttribute('dir', 'ltr');
  box.innerHTML = secs.length ? enOnly() + secs.map(x => secHtml(bookId, ch, x)).join('') + MH()
    : `<p class="muted">${t('sb.none', 'No commentary for this passage.')}</p>`;
}

export async function lookup(term) {
  const d = await letter(term[0].toUpperCase());
  return d?.[term] || null;
}

/** Places on the Maps journeys that match a dictionary term. */
async function mapLinks(term) {
  const m = await maps(); if (!m) return [];
  const rx = new RegExp(`(^|[^A-Za-z])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z]|$)`);
  const out = [];
  for (const j of m.journeys) {
    const i = j.stops.findIndex(s => s.name === term || rx.test(s.name));
    if (i >= 0) out.push({ id: j.id, i, icon: j.icon });
  }
  return out.slice(0, 4);
}

/** Dictionary sheet for one term. */
export async function openTerm(term) {
  const s = sheet(`<h3>📖 ${esc(term)}</h3><div id="dt"><div class="spinner"></div></div>`);
  const [defs, places, tr] = await Promise.all([lookup(term), mapLinks(term), import('./i18n.js').then(m => m.content('maps')).catch(() => null)]);
  const box = s.el.querySelector('#dt'); if (!box) return;
  const title = id => tr?.journeys?.find(j => j.id === id)?.title || id;
  box.innerHTML = defs ? `${enOnly()}<div lang="en" dir="ltr" class="sb-def">${defs.map(d => `<p>${richText(d)}</p>`).join('')}</div>
    ${places.length ? `<div class="chips" style="margin:8px 0">${places.map(p => `<a class="chip" href="#/maps/${p.id}?s=${p.i}">🗺️ ${esc(title(p.id))}</a>`).join('')}</div>` : ''}
    <p class="tiny muted">${t('sb.eastonsrc', "Easton's Bible Dictionary (1897), public domain.")}</p>`
    : `<p class="muted">${t('sb.noentry', 'No dictionary entry found.')}</p>`;
  box.querySelectorAll('a').forEach(a => a.addEventListener('click', () => s.close()));
}

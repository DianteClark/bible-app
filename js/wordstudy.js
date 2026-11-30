// Word study: original Hebrew/Greek words for a verse, with a brief lexicon.
// Data: STEPBible.org TAHOT/TAGNT & TBESH/TBESG, CC BY 4.0.
import { sheet, getJSON, esc } from './ui.js';
import * as bible from './bible.js';
import { t } from './i18n.js';
import * as tts from './tts.js';

async function lex(s) {
  if (!s) return null;
  const b = s[0] + Math.floor(+s.slice(1, 5) / 250);
  const d = await getJSON(`data/lex/${b}.json`).catch(() => ({}));
  const base = s.slice(0, 5);
  return d[s] || d[base] || d[base + 'G'] || d[base + 'A'] || Object.entries(d).find(([k]) => k.startsWith(base))?.[1] || null;
}

export async function open(book, ch, v) {
  const isOT = bible.PROTESTANT_IDS().indexOf(book) < 39;
  const s = sheet(`<h3>🔍 ${esc(bible.refLabel({ book, ch, v1: v }))} · ${isOT ? t('ws.heb', 'Hebrew') : t('ws.grk', 'Greek')}</h3>
    <div class="row" style="gap:6px;margin:-4px 0 10px"><button class="btn sm" id="pv">‹</button><button class="btn sm" id="nv">›</button><span class="spacer"></span><span class="small muted">${t('ws.tap', 'Tap a word to learn what it means')}</span></div>
    <div id="ws"><div class="spinner"></div></div><div id="wsd"></div>
    <p class="tiny muted" style="margin-top:14px">${t('ws.credit', 'Original-language data: STEPBible.org (CC BY 4.0).')}</p>`);
  s.el.querySelector('#pv').onclick = () => { if (v > 1) { s.close(); open(book, ch, v - 1); } };
  s.el.querySelector('#nv').onclick = () => { s.close(); open(book, ch, v + 1); };
  let ws;
  try { ws = (await getJSON(`data/words/${book}/${ch}.json`))[v]; } catch { }
  const box = s.el.querySelector('#ws');
  if (!ws) { box.innerHTML = `<p class="muted">${t('ws.none', 'No original-language words for this verse.')}</p>`; return; }
  box.innerHTML = `<div class="ws-words" dir="${isOT ? 'rtl' : 'ltr'}">${ws.map((w, i) => `<button class="ws-word ${w[3] ? '' : 'dim'}" data-i="${i}"><span class="ws-o" lang="${isOT ? 'he' : 'el'}">${esc(w[0])}</span><span class="ws-t">${esc(w[1])}</span><span class="ws-g">${esc(w[2])}</span></button>`).join('')}</div>`;
  const det = s.el.querySelector('#wsd');
  box.querySelectorAll('[data-i]').forEach(b => b.onclick = async () => {
    box.querySelectorAll('.ws-word').forEach(x => x.classList.toggle('sel', x === b));
    const w = ws[+b.dataset.i];
    det.innerHTML = '<div class="spinner"></div>';
    const e = await lex(w[3]);
    det.innerHTML = `<div class="card ws-detail">
      <div class="row"><span class="ws-big" lang="${isOT ? 'he' : 'el'}">${esc(e?.w || w[0])}</span><span class="spacer"></span><button class="btn sm" id="say">🔊</button></div>
      <div><b>${esc(e?.x || w[1])}</b> · <span class="muted">${esc(w[3] || '')}${e?.p ? ' · ' + esc(e.p.replace(/^[HG]:/, '')) : ''}</span></div>
      <div class="ws-gloss">“${esc(e?.g || w[2])}”</div>
      ${e?.d ? `<div class="ws-def">${esc(e.d).replace(/\n/g, '<br>')}</div>` : ''}
      ${w[3] ? `<a class="btn sm" style="margin-top:10px" href="#/word/${w[3].slice(0, 5)}" id="more">${t('ws.more', 'Where else is this word used?')}</a>` : ''}
    </div>`;
    det.querySelector('#more')?.addEventListener('click', () => s.close());
    det.querySelector('#say').onclick = () => tts.play([{ text: e?.w || w[0], lang: isOT ? 'he' : 'el' }]);
    det.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
}

/** Concordance page: every verse that uses a Strong's number. */
export async function render({ el, setTitle, params }) {
  const st = params[0];
  const e = await lex(st);
  setTitle(e ? `${e.w} · ${e.x}` : st);
  const conc = await getJSON(`data/conc/${st[0]}${Math.floor(+st.slice(1, 5) / 250)}.json`).catch(() => ({}));
  const refs = conc[st] || [];
  el.innerHTML = `<div class="card ws-detail"><span class="ws-big" lang="${st[0] === 'H' ? 'he' : 'el'}">${esc(e?.w || st)}</span>
    <div><b>${esc(e?.x || '')}</b> · <span class="muted">${st}</span></div><div class="ws-gloss">“${esc(e?.g || '')}”</div>
    ${e?.d ? `<details><summary class="small">${t('ws.def', 'Full definition')}</summary><div class="ws-def">${esc(e.d).replace(/\n/g, '<br>')}</div></details>` : ''}</div>
    <h3 class="h" style="margin-top:18px">${refs.length} ${t('ws.verses', 'verses use this word')}</h3>
    <div class="list" id="cl"></div><button class="btn block" id="moreb" hidden>${t('ws.loadmore', 'Load more')}</button>`;
  const cl = el.querySelector('#cl'), mb = el.querySelector('#moreb');
  let shown = 0;
  const more = async () => {
    const batch = refs.slice(shown, shown + 25); shown += batch.length;
    const rows = await Promise.all(batch.map(async r => { try { const p = await bible.passage(r); return [r, p]; } catch { return [r, null]; } }));
    cl.insertAdjacentHTML('beforeend', rows.map(([r, p]) => `<a class="search-result" href="${bible.readerUrl(r, p?.tr)}"><div class="sr-ref">${esc(bible.refLabel(r))}</div><div class="sr-text">${esc((p?.verses[0]?.text || '').replace(/[{}]/g, ''))}</div></a>`).join(''));
    mb.hidden = shown >= refs.length;
  };
  mb.onclick = more; more();
}

// Browse / search Easton's Bible Dictionary.
import { t, lang } from '../i18n.js';
import { esc } from '../ui.js';
import * as S from '../study.js';

export async function render({ el, setTitle, query }) {
  setTitle(t('sb.dict', 'Bible Dictionary'));
  const all = (await S.terms()) || [];
  el.innerHTML = `<p class="muted" style="margin-top:0">${t('sb.dictintro', 'Look up the people, places and ideas of the Bible. Tap a name while reading to open it here too.')}</p>
    ${lang() === 'en' ? '' : `<p class="tiny muted">🌐 ${t('sb.english', 'This study material is only available in English.')}</p>`}
    <input class="input" id="dq" type="search" placeholder="${t('sb.dictsearch', 'Search the dictionary')}" value="${esc(query.q || '')}" autocomplete="off">
    <div class="chips" id="dl" style="margin:10px 0">${'ABCDEFGHIJKLMNOPRSTUVWYZ'.split('').map(L => `<button class="chip sm-chip" data-l="${L}">${L}</button>`).join('')}</div>
    <div class="list" id="dr" lang="en" dir="ltr"></div>
    <p class="tiny muted" style="margin-top:12px">${t('sb.eastonsrc', "Easton's Bible Dictionary (1897), public domain.")}</p>`;
  const out = el.querySelector('#dr');
  const show = list => {
    out.innerHTML = list.slice(0, 200).map(x => `<button class="list-item" data-term="${esc(x)}"><span>📖</span><div class="li-main"><div class="li-title">${esc(x)}</div></div><span class="chev">›</span></button>`).join('')
      || `<p class="muted">${t('sb.noentry', 'No dictionary entry found.')}</p>`;
    out.querySelectorAll('[data-term]').forEach(b => b.onclick = () => S.openTerm(b.dataset.term));
  };
  const search = q => {
    q = q.trim().toLowerCase();
    if (!q) return show(all.filter(x => x[0] === 'A'));
    const starts = all.filter(x => x.toLowerCase().startsWith(q));
    const has = all.filter(x => !starts.includes(x) && x.toLowerCase().includes(q));
    show([...starts, ...has]);
  };
  const inp = el.querySelector('#dq');
  inp.oninput = () => search(inp.value);
  el.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { inp.value = ''; show(all.filter(x => x[0].toUpperCase() === b.dataset.l)); });
  search(inp.value);
  if (query.t) S.openTerm(query.t);
}

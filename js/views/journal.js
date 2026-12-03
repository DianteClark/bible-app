// Study journal: a guided entry for any chapter (what it says, what it means, how to live it, a prayer),
// plus answers saved from Quiet Time. Searchable and exportable.
import { esc, sheet, toast, share } from '../ui.js';
import { state, save, markActive } from '../store.js';
import { t, lang } from '../i18n.js';
import { SERMON_FIELDS } from './sermon.js';
import * as bible from '../bible.js';

const list = () => (state.journal ||= []);
const FIELDS = () => [
  ['says', '👀', t('jr.says', 'What does it say?'), t('jr.saysph', 'Retell it in your own words, or copy the verse that stood out.')],
  ['means', '💡', t('jr.means', 'What does it mean?'), t('jr.meansph', 'What does it show about God, about people, about Jesus?')],
  ['apply', '👣', t('jr.apply', 'How will I live it?'), t('jr.applyph', 'One small, real step for today or this week.')],
  ['pray', '🙏', t('jr.pray', 'My prayer'), t('jr.prayph', 'Talk to God about it.')],
];
const fmt = ts => new Date(ts).toLocaleDateString(lang(), { month: 'short', day: 'numeric', year: 'numeric' });

/** Open the guided-entry sheet. `ref` groups entries (e.g. "JHN.3"), `label` is shown, `url` links back. */
export function openEntry({ ref, label, url, entry, onSave } = {}) {
  const e = entry || list().find(x => x.kind === 'study' && x.ref === ref && new Date(x.t).toDateString() === new Date().toDateString());
  const f = e?.f || {};
  const s = sheet(`<h3>✍️ ${esc(e?.label || label)}</h3>
    <p class="small muted" style="margin-top:-6px">${t('jr.sub', 'Fill in as much or as little as you like.')}</p>
    <div class="stack">${FIELDS().map(([k, ic, q, ph]) => `<label class="jr-field"><b>${ic} ${q}</b><textarea class="input" data-k="${k}" placeholder="${esc(ph)}">${esc(f[k] || '')}</textarea></label>`).join('')}</div>
    <div class="row" style="margin-top:12px">${e ? `<button class="btn" id="del">${t('r.delete', 'Delete')}</button>` : ''}<span class="spacer"></span><button class="btn primary" id="ok">${t('save')}</button></div>`);
  s.el.querySelector('#ok').onclick = () => {
    const nf = {}; s.el.querySelectorAll('[data-k]').forEach(x => { if (x.value.trim()) nf[x.dataset.k] = x.value.trim(); });
    if (!Object.keys(nf).length) { s.close(); return; }
    if (e) Object.assign(e, { f: nf, u: Date.now() });
    else list().unshift({ id: Date.now().toString(36), kind: 'study', ref, label, url, t: Date.now(), f: nf });
    markActive(); save(); s.close(); toast('✍️ ' + t('jr.saved', 'Saved to your journal')); onSave?.();
  };
  s.el.querySelector('#del')?.addEventListener('click', () => { if (!confirm(t('jr.delq', 'Delete this journal entry?'))) return; state.journal = list().filter(x => x !== e); save(); s.close(); onSave?.(); });
}
/** Save a Quiet Time answer. */
export function addQuiet({ ref, label, url, question, answer }) {
  list().unshift({ id: Date.now().toString(36), kind: 'quiet', ref, label, url, t: Date.now(), f: { q: question, answer } }); save();
}
const text = e => e.kind === 'quiet' ? `${e.f.q}\n${e.f.answer}` : e.kind === 'sermon' ? [[e.speaker, e.church].filter(Boolean).join(' · '), (e.refs || []).map(r => bible.refLabel(r)).join(', '), ...SERMON_FIELDS().filter(([k]) => e.f[k]).map(([k, ic, q]) => `${ic} ${q}\n${e.f[k]}`)].filter(Boolean).join('\n\n') : FIELDS().filter(([k]) => e.f[k]).map(([k, ic, q]) => `${ic} ${q}\n${e.f[k]}`).join('\n\n');

export async function render({ el, setTitle }) {
  setTitle(t('jr.title', 'Journal'));
  let q = '';
  el.innerHTML = `<p class="muted" style="margin-top:0">${t('jr.intro', 'Your thoughts on what you read. To add one, tap ✍️ at the end of any chapter, or do today’s Quiet Time.')}</p>
    <div class="grid-2"><a class="btn primary" href="#/quiet">🕯️ ${t('qt.title', 'Quiet Time')}</a><a class="btn" href="#/sermon">⛪ ${t('sn.title', 'Sermon Notes')}</a></div>
    <button class="btn block" id="exp" style="margin-top:8px">↗ ${t('m.exporthl', 'Export')}</button>
    <input class="input section" type="search" id="q" placeholder="${t('jr.search', 'Search your journal')}" aria-label="${t('jr.search', 'Search your journal')}">
    <div class="stack section" id="list"></div>`;
  const shown = () => list().filter(e => !q || (e.label + ' ' + text(e)).toLowerCase().includes(q));
  const draw = () => {
    const es = shown();
    el.querySelector('#list').innerHTML = es.length ? es.map(e => `<div class="card jr-entry" data-id="${e.id}">
      <div class="row"><a class="link" href="${esc(e.url || '#/journal')}"><b>${e.kind === 'quiet' ? '🕯️' : e.kind === 'sermon' ? '⛪' : '✍️'} ${esc(e.label)}</b></a><span class="spacer"></span><span class="small muted">${fmt(e.t)}</span></div>
      ${e.kind === 'quiet' ? `<div class="small muted" style="margin-top:6px">${esc(e.f.q)}</div><p class="jr-text">${esc(e.f.answer)}</p>`
        : e.kind === 'sermon' ? `${e.speaker || e.church ? `<div class="small muted" style="margin-top:4px">${esc([e.speaker, e.church].filter(Boolean).join(' · '))}</div>` : ''}${(e.refs || []).length ? `<div class="chips" style="margin-top:6px">${e.refs.map(r => `<a class="chip" href="${bible.readerUrl(r)}">📖 ${esc(bible.refLabel(r))}</a>`).join('')}</div>` : ''}${SERMON_FIELDS().filter(([k]) => e.f[k]).map(([k, ic, qq]) => `<div class="small muted" style="margin-top:6px">${ic} ${qq}</div><p class="jr-text">${esc(e.f[k])}</p>`).join('')}`
        : FIELDS().filter(([k]) => e.f[k]).map(([k, ic, qq]) => `<div class="small muted" style="margin-top:6px">${ic} ${qq}</div><p class="jr-text">${esc(e.f[k])}</p>`).join('')}
      ${e.kind === 'sermon' ? `<a class="btn sm ghost" href="#/sermon/${e.id}" aria-label="${t('sn.edit', 'Edit')}">✎</a>` : e.kind === 'study' ? `<button class="btn sm ghost" data-edit aria-label="${t('sn.edit', 'Edit')}">✎</button>` : `<button class="btn sm ghost" data-delq aria-label="${t('r.delete', 'Delete')}">✕</button>`}</div>`).join('')
      : `<div class="empty"><div class="big">✍️</div>${list().length ? t('m.nomatch', 'Nothing matches that search.') : t('jr.empty', 'Nothing here yet. Your first entry is one chapter away.')}</div>`;
    el.querySelectorAll('[data-id]').forEach(c => {
      const e = list().find(x => x.id === c.dataset.id);
      c.querySelector('[data-edit]')?.addEventListener('click', () => openEntry({ entry: e, onSave: draw }));
      c.querySelector('[data-delq]')?.addEventListener('click', () => { if (confirm(t('jr.delq', 'Delete this journal entry?'))) { state.journal = list().filter(x => x !== e); save(); draw(); } });
    });
  };
  el.querySelector('#q').oninput = ev => { q = ev.target.value.trim().toLowerCase(); draw(); };
  el.querySelector('#exp').onclick = () => share({ title: t('jr.title', 'Journal'), text: shown().map(e => `${e.label} · ${fmt(e.t)}\n${text(e)}`).join('\n\n———\n\n') });
  draw();
}

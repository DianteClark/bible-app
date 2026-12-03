// Sermon notes: a simple Sunday page (who, what, the passages, notes, one takeaway, one next step).
// Saved into the journal as kind 'sermon' and saved as you type.
import { t, lang } from '../i18n.js';
import { esc, toast, todayKey, verseHtml } from '../ui.js';
import { state, save, markActive } from '../store.js';
import * as bible from '../bible.js';

const list = () => (state.journal ||= []);
export const SERMON_FIELDS = () => [
  ['notes', '📝', t('sn.notes', 'Notes'), t('sn.notesph', 'Main points, quotes, things that stood out…')],
  ['takeaway', '💡', t('sn.takeaway', 'One thing to remember'), t('sn.takeawayph', 'If you remember one thing from today…')],
  ['step', '👣', t('sn.step', 'My next step'), t('sn.stepph', 'One thing to do this week')],
  ['pray', '🙏', t('jr.pray', 'My prayer'), t('jr.prayph', 'Talk to God about it.')],
];
const refKey = r => `${r.book}.${r.ch}${r.v1 ? '.' + r.v1 + (r.v2 ? '-' + r.v2 : '') : ''}`;

export async function render({ el, setTitle, params }) {
  setTitle(t('sn.title', 'Sermon Notes'));
  let e = params[0] && list().find(x => x.id === params[0] && x.kind === 'sermon');
  if (params[0] && !e) { location.hash = '#/sermon'; return; }
  const draft = e || { id: Date.now().toString(36), kind: 'sermon', t: Date.now(), date: todayKey(), refs: [], f: {} };
  const { parseHumanRef } = await import('./search.js');
  let saveT = null;
  const persist = () => {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      const has = draft.title || draft.speaker || draft.refs.length || Object.values(draft.f).some(Boolean);
      if (!has) return;
      draft.label = draft.title || `${t('sn.title', 'Sermon Notes')} · ${new Date(draft.date + 'T12:00:00').toLocaleDateString(lang(), { month: 'short', day: 'numeric' })}`;
      draft.url = `#/sermon/${draft.id}`; draft.ref = draft.refs[0] || ''; draft.u = Date.now();
      if (!list().includes(draft)) { list().unshift(draft); markActive(); history.replaceState(null, '', draft.url); }
      save();
      const st = el.querySelector('#snSaved'); if (st) { st.textContent = '✓ ' + t('sn.saved', 'Saved'); }
    }, 500);
  };
  el.innerHTML = `
    <p class="muted" style="margin-top:0">${t('sn.intro', 'Take notes as you listen. Everything saves to your journal as you type.')}</p>
    <div class="card stack sn-head">
      <div class="grid-2"><label class="jr-field"><b>📅 ${t('sn.date', 'Date')}</b><input class="input" type="date" id="snDate" value="${esc(draft.date)}"></label>
        <label class="jr-field"><b>🎤 ${t('sn.speaker', 'Speaker')}</b><input class="input" id="snSpeaker" value="${esc(draft.speaker || '')}" placeholder="${t('sn.speakerph', 'Who preached?')}"></label></div>
      <label class="jr-field"><b>⛪ ${t('sn.church', 'Church or event')}</b><input class="input" id="snChurch" value="${esc(draft.church || '')}"></label>
      <label class="jr-field"><b>🏷️ ${t('sn.stitle', 'Sermon title')}</b><input class="input" id="snTitle" value="${esc(draft.title || '')}"></label>
    </div>
    <div class="card section">
      <b>📖 ${t('sn.passages', 'Passages')}</b>
      <div class="row" style="gap:8px;margin-top:8px"><input class="input" id="snRef" placeholder="${t('sn.refph', 'e.g. John 3:16-18')}" aria-label="${t('sn.passages', 'Passages')}" style="flex:1"><button class="btn primary" id="snAdd">＋ ${t('sn.add', 'Add')}</button></div>
      <div id="snRefs" class="stack" style="margin-top:10px"></div>
    </div>
    <div class="stack section">${SERMON_FIELDS().map(([k, ic, q, ph]) => `<label class="jr-field card"><b>${ic} ${q}</b><textarea class="input ${k === 'notes' ? 'sn-notes' : ''}" data-k="${k}" placeholder="${esc(ph)}">${esc(draft.f[k] || '')}</textarea></label>`).join('')}</div>
    <div class="row section" style="gap:8px"><span class="small muted" id="snSaved"></span><span class="spacer"></span><a class="btn" href="#/journal">✍️ ${t('jr.title', 'Journal')}</a>${e ? `<button class="btn" id="snDel">${t('r.delete', 'Delete')}</button>` : ''}</div>`;
  const drawRefs = async () => {
    const box = el.querySelector('#snRefs');
    box.innerHTML = draft.refs.map((r, i) => `<div class="sn-ref"><div class="row"><a class="link" href="${bible.readerUrl(r)}"><b>${esc(bible.refLabel(r))}</b></a><span class="spacer"></span><button class="btn sm ghost" data-rm="${i}" aria-label="${t('r.delete', 'Delete')}">✕</button></div><div class="small sn-vt" data-i="${i}"></div></div>`).join('');
    box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { draft.refs.splice(+b.dataset.rm, 1); persist(); drawRefs(); });
    for (const [i, r] of draft.refs.entries()) {
      if (!bible.parseRef(r).v1) continue; // whole chapters are just links
      const p = await bible.passage(r).catch(() => null);
      const n = box.querySelector(`.sn-vt[data-i="${i}"]`);
      if (n && p) n.innerHTML = verseHtml(p.verses.map(v => v.text).join(' '));
    }
  };
  const add = () => {
    const inp = el.querySelector('#snRef'), r = parseHumanRef(inp.value || '');
    if (!r || !bible.book(r.book)) { toast(t('sn.badref', 'Try a reference like John 3:16 or Psalm 23')); return; }
    draft.refs.push(refKey(r)); inp.value = ''; persist(); drawRefs();
  };
  el.querySelector('#snAdd').onclick = add;
  el.querySelector('#snRef').onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); add(); } };
  const bind = (id, k) => { el.querySelector(id).oninput = ev => { draft[k] = ev.target.value.trim(); persist(); }; };
  bind('#snDate', 'date'); bind('#snSpeaker', 'speaker'); bind('#snChurch', 'church'); bind('#snTitle', 'title');
  el.querySelectorAll('[data-k]').forEach(x => x.oninput = () => { draft.f[x.dataset.k] = x.value; persist(); });
  el.querySelector('#snDel')?.addEventListener('click', () => { if (!confirm(t('jr.delq', 'Delete this journal entry?'))) return; state.journal = list().filter(x => x !== draft); save(); location.hash = '#/journal'; });
  drawRefs();
  return () => { if (saveT) { clearTimeout(saveT); saveT = null; const has = draft.title || draft.refs.length || Object.values(draft.f).some(Boolean); if (has && !list().includes(draft)) { draft.label = draft.title || t('sn.title', 'Sermon Notes'); draft.url = `#/sermon/${draft.id}`; list().unshift(draft); } save(); } };
}

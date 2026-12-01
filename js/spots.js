// Reading Spots: named places in the Bible a reader can jump back to until they remove them.
import { esc, sheet, toast } from './ui.js';
import { state, save } from './store.js';
import * as bible from './bible.js';
import { t } from './i18n.js';

const COLORS = ['#ff922b', '#4dabf7', '#51cf66', '#cc5de8', '#f06595', '#fcc419', '#20c997'];
export const spots = () => (state.spots ||= []);

export function spotUrl(s) {
  return s.x ? `#/x/${s.x}/${s.ch}${s.v ? '?v=' + s.v : ''}` : `#/read/${s.tr}/${s.book}/${s.ch}${s.v ? '?v=' + s.v : ''}`;
}
export function spotRef(s) {
  const name = s.x ? (bible.extra(s.x)?.name || s.x) : bible.bookName(s.book);
  return `${name} ${s.ch}${s.v ? ':' + s.v : ''}`;
}
export function spotsStrip(opts = {}) {
  const list = spots();
  if (!list.length) return opts.empty ? `<div class="spot-empty">📍 ${t('sp.empty', "Tap 📍 while reading to save a spot you want to come back to.")}</div>` : '';
  return `<div class="spot-strip">${list.map(s => `
    <a class="spot-card pop" href="${spotUrl(s)}" style="--c:${s.color}">
      <span class="sp-pin">📍</span><span class="sp-label">${esc(s.label)}</span><span class="sp-ref">${esc(spotRef(s))}</span>
    </a>`).join('')}</div>`;
}

/** Sheet shown from the reader: add a spot here, move an existing spot here, or delete spots. */
export function spotSheet(here, onChange) {
  const list = spots();
  const s = sheet(`<h3>📍 ${t('sp.title', "Reading spots")}</h3>
    <p class="small muted" style="margin-top:-6px">${t('sp.intro', "Save places to come back to, like a devotional, a study or a book you're working through. They stay until you remove them.")}</p>
    <div class="row"><input class="input" id="spLabel" placeholder="${t('sp.ph', "Name this spot (e.g. Morning devotional)")}" maxlength="40"><button class="btn primary" id="spAdd">${t('save')}</button></div>
    <div class="small muted" style="margin:6px 2px 14px">${t('sp.here', "Here")}: <b>${esc(spotRef(here))}</b></div>
    <div class="list" id="spList">${list.length ? list.map((p, i) => `
      <div class="list-item"><span class="sp-dot" style="background:${p.color}"></span>
        <a class="li-main" href="${spotUrl(p)}"><div class="li-title">${esc(p.label)}</div><div class="li-sub">${esc(spotRef(p))} · ${new Date(p.t).toLocaleDateString()}</div></a>
        <button class="chip sm-chip" data-move="${i}">${t('sp.move', "Move here")}</button><button class="icon-btn sm" data-del="${i}" aria-label="${t('a.remove', 'Remove')}">✕</button></div>`).join('')
      : `<div class="empty small">${t('sp.none', "No spots yet.")}</div>`}</div>`);
  const q = x => s.el.querySelector(x);
  const add = () => {
    const label = q('#spLabel').value.trim() || spotRef(here);
    list.push({ ...here, id: Date.now().toString(36), label, color: COLORS[list.length % COLORS.length], t: Date.now() });
    save(); toast('📍 ' + t('sp.saved', "Spot saved") + ': ' + label); s.close(); onChange && onChange();
  };
  q('#spAdd').onclick = add;
  q('#spLabel').onkeydown = e => { if (e.key === 'Enter') add(); };
  s.el.querySelectorAll('[data-move]').forEach(b => b.onclick = () => {
    const p = list[+b.dataset.move]; Object.assign(p, { tr: here.tr, book: here.book, x: here.x, ch: here.ch, v: here.v, t: Date.now() });
    save(); toast('📍 ' + t('sp.moved', "Moved “{name}” here").replace('{name}', p.label)); s.close(); onChange && onChange();
  });
  s.el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    const [p] = list.splice(+b.dataset.del, 1); save(); toast(t('sp.removed', "Removed “{name}”").replace('{name}', p.label)); s.close(); spotSheet(here, onChange); onChange && onChange();
  });
  s.el.querySelectorAll('a').forEach(a => a.addEventListener('click', () => s.close()));
}

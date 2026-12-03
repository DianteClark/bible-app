// Kids Zone family profiles: each child gets a name, an animal and their own stars and progress.
// The first child keeps the original `state.kids` record; others live in `state.kidsP[id]`.
import { state, save } from './store.js';
import { esc, sheet, toast } from './ui.js';
import { t } from './i18n.js';

export const AVATARS = ['🦁', '🐑', '🐻', '🐰', '🦊', '🐼', '🐯', '🐸', '🦄', '🐵', '🐧', '🐢', '🐬', '🦋', '🐞', '🐥'];
const blank = () => ({ stories: {}, verses: {}, stars: 0 });
export const profiles = () => (state.kidp ||= { list: [], active: 'main' });
export const current = () => profiles().list.find(x => x.id === profiles().active) || null;
export function kidsState() {
  const p = profiles();
  if (!p.active || p.active === 'main') return (state.kids ||= blank());
  return ((state.kidsP ||= {})[p.active] ||= blank());
}
const starsOf = id => (id === 'main' ? state.kids : state.kidsP?.[id])?.stars || 0;

/** "Who's playing?" sheet: switch child, add one, or remove one. Calls onChange after a switch. */
export function chooser(onChange) {
  const p = profiles();
  const s = sheet(`<h3>👨‍👩‍👧 ${t('kp.who', 'Who’s playing?')}</h3>
    <div class="kp-list">${p.list.map(x => `<button class="kp-kid ${x.id === p.active ? 'on' : ''}" data-id="${x.id}"><span class="kp-av">${x.av}</span><b>${esc(x.name)}</b><small>⭐ ${starsOf(x.id)}</small></button>`).join('')}
      <button class="kp-kid kp-add" id="kpAdd"><span class="kp-av">＋</span><b>${t('kp.add', 'Add a child')}</b></button></div>
    <div id="kpForm" hidden class="card" style="margin-top:12px">
      <label class="jr-field"><b>${t('kp.name', 'Name')}</b><input class="input" id="kpName" maxlength="20" autocomplete="off"></label>
      <div class="kp-avs">${AVATARS.map((a, i) => `<button class="kp-pick ${i === 0 ? 'on' : ''}" data-av="${a}">${a}</button>`).join('')}</div>
      <button class="btn primary block" id="kpSave" style="margin-top:10px">${t('save')}</button>
    </div>
    ${p.list.length > 1 ? `<p class="tiny muted" style="margin-top:12px">${t('kp.removehint', 'To remove a child, press and hold their name.')}</p>` : ''}`);
  let av = AVATARS[0];
  s.el.querySelectorAll('[data-id]').forEach(b => {
    b.onclick = () => { p.active = b.dataset.id; save(); s.close(); onChange?.(); };
    let hold;
    b.addEventListener('pointerdown', () => { hold = setTimeout(() => {
      const kid = p.list.find(x => x.id === b.dataset.id);
      if (!kid || p.list.length < 2 || !confirm(t('kp.removeq', 'Remove {name} and their stars from this device?').replace('{name}', kid.name))) return;
      p.list = p.list.filter(x => x !== kid);
      if (kid.id === 'main') { state.kids = blank(); const next = p.list[0]; if (next) { state.kids = state.kidsP?.[next.id] || blank(); delete state.kidsP?.[next.id]; next.id = 'main'; } }
      else delete state.kidsP?.[kid.id];
      if (!p.list.some(x => x.id === p.active)) p.active = p.list[0]?.id || 'main';
      save(); s.close(); onChange?.();
    }, 700); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => clearTimeout(hold)));
  });
  s.el.querySelector('#kpAdd').onclick = () => { s.el.querySelector('#kpForm').hidden = false; s.el.querySelector('#kpName').focus(); };
  s.el.querySelectorAll('[data-av]').forEach(b => b.onclick = () => { av = b.dataset.av; s.el.querySelectorAll('[data-av]').forEach(x => x.classList.toggle('on', x === b)); });
  s.el.querySelector('#kpSave').onclick = () => {
    const name = s.el.querySelector('#kpName').value.trim();
    if (!name) { toast(t('kp.needname', 'Type a name first')); return; }
    // the first profile takes over the existing stars; later ones start fresh
    const id = p.list.length ? Date.now().toString(36) : 'main';
    p.list.push({ id, name, av }); p.active = id; save(); s.close(); onChange?.();
    toast(`${av} ${t('kp.hi', 'Hi, {name}!').replace('{name}', name)}`);
  };
}

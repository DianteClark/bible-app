// "Your rhythm": a gentle calendar of days spent with God (reading, prayer, memory verses).
// No broken streaks here; every day that's filled in simply counts.
import { state } from './store.js';
import { todayKey } from './ui.js';
import { t, lang } from './i18n.js';

/** dayKey -> { r: read, p: prayed, m: memory, a: any activity } */
export function days() {
  const out = {};
  const mark = (k, f) => { (out[k] ||= {})[f] = 1; };
  for (const k of state.days || []) mark(k, 'a');
  for (const ts of Object.values(state.read || {})) if (ts > 1) mark(todayKey(new Date(ts)), 'r');
  for (const k in state.prayed || {}) mark(k, 'p');
  for (const k in state.prayDays || {}) mark(k, 'p');
  for (const k in state.memDays || {}) mark(k, 'm');
  return out;
}
const dots = d => `${d.r ? '<i class="rd-r"></i>' : ''}${d.p ? '<i class="rd-p"></i>' : ''}${d.m ? '<i class="rd-m"></i>' : ''}`;

/** Seven-day strip for the profile page. */
export function weekStrip() {
  const m = days(), d = new Date(); d.setDate(d.getDate() - 6);
  let cells = '';
  for (let i = 0; i < 7; i++, d.setDate(d.getDate() + 1)) {
    const k = todayKey(d), x = m[k] || {};
    cells += `<span class="rw-day ${x.a || x.r || x.p || x.m ? 'on' : ''} ${i === 6 ? 'today' : ''}"><small>${d.toLocaleDateString(lang(), { weekday: 'narrow' })}</small><b>${d.getDate()}</b><span class="rd">${dots(x)}</span></span>`;
  }
  return `<div class="rhythm-week">${cells}</div>`;
}

/** Month calendar; `off` = months back from now. */
export function monthHtml(off = 0) {
  const m = days(), now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() - off, 1);
  const n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // weeks start on Monday
  let cells = '<span></span>'.repeat(lead), count = 0;
  for (let i = 1; i <= n; i++) {
    const d = new Date(first.getFullYear(), first.getMonth(), i), k = todayKey(d), x = m[k] || {};
    const on = x.a || x.r || x.p || x.m; if (on) count++;
    cells += `<span class="rc-day ${on ? 'on' : ''} ${k === todayKey() ? 'today' : ''} ${d > now ? 'future' : ''}"><b>${i}</b><span class="rd">${dots(x)}</span></span>`;
  }
  const wk = [...Array(7)].map((_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(lang(), { weekday: 'narrow' })).map(w => `<span class="rc-wk">${w}</span>`).join('');
  return `<div class="card rhythm">
    <div class="row"><button class="icon-btn sm" data-m="${off + 1}" aria-label="${t('rh.prev', 'Previous month')}">‹</button>
      <b style="flex:1;text-align:center">${first.toLocaleDateString(lang(), { month: 'long', year: 'numeric' })}</b>
      <button class="icon-btn sm" data-m="${off - 1}" ${off ? '' : 'disabled'} aria-label="${t('rh.next', 'Next month')}">›</button></div>
    <div class="rc-grid">${wk}${cells}</div>
    <div class="center" style="margin-top:8px"><b>${t('rh.count', 'Days with God: {n}').replace('{n}', count)}</b></div>
    <div class="rc-legend small muted"><span><i class="rd-r"></i> ${t('rh.read', 'Read')}</span><span><i class="rd-p"></i> ${t('rh.prayed', 'Prayed')}</span><span><i class="rd-m"></i> ${t('rh.memory', 'Memory verse')}</span></div>
    <p class="small muted center" style="margin:6px 0 0">${t('rh.grace', 'Every day you show up counts. Missed a day? His mercies are new every morning.')}</p></div>`;
}
/** Render the month calendar into `box` with working ‹ › buttons. */
export function mountMonth(box, off = 0) {
  box.innerHTML = monthHtml(off);
  box.querySelectorAll('[data-m]').forEach(b => b.onclick = () => mountMonth(box, +b.dataset.m));
}

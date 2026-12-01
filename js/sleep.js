// Sleep timer for read-aloud and audio Bible: stop after N minutes or at the end of the chapter.
import { sheet, toast, $ } from './ui.js';
import { t } from './i18n.js';

let end = 0, chapter = false, timer = null, tick = null;
const listeners = new Set();
const emit = () => listeners.forEach(f => f());
export const onChange = f => (listeners.add(f), () => listeners.delete(f));

async function fire() {
  clear();
  const tts = await import('./tts.js'); tts.stop();
  const w = await import('./views/worship.js'); w.sleepStop();
  sessionStorage.removeItem('lamp.autoplay');
  toast('🌙 ' + t('sl.night', 'Good night. Audio stopped.'));
}
export function clear() { end = 0; chapter = false; clearTimeout(timer); clearInterval(tick); timer = tick = null; emit(); }
export function set(mins) {
  clear();
  if (mins === 'ch') chapter = true;
  else if (mins) { end = Date.now() + mins * 60000; timer = setTimeout(fire, mins * 60000); tick = setInterval(emit, 30000); }
  emit();
}
export const active = () => chapter || end > Date.now();
/** Called when a chapter finishes; true means "stop here, don't continue". */
export function atChapterEnd() { if (!chapter) return false; fire(); return true; }
/** Short label for buttons: "🌙", "🌙 12m" or "🌙 ⏹". */
export function label() {
  if (chapter) return '🌙 ' + t('sl.chshort', 'ch.');
  if (end > Date.now()) return `🌙 ${Math.max(1, Math.round((end - Date.now()) / 60000))}m`;
  return '🌙';
}
export function pick() {
  const opts = [[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 h'], ['ch', t('sl.ch', 'End of this chapter')]];
  const s = sheet(`<h3>🌙 ${t('sl.title', 'Sleep timer')}</h3><p class="small muted" style="margin-top:-6px">${t('sl.sub', 'Stop reading aloud after a while, so you can fall asleep listening.')}</p>
    <div class="stack">${opts.map(([v, l]) => `<button class="btn block" data-v="${v}">${l}</button>`).join('')}
    ${active() ? `<button class="btn block ghost" data-v="0">${t('sl.off', 'Turn off timer')}</button>` : ''}</div>`);
  s.el.querySelectorAll('[data-v]').forEach(b => b.onclick = () => {
    const v = b.dataset.v; set(v === 'ch' ? 'ch' : +v); s.close();
    toast(active() ? label() : t('sl.offd', 'Sleep timer off'));
  });
}
/** Keep a button's text in sync with the timer. */
export function bind(btn) {
  if (!btn) return;
  const paint = () => { btn.textContent = label(); btn.classList.toggle('on', active()); };
  btn.onclick = pick; paint();
  const off = onChange(() => { if (!btn.isConnected) off(); else paint(); });
}
export const wire = () => bind($('#ttsSleep'));

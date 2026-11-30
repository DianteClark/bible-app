// Sound effects (Kenney, CC0). Respects Settings → Sound effects.
import { state } from './store.js';

const NAMES = ['tap', 'correct', 'wrong', 'tick', 'achievement', 'complete', 'levelup'];
const pool = {};
function get(name) {
  if (!pool[name]) { const a = new Audio(`assets/kenney/sfx/${name}.mp3`); a.preload = 'auto'; a.volume = name === 'tick' ? 0.4 : 0.7; pool[name] = a; }
  return pool[name];
}
export function play(name) {
  if (!state.settings.sounds || !NAMES.includes(name)) return;
  try { const a = get(name).cloneNode(); a.volume = get(name).volume; a.play().catch(() => { }); } catch { }
}
export function buzz(pattern) {
  if (state.settings.sounds && navigator.vibrate) navigator.vibrate(pattern);
}

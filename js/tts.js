// Read-aloud using the browser's built-in, free Web Speech API.
import { $ } from './ui.js';
import { state, save } from './store.js';

const synth = window.speechSynthesis;
export const supported = !!synth && typeof SpeechSynthesisUtterance !== 'undefined';

let queue = [], idx = 0, playing = false, opts = {}, startedAt = 0;

export function voices(lang) {
  if (!supported) return [];
  const all = synth.getVoices();
  return lang ? all.filter(v => v.lang.toLowerCase().startsWith(lang)) : all;
}
if (supported) synth.onvoiceschanged = () => {};

function pickVoice(lang) {
  const all = voices();
  const want = state.settings.voice && all.find(v => v.name === state.settings.voice && v.lang.toLowerCase().startsWith(lang));
  if (want) return want;
  const pool = all.filter(v => v.lang.toLowerCase().startsWith(lang));
  // prefer natural / enhanced voices when the device has them
  return pool.find(v => /natural|neural|enhanced|premium|siri|google/i.test(v.name)) || pool.find(v => v.default) || pool[0] || null;
}

/** items: [{ id, text }]; options: { lang, label, onItem(id), onEnd(), onStop() } */
export function play(items, options = {}) {
  if (!supported) { alert('Read-aloud isn\'t supported in this browser.'); return; }
  stop(true);
  queue = items.filter(i => i.text && i.text.trim()); idx = options.start || 0; opts = options; playing = true;
  startedAt = Date.now();
  showBar(true);
  speakCurrent();
}
function speakCurrent() {
  if (idx >= queue.length) { const end = opts.onEnd; finish(); end && end(); return; }
  const item = queue[idx];
  const u = new SpeechSynthesisUtterance(item.text.replace(/[{}]/g, ''));
  const lang = (opts.lang || 'en').toLowerCase();
  const v = pickVoice(lang);
  if (v) u.voice = v;
  u.lang = v?.lang || lang;
  u.rate = state.settings.rate || 1;
  u.onend = () => { if (!playing) return; idx++; speakCurrent(); };
  u.onerror = (e) => { if (e.error === 'interrupted' || e.error === 'canceled') return; idx++; if (playing) speakCurrent(); };
  opts.onItem && opts.onItem(item.id, idx);
  $('#ttsLabel').textContent = (opts.label || 'Reading') + (queue.length > 1 ? ` · ${idx + 1}/${queue.length}` : '');
  synth.speak(u);
}
export function pause() {
  if (!playing) return;
  if (synth.paused) { synth.resume(); $('#ttsPlay').textContent = '⏸'; }
  else { synth.pause(); $('#ttsPlay').textContent = '▶'; }
}
export function skip(d) {
  if (!queue.length) return;
  idx = Math.max(0, Math.min(queue.length - 1, idx + d));
  synth.cancel();
  setTimeout(() => { if (playing) speakCurrent(); }, 60);
}
function finish() {
  if (startedAt) { state.listenSecs = (state.listenSecs || 0) + Math.round((Date.now() - startedAt) / 1000); save(); startedAt = 0; }
  playing = false; queue = []; showBar(false);
}
export function stop(silent) {
  const wasPlaying = playing;
  playing = false;
  if (supported) synth.cancel();
  const cb = opts.onStop;
  finish();
  if (wasPlaying && !silent && cb) cb();
}
export const isPlaying = () => playing;

function showBar(on) {
  $('#ttsBar').hidden = !on;
  document.body.classList.toggle('has-tts', on);
  $('#ttsPlay').textContent = '⏸';
}
export function wire() {
  $('#ttsPlay').onclick = pause;
  $('#ttsStop').onclick = () => stop();
  $('#ttsNext').onclick = () => skip(1);
  $('#ttsPrev').onclick = () => skip(-1);
  // Chrome stops long sessions after ~15s of a paused tab; keep it alive.
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) return;
  setInterval(() => { if (playing && supported && synth.speaking && !synth.paused) { synth.pause(); synth.resume(); } }, 12000);
}

// Save narrated chapters on the device so they play with no signal.
// Files go into the "lamp-audio" cache; the service worker answers from it when offline.
import { state, save } from './store.js';

const CACHE = 'lamp-audio';
const saved = () => (state.offAudio ||= {}); // src -> { label, t }
export const has = src => !!saved()[src];
export const count = () => Object.keys(saved()).length;

export async function add(src, label) {
  const c = await caches.open(CACHE);
  let res;
  try { res = await fetch(src, { mode: 'cors' }); if (!res.ok) throw 0; }
  catch { res = await fetch(src, { mode: 'no-cors' }); } // opaque but still playable through the service worker
  if (res.type !== 'opaque' && !res.ok) throw new Error('download failed');
  await c.put(src, res);
  saved()[src] = { label, t: Date.now() }; save();
}
export async function remove(src) {
  await (await caches.open(CACHE)).delete(src);
  delete saved()[src]; save();
}
export async function clear() { await caches.delete(CACHE); state.offAudio = {}; save(); }
/** A URL the <audio> element can play: a local blob when we have a readable copy, otherwise the original. */
export async function playable(src) {
  if (!has(src) || !('caches' in window)) return src;
  const hit = await (await caches.open(CACHE)).match(src);
  if (!hit) { delete saved()[src]; save(); return src; }
  if (hit.type === 'opaque') return src;
  return URL.createObjectURL(await hit.blob());
}
/** Rough size of everything saved, in MB (needs the Storage API). */
export async function usageMB() {
  try { const e = await navigator.storage.estimate(); return Math.round((e.usageDetails?.caches ?? e.usage ?? 0) / 1048576); } catch { return null; }
}

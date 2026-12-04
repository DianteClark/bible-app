// Small DOM helpers shared by every view.
import { t } from './i18n.js';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function esc(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Render verse text: escape, then turn {supplied words} into italics. */
/** Prepare verse text to sit inside our own “ ” quotes: inner double quotes become single ones, a stray closing quote is dropped, and a quote
 *  left open at the end of the verse (it carries on into the next verse) is closed. */
export function nest(text = '') {
  let open = 0;
  const out = String(text).replace(/[“”]/g, c => { if (c === '“') { open++; return '‘'; } if (open) { open--; return '’'; } return ''; });
  return open > 0 ? out.replace(/\s+$/, '') + '’'.repeat(open) : out;
}
export function verseHtml(t = '') {
  return esc(t).replace(/\{([^{}]+)\}/g, '<i>$1</i>');
}
export function plain(t = '') { return String(t).replace(/[{}]/g, ''); }

export function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = msg;
  $('#toastRoot').appendChild(el);
  setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; }, kind === 'award' ? 3200 : 2000);
  setTimeout(() => el.remove(), kind === 'award' ? 3600 : 2400);
}

let openSheet = null;
/** Bottom sheet. Returns { el, close }. */
export function sheet(inner, { onClose } = {}) {
  closeSheet();
  const root = $('#sheetRoot');
  const bd = document.createElement('div'); bd.className = 'sheet-backdrop';
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.setAttribute('role', 'dialog');
  sh.innerHTML = '<div class="grabber"></div>' + inner;
  root.append(bd, sh);
  requestAnimationFrame(() => { bd.classList.add('open'); sh.classList.add('open'); });
  const close = () => {
    if (!sh.isConnected) return;
    bd.classList.remove('open'); sh.classList.remove('open');
    setTimeout(() => { bd.remove(); sh.remove(); }, 320);
    if (openSheet && openSheet.el === sh) openSheet = null;
    onClose && onClose();
  };
  bd.onclick = close;
  // swipe down to close
  let y0 = null;
  sh.addEventListener('touchstart', e => { if (sh.scrollTop <= 0) y0 = e.touches[0].clientY; }, { passive: true });
  sh.addEventListener('touchmove', e => { if (y0 != null && e.touches[0].clientY - y0 > 90) { y0 = null; close(); } }, { passive: true });
  openSheet = { el: sh, close, hash: location.hash };
  return openSheet;
}
export function closeSheet() { openSheet && openSheet.close(); }
/** Close a sheet left over from a page the person has navigated away from (Back button, links). */
export function closeStaleSheet() { if (openSheet && openSheet.hash !== location.hash) openSheet.close(); }

export function confetti(n = 80) {
  if (document.documentElement.classList.contains('reduce-motion')) return;
  const wrap = document.createElement('div'); wrap.className = 'confetti';
  const colors = ['#e3b55b', '#f3d28e', '#6eaaff', '#ff78aa', '#6ed696', '#aa82ff'];
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + 'vw';
    p.style.background = colors[i % colors.length];
    p.style.animationDuration = 1.8 + Math.random() * 1.8 + 's';
    p.style.animationDelay = Math.random() * .5 + 's';
    p.style.transform = `rotate(${Math.random() * 360}deg)`;
    wrap.appendChild(p);
  }
  document.body.appendChild(wrap);
  setTimeout(() => wrap.remove(), 4200);
}

export function todayKey(d = new Date()) {
  const z = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
export function dayOfYear(d = new Date()) {
  // Count calendar days in UTC so daylight-saving shifts can't make the day repeat.
  return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 86400000);
}
/** Deterministic PRNG for daily challenges. */
export function seeded(seed) {
  let s = 0; for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export async function share({ title, text, url }) {
  try {
    if (navigator.share) { await navigator.share({ title, text, url }); return true; }
  } catch (e) { if (e.name === 'AbortError') return false; }
  await copy(text + (url ? '\n' + url : ''));
  return true;
}
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast(t('g.copied', "Copied")); }
  catch { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); toast(t('g.copied', "Copied")); }
}
const cache = new Map();
export async function getJSON(url) {
  if (cache.has(url)) return cache.get(url);
  const p = fetch(url).then(r => { if (!r.ok) throw new Error(r.status + ' ' + url); return r.json(); });
  cache.set(url, p);
  p.catch(() => cache.delete(url));
  return p;
}

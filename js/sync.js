// Device transfer. Two ways:
//  1. Transfer code (always works, no server): your data compressed into a text code.
//  2. Short code (optional): if config.SYNC_ENDPOINT is set to the Cloudflare Worker in
//     /sync-worker, the long code is stored there for 30 days behind a 6-character code.
import { state } from './store.js';
import { CONFIG } from './config.js';
import { t } from './i18n.js';

const PREFIX = 'LAMP1.';

function b64url(bytes) {
  let s = ''; const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64url(str) {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  const bin = atob(str); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function pipe(bytes, stream) {
  const s = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(s).arrayBuffer());
}
export function payload() {
  const { settings, ...rest } = state;
  return { ...rest, settings: { tr: settings.tr, theme: settings.theme, canon: settings.canon } };
}
export async function makeCode() {
  const json = new TextEncoder().encode(JSON.stringify(payload()));
  if ('CompressionStream' in window) {
    return PREFIX + 'z' + b64url(await pipe(json, new CompressionStream('deflate-raw')));
  }
  return PREFIX + 'j' + b64url(json);
}
export async function readCode(code) {
  code = code.trim().replace(/\s+/g, '');
  if (!code.startsWith(PREFIX)) throw new Error(t('sy.notcode', "That doesn't look like a Lamp transfer code."));
  const kind = code[PREFIX.length], body = unb64url(code.slice(PREFIX.length + 1));
  const bytes = kind === 'z' ? await pipe(body, new DecompressionStream('deflate-raw')) : body;
  return JSON.parse(new TextDecoder().decode(bytes));
}
export const shortCodesEnabled = () => !!CONFIG.SYNC_ENDPOINT;
export async function uploadShort() {
  const code = await makeCode();
  const r = await fetch(CONFIG.SYNC_ENDPOINT.replace(/\/$/, '') + '/code', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: code });
  if (!r.ok) throw new Error(t('sy.server', "Couldn't reach the sync server. Try again in a moment."));
  return (await r.json()).code;
}
export async function downloadShort(short) {
  const r = await fetch(CONFIG.SYNC_ENDPOINT.replace(/\/$/, '') + '/code/' + encodeURIComponent(short.trim().toUpperCase()));
  if (r.status === 404) throw new Error(t('sy.expired', "Code not found or expired."));
  if (!r.ok) throw new Error(t('sy.server', "Couldn't reach the sync server. Try again in a moment."));
  return readCode(await r.text());
}
export function downloadFile() {
  const blob = new Blob([JSON.stringify(payload(), null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `lamp-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

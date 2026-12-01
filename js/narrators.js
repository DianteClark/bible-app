// Human-narrated audio Bibles: which narrators have which chapters, and picking one.
import { getJSON, sheet, esc } from './ui.js';
import { state, save } from './store.js';
import { t, lang as uiLang, LANGS } from './i18n.js';

export const list = () => getJSON('data/narrators.json').catch(() => []);
export const has = (n, book, ch) => (n.have[book] || '')[ch - 1] === '1';
const RANK = { 'web-henson': 3, 'spablm': 2, 'webbe': 1 };
export async function forChapter(book, ch, trId = state.settings.tr) {
  const all = await list();
  const ul = uiLang(), pref = state.settings.narrator;
  return all.filter(n => has(n, book, ch)).sort((a, b) =>
    (b.id === pref) - (a.id === pref) || (b.lang === ul) - (a.lang === ul) || (b.tr === trId) - (a.tr === trId) || (b.lang === 'en') - (a.lang === 'en') || (RANK[b.id] || 0) - (RANK[a.id] || 0) || b.chapters - a.chapters);
}
export async function url(n, book, ch) {
  const d = await getJSON(`data/audio/${n.id}.json`);
  const e = d[book]?.[ch - 1];
  return Array.isArray(e) ? { src: e[0], start: e[1] } : e ? { src: e, start: 0 } : null;
}
const langLabel = c => { const l = LANGS.find(x => x.code === c); return l ? `${l.flag} ${l.name}` : c; };

/** Sheet that lets the person choose a narrator (or the read-aloud voice). Resolves to a narrator, 'tts' or null. */
export function choose(book, ch, { includeTts = true } = {}) {
  return new Promise(async resolve => {
    const ns = await forChapter(book, ch);
    let done = false;
    const s = sheet(`<h3>🎧 ${t('au.how', 'How would you like to listen?')}</h3>
      <div class="list card nar-list">
        ${ns.map(n => `<button class="list-item nar" data-id="${n.id}"><span class="nar-ic">🎙️</span><div class="li-main"><div class="li-title">${esc(n.name)}</div><div class="li-sub">${langLabel(n.lang)} · ${esc(n.reader)}${n.note ? ' · ' + esc(n.note) : ''}</div>${n.tr ? `<div class="li-sub">📖 ${t('au.text', 'Text')}: ${esc(n.tr)}${n.tr === state.settings.tr ? ' ✓' : ''}</div>` : ''}</div>${n.id === state.settings.narrator ? '<span>★</span>' : ''}</button>`).join('')}
        ${includeTts ? `<button class="list-item nar" data-id="tts"><span class="nar-ic">🔊</span><div class="li-main"><div class="li-title">${t('au.tts', 'Read-aloud voice')}</div><div class="li-sub">${t('au.ttssub', 'Reads your chosen translation, in any language, verse by verse')}</div></div></button>` : ''}
      </div>
      ${ns.length ? '' : `<p class="small muted">${t('au.none', 'No narration for this chapter yet')}</p>`}
      <label class="row" style="margin-top:12px"><input type="checkbox" id="remember"> <span class="small">${t('au.remember', 'Remember my choice')}</span></label>`,
      { onClose: () => { if (!done) resolve(null); } });
    s.el.querySelectorAll('[data-id]').forEach(b => b.onclick = () => {
      const id = b.dataset.id, n = ns.find(x => x.id === id);
      if (s.el.querySelector('#remember').checked) { if (id === 'tts') state.settings.listenMode = 'tts'; else { state.settings.listenMode = 'human'; state.settings.narrator = id; } save(); }
      done = true; s.close(); resolve(id === 'tts' ? 'tts' : n);
    });
  });
}

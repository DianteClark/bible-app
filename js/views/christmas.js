// Christmas Eve family service: a guided candlelight walk through the Christmas story,
// one step per screen (read, sing, light a candle, pray).
import { t, content, contentLang } from '../i18n.js';
import { esc, verseHtml, nest, confetti } from '../ui.js';
import { state, save, markActive } from '../store.js';
import * as bible from '../bible.js';
import * as tts from '../tts.js';

export async function render({ el, setTitle }) {
  setTitle(t('ce.title', 'Christmas Eve Service'));
  const [data, wor] = await Promise.all([content('christmas'), content('worship')]);
  const steps = data.steps;
  let i = -1;
  const done = () => { (state.christmas ||= {})[new Date().getFullYear()] = Date.now(); markActive(); save(); };
  const draw = async () => {
    if (i < 0) {
      el.innerHTML = `<div class="ce-hero"><div class="ce-flames">🕯️🕯️🕯️🕯️<span>🕯️</span></div><h2>${t('ce.title', 'Christmas Eve Service')}</h2>
        <p data-tx lang="${contentLang()}">${esc(data.intro)}</p>
        <button class="btn primary big-btn" id="go">✨ ${t('ce.begin', 'Begin')}</button>
        <div class="small muted" style="margin-top:12px">${steps.length} ${t('ce.steps', 'steps')} · ~15 min</div></div>`;
      el.querySelector('#go').onclick = () => { i = 0; draw(); };
      return;
    }
    if (i >= steps.length) {
      done(); confetti(160);
      el.innerHTML = `<div class="ce-hero"><div style="font-size:64px">⭐</div><h2>${t('ce.merry', 'Merry Christmas!')}</h2>
        <p>${t('ce.end', 'For unto us a child is born. Thank you for celebrating Jesus together tonight.')}</p>
        <div class="grid-2"><a class="btn" href="#/advent">🕯️ ${t('adv.title', 'Advent Wreath')}</a><a class="btn" href="#/">🏠 ${t('home', 'Today')}</a></div></div>`;
      return;
    }
    const s = steps[i], hymn = s.hymn && wor.hymns.find(h => h.id === s.hymn);
    el.innerHTML = `<div class="ce-prog">${steps.map((_, j) => `<i class="${j <= i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="card ce-step ce-${s.step}">
        <div class="eyebrow">${s.icon} ${i + 1} / ${steps.length}</div>
        <h2 data-tx lang="${contentLang()}">${esc(s.title)}</h2>
        <p data-tx lang="${contentLang()}" class="ce-text">${esc(s.text)}</p>
        ${s.ref ? `<blockquote class="ce-verse" id="vt"><span class="muted small">${esc(bible.refLabel(s.ref))}</span></blockquote>` : ''}
        ${hymn ? `<a class="card list-item" href="#/worship?t=hymns&h=${hymn.id}"><span style="font-size:24px">🎵</span><div class="li-main"><div class="li-title" lang="en">${esc(hymn.hymn)}</div><div class="li-sub">${t('hy.listen', 'Find a recording')}</div></div><span class="chev">›</span></a>` : ''}
        <button class="btn" id="hear" style="margin-top:12px">🔊 ${t('adv.hear', 'Read it aloud')}</button>
      </div>
      <div class="row section" style="gap:8px"><button class="btn" id="back">‹ ${t('prev')}</button><span class="spacer"></span><button class="btn primary" id="next">${i + 1 >= steps.length ? '⭐ ' + t('ce.finish', 'Finish') : t('next') + ' ›'}</button></div>`;
    let verses = null;
    if (s.ref) {
      const p = await bible.passage(s.ref).catch(() => null);
      const vt = el.querySelector('#vt');
      if (p && vt) { verses = p.verses; vt.innerHTML = `“${verseHtml(nest(p.verses.map(v => v.text).join(' ')))}”<br><span class="muted small">${esc(bible.refLabel(s.ref))}</span>`; }
    }
    el.querySelector('#hear').onclick = () => tts.play([{ text: s.title }, { text: s.text, lang: contentLang() }, ...(verses || []).map(v => ({ text: v.text }))], { label: t('ce.title', 'Christmas Eve Service') });
    el.querySelector('#back').onclick = () => { tts.stop(true); i--; draw(); };
    el.querySelector('#next').onclick = () => { tts.stop(true); i++; draw(); scrollTo(0, 0); };
  };
  draw();
  return () => tts.stop(true);
}

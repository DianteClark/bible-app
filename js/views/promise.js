// Promise jar: tap to draw one of God's promises, read in your translation.
import { t } from '../i18n.js';
import { esc, verseHtml, nest, plain, share, confetti } from '../ui.js';
import { state, save, markActive } from '../store.js';
import * as bible from '../bible.js';
import * as tts from '../tts.js';

export async function render({ el, setTitle }) {
  setTitle(t('pj.title', 'Promise Jar'));
  const { refs } = await fetch('data/promises.json').then(r => r.json());
  const seen = (state.pjSeen ||= []);
  let cur = null, text = '';
  el.innerHTML = `<p class="muted center" style="margin-top:0">${t('pj.intro', 'God’s promises, one at a time. Tap the jar to draw one for today.')}</p>
    <button class="pj-jar" id="jar" aria-label="${t('pj.draw', 'Draw a promise')}"><span class="pj-lid"></span><span class="pj-glass">${'<i></i>'.repeat(14)}</span></button>
    <div id="card"></div>`;
  const draw = async () => {
    const left = refs.filter(r => !seen.includes(r));
    if (!left.length) seen.length = 0;
    cur = (left.length ? left : refs)[Math.floor(Math.random() * (left.length || refs.length))];
    seen.push(cur); save(); markActive();
    const jar = el.querySelector('#jar'); jar.classList.remove('pj-shake'); void jar.offsetWidth; jar.classList.add('pj-shake');
    const p = await bible.passage(cur).catch(() => null);
    text = p ? plain(p.verses.map(v => v.text).join(' ')) : '';
    const label = bible.refLabel(cur) + (p ? ' ' + bible.tr(p.tr).short : '');
    el.querySelector('#card').innerHTML = `<div class="card pj-card pop">
      <div class="pj-text">“${verseHtml(nest(text))}”</div><div class="pj-ref">${esc(label)}</div>
      <div class="chips" style="justify-content:center;margin-top:12px">
        <button class="chip" id="hear">🔊 ${t('listen')}</button>
        <button class="chip" id="wall">🔒 ${t('vi.wall', 'Lock screen')}</button>
        <button class="chip" id="mem">🧠 ${t('r.memorize', 'Memorize')}</button>
        <button class="chip" id="sh">↗ ${t('share')}</button>
        <a class="chip" href="${bible.readerUrl(cur)}">📖 ${t('readch')}</a></div>
      <button class="btn primary block" id="again" style="margin-top:12px">🫙 ${t('pj.another', 'Draw another')}</button></div>`;
    confetti(20);
    el.querySelector('#hear').onclick = () => tts.play([{ text: label }, { text }], { label: t('pj.title', 'Promise Jar'), lang: p ? bible.tr(p.tr).lang : undefined });
    el.querySelector('#wall').onclick = () => import('../verseimg.js').then(m => m.open(text, label, 'wall'));
    el.querySelector('#mem').onclick = () => import('./memory.js').then(m => m.add({ key: cur, ref: bible.refLabel(cur), text, url: bible.readerUrl(cur) }));
    el.querySelector('#sh').onclick = () => share({ title: label, text: `“${nest(text)}” — ${label}` });
    el.querySelector('#again').onclick = draw;
  };
  el.querySelector('#jar').onclick = draw;
  return () => tts.stop(true);
}

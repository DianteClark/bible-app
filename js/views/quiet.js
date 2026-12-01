// Quiet Time: a guided five-minute devotional built from today's verse and today's prayer.
// Be still → Read → Understand → Reflect → Pray → Done.
import { esc, verseHtml, nest, confetti, todayKey, dayOfYear } from '../ui.js';
import { state, save, markActive } from '../store.js';
import * as bible from '../bible.js';
import * as tts from '../tts.js';
import { t, content, contentLang } from '../i18n.js';

export async function render({ el, setTitle }) {
  setTitle(t('qt.title', 'Quiet Time'));
  const daily = await content('daily'), list = daily.verses;
  const item = list[(dayOfYear() - 1) % list.length];
  const { prayers, todayIndex } = await import('./pray.js');
  const pd = await prayers(), pr = pd.daily[todayIndex(pd.daily)];
  const { tr, verses } = await bible.passage(item.ref);
  const vtext = verses.map(v => v.text).join(' '), label = bible.refLabel(item.ref), url = bible.readerUrl(item.ref, tr);
  const L = `lang="${contentLang()}"`;
  let answer = '';
  const steps = [
    () => `<div class="qt-ic qt-breathe">🕯️</div><h2>${t('qt.still', 'Be still')}</h2>
      <p>${t('qt.stilltext', 'Take a slow breath in, and out. God is here with you. Let the noise settle for a moment before you begin.')}</p>
      <p class="qt-quote">“${t('qt.psalm', 'Be still, and know that I am God.')}” <span class="muted small">${esc(bible.refLabel('PSA.46.10'))}</span></p>`,
    () => `<div class="qt-ic">📖</div><h2>${t('qt.read', 'Read')}</h2><div class="eyebrow" ${L}>${esc(item.title || '')}</div>
      <div class="qt-verse" translate="no">“${verseHtml(nest(vtext))}”</div><div class="small muted">${esc(label)} · ${esc(bible.tr(tr).short)}</div>
      <p class="small muted">${t('qt.readslow', 'Read it slowly, maybe twice. Notice any word that stands out.')}</p>
      <button class="btn sm" id="listen">🔊 ${t('listen')}</button>`,
    () => `<div class="qt-ic">💡</div><h2>${t('qt.understand', 'Understand')}</h2>
      <h3 class="h">📜 ${t('context')}</h3><p ${L}>${esc(item.context)}</p><h3 class="h">💡 ${t('plain')}</h3><p ${L}>${esc(item.meaning)}</p>`,
    () => `<div class="qt-ic">🌱</div><h2>${t('qt.reflect', 'Reflect')}</h2><p class="qt-q" ${L}>${esc(item.reflect || t('qt.reflectq', 'What is God saying to you through this today?'))}</p>
      <textarea class="input" id="ans" placeholder="${t('qt.ansph', 'Write a sentence or two (optional). It will be saved in your journal.')}">${esc(answer)}</textarea>`,
    () => `<div class="qt-ic">🙏</div><h2>${t('qt.pray', 'Pray')}</h2><div class="eyebrow" ${L}>${esc(pr.title)}</div><p class="qt-prayer" ${L}>${esc(pr.text)}</p>
      <p class="small muted">${t('qt.prayown', 'Pray it slowly, then add your own words to God.')}</p>`,
    () => `<div class="qt-ic">✨</div><h2>${t('qt.done', 'Amen')}</h2><p>${t('qt.donetext', 'Thanks for spending this time with God. Carry today’s verse with you.')}</p>
      <div class="qt-verse small" translate="no">“${verseHtml(nest(vtext))}” <span class="muted">${esc(label)}</span></div>
      <div class="grid-2" style="margin-top:12px"><a class="btn" href="${url}">📖 ${t('readch')}</a><a class="btn" href="#/journal">✍️ ${t('jr.title', 'Journal')}</a></div>
      <a class="btn primary block" style="margin-top:8px" href="#/">${t('qt.home', 'Back to Today')}</a>`,
  ];
  let i = 0;
  const finish = () => {
    const k = todayKey();
    (state.quiet ||= {})[k] = 1; (state.prayed ||= {})[k] ||= Date.now(); markActive();
    if (answer.trim()) import('./journal.js').then(J => J.addQuiet({ ref: item.ref, label, url, question: item.reflect || t('qt.reflectq', 'What is God saying to you through this today?'), answer: answer.trim() }));
    save(); confetti(70);
  };
  const draw = () => {
    el.innerHTML = `<div class="qt-dots" aria-hidden="true">${steps.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>
      <section class="card qt-card pop">${steps[i]()}</section>
      ${i < steps.length - 1 ? `<div class="row qt-nav">${i ? `<button class="btn" id="back">‹ ${t('prev')}</button>` : '<span></span>'}<span class="spacer"></span><button class="btn primary" id="next">${i === steps.length - 2 ? '🙏 ' + t('pr.amen', 'Amen') : t('qt.next', 'Next') + ' ›'}</button></div>` : ''}`;
    el.querySelector('#listen')?.addEventListener('click', () => tts.play([{ id: 1, text: vtext }], { lang: bible.tr(tr).lang, label }));
    const ta = el.querySelector('#ans'); if (ta) ta.oninput = () => { answer = ta.value; };
    el.querySelector('#back')?.addEventListener('click', () => { i--; draw(); });
    el.querySelector('#next')?.addEventListener('click', () => { i++; if (i === steps.length - 1) finish(); draw(); scrollTo(0, 0); });
  };
  draw();
  return () => tts.stop(true);
}

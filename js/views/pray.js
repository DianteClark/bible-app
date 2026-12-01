// Daily prayer and "When you're struggling": a prayer for every day, and scripture + prayer for hard seasons.
import { esc, verseHtml, nest, toast, share, confetti, todayKey, dayOfYear } from '../ui.js';
import { state, save, markActive } from '../store.js';
import * as bible from '../bible.js';
import * as tts from '../tts.js';
import { t, content, contentLang, lang } from '../i18n.js';
import { crisisHtml, crisisLink } from '../crisis.js';

// Topics heavy enough to show the full crisis box; most others get a small link to #/help.
const CRISIS_FULL = ['hopeless', 'addiction', 'lonely', 'grief', 'worth', 'burnout', 'guilt', 'divorce', 'pain'];
const NO_LINK = ['thankful', 'newfaith', 'decisions', 'work', 'school', 'parenting', 'money', 'waiting'];

const prayedDays = () => (state.prayed ||= {});
/** Today's prayer index (the 31 prayers rotate through the year). */
export const todayIndex = (list, d = new Date()) => (dayOfYear(d) - 1) % list.length;
/** Prayers content, with "Thankful & joyful" kept as the last topic. */
export const prayers = () => content('prayers').then(d => ({ ...d, topics: [...d.topics.filter(x => x.id !== 'thankful'), ...d.topics.filter(x => x.id === 'thankful')] }));

/** Small card for the home screen. */
export async function prayerCard() {
  const data = await prayers();
  const p = data.daily[todayIndex(data.daily)];
  const done = prayedDays()[todayKey()];
  return `<a class="card list-item pray-mini" href="#/pray"><span style="font-size:26px">🙏</span><div class="li-main">
    <div class="li-title">${t('dp.today', 'Today’s prayer')}${done ? ' ✓' : ''}</div><div class="li-sub">${esc(p.title)}</div></div><span class="chev">›</span></a>`;
}

async function verseBlock(ref) {
  try {
    const { tr, verses } = await bible.passage(ref);
    return `<a class="pray-verse" href="${bible.readerUrl(ref, tr)}"><span class="pv-text">“${verseHtml(nest(verses.map(v => v.text).join(' ')))}”</span><span class="pv-ref">${esc(bible.refLabel(ref))} ›</span></a>`;
  } catch { return `<a class="pray-verse" href="${bible.readerUrl(ref)}"><span class="pv-ref">${esc(bible.refLabel(ref))} ›</span></a>`; }
}

function prayerActions(el, { text, title, addTo }) {
  const amen = el.querySelector('[data-a="amen"]');
  if (amen) amen.onclick = () => {
    if (!addTo) { prayedDays()[todayKey()] = Date.now(); }
    markActive(); save(); confetti(40); toast('🙏 ' + t('pr.amen', 'Amen'));
    amen.textContent = '✓ ' + t('dp.prayed', 'Prayed'); amen.classList.remove('primary');
  };
  el.querySelector('[data-a="listen"]').onclick = () => tts.play([{ id: 1, text: title + '. ' + text }], { lang: contentLang(), label: title });
  el.querySelector('[data-a="share"]').onclick = () => share({ title, text: `${title}\n\n${text}` });
  const add = el.querySelector('[data-a="add"]');
  if (add) add.onclick = () => {
    (state.prayers ||= []).push({ id: Date.now().toString(36), text: addTo, cat: 'me', t: Date.now() });
    save(); toast('🕯️ ' + t('hp.added', 'Added to your prayer list'));
    add.disabled = true; add.textContent = '✓ ' + t('hp.added', 'Added to your prayer list');
  };
}
const actionRow = (opts = {}) => `<div class="row pray-actions">
  <button class="btn sm ${opts.done ? '' : 'primary'}" data-a="amen">${opts.done ? '✓ ' + t('dp.prayed', 'Prayed') : '🙏 ' + t('pr.amen', 'Amen')}</button>
  <button class="btn sm" data-a="listen">🔊 ${t('listen')}</button>
  ${opts.add ? `<button class="btn sm" data-a="add">＋ ${t('hp.add', 'Add to my prayer list')}</button>` : ''}
  <button class="btn sm ghost" data-a="share" aria-label="${t('share')}">↗</button></div>`;

/** "Remember when…": one answered prayer from the journal, a different one each day. */
function lookBack() {
  const ans = (state.prayers || []).filter(p => p.ans).sort((a, b) => a.ans - b.ans);
  if (!ans.length) return '';
  const p = ans[dayOfYear() % ans.length];
  const when = new Date(p.ans).toLocaleDateString(lang(), { month: 'long', day: 'numeric', year: 'numeric' });
  return `<a class="card section lookback pop" href="#/prayer?tab=answered"><div class="eyebrow">✨ ${t('lb.title', 'Remember when God answered')}</div>
    <p class="lb-text">${esc(p.text)}</p>${p.ansNote ? `<p class="lb-note">“${esc(p.ansNote)}”</p>` : ''}
    <div class="small muted">${t('pr.answeredOn', 'Answered')} ${esc(when)} · ${t('lb.count', 'Answered prayers: {n}').replace('{n}', ans.length)} ›</div></a>`;
}

export async function render(ctx) {
  const { el, setTitle, params, query } = ctx;
  const data = await prayers();
  if (params[0]) return topic(ctx, data, params[0]);
  setTitle(t('dp.title', 'Daily Prayer'));
  const ti = todayIndex(data.daily);
  const i = query.d != null && data.daily[+query.d] ? +query.d : ti;
  const p = data.daily[i];
  const done = i === ti && prayedDays()[todayKey()];
  el.innerHTML = `
    <section class="card pray-hero pop">
      <div class="eyebrow">🙏 ${i === ti ? t('dp.today', 'Today’s prayer') : t('dp.title', 'Daily Prayer')}</div>
      <h2 class="pray-title" lang="${contentLang()}">${esc(p.title)}</h2>
      <div id="pv"><div class="spinner"></div></div>
      <p class="pray-text" data-tx lang="${contentLang()}">${esc(p.text)}</p>
      ${actionRow({ done })}
      ${i !== ti ? `<a class="link small" href="#/pray">← ${t('dp.today', 'Today’s prayer')}</a>` : ''}
    </section>
    <div class="section" id="help"><div class="section-head"><h2>🤲 ${t('hp.title', 'When you’re struggling')}</h2></div>
      <p class="small muted" style="margin:-4px 2px 10px">${t('hp.sub', 'Scripture and a prayer for hard days, and for good ones too.')}</p>
      <a class="btn crisis-now block" href="#/help">📞 ${t('hp.now', 'Need help now?')}</a>
      <div class="topic-grid">${data.topics.map(tp => `<a class="topic pop" href="#/pray/${tp.id}"><span class="tp-ic">${tp.icon}</span><span>${esc(tp.title)}</span></a>`).join('')}</div>
    </div>
    ${lookBack()}
    <a class="card list-item section" href="#/prayer"><span style="font-size:26px">🕯️</span><div class="li-main"><div class="li-title">${t('hp.need', 'Need prayer for something else?')}</div><div class="li-sub">${t('hp.needsub', 'Write it in your prayer journal and keep praying.')}</div></div><span class="chev">›</span></a>
    <details class="section card pray-all"><summary><b>${t('dp.all', 'All daily prayers')}</b> <span class="muted small">(${data.daily.length})</span></summary>
      <div class="list" style="margin-top:8px">${data.daily.map((d, k) => `<a class="list-item" href="#/pray?d=${k}"><span class="muted small" style="min-width:22px">${k + 1}</span><div class="li-main"><div class="li-title">${esc(d.title)}</div><div class="li-sub">${esc(bible.refLabel(d.ref))}</div></div>${k === ti ? '<span class="badge-new">' + t('x.now', 'Now') + '</span>' : ''}</a>`).join('')}</div>
    </details>`;
  prayerActions(el.querySelector('.pray-hero'), { text: p.text, title: p.title });
  el.querySelector('#pv').outerHTML = await verseBlock(p.ref);
  if (query.s === 'help') el.querySelector('#help').scrollIntoView({ block: 'start' });
}

async function topic({ el, setTitle }, data, id) {
  const tp = data.topics.find(x => x.id === id);
  if (!tp) { location.replace('#/pray'); return; }
  setTitle(tp.title);
  el.innerHTML = `
    <section class="card pray-hero pop">
      <div class="tp-big">${tp.icon}</div>
      <p class="pray-intro" data-tx lang="${contentLang()}">${esc(tp.intro)}</p>
    </section>
    ${tp.help || CRISIS_FULL.includes(tp.id) ? crisisHtml() : ''}
    <div class="section"><div class="section-head"><h2>📖 ${t('hp.verses', 'Scriptures for this')}</h2></div><div class="stack" id="verses"><div class="spinner"></div></div></div>
    <section class="section card pray-hero">
      <div class="eyebrow">🙏 ${t('hp.prayer', 'A prayer')}</div>
      <p class="pray-text" data-tx lang="${contentLang()}">${esc(tp.prayer)}</p>
      ${actionRow({ add: true })}
    </section>
    <div class="section"><div class="section-head"><h2>${t('hp.more', 'Other topics')}</h2></div>
      <div class="chips">${data.topics.filter(x => x.id !== id).map(x => `<a class="chip" href="#/pray/${x.id}">${x.icon} ${esc(x.title)}</a>`).join('')}</div></div>
    ${tp.help || CRISIS_FULL.includes(tp.id) || NO_LINK.includes(tp.id) ? '' : crisisLink()}`;
  prayerActions(el.querySelectorAll('.pray-hero')[1], { text: tp.prayer, title: tp.title, addTo: tp.title });
  const blocks = await Promise.all(tp.refs.map(verseBlock));
  const box = el.querySelector('#verses'); if (box) box.innerHTML = blocks.join('');
}

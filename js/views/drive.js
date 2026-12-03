// Driving mode: one big play button, chapter skip and nothing else. Narrated audio when there is
// some (it keeps playing with the screen off), otherwise the read-aloud voice; keeps the screen on.
import { t } from '../i18n.js';
import { esc, toast } from '../ui.js';
import { state, save } from '../store.js';
import * as bible from '../bible.js';
import * as tts from '../tts.js';

export async function render({ el, setTitle, query }) {
  setTitle(t('dr.title', 'Driving mode'));
  document.body.classList.add('drive-mode');
  const N = await import('../narrators.js'), W = await import('./worship.js');
  const start = query.b && bible.book(query.b) ? { book: query.b, ch: 1 } : state.drive || (state.last?.book ? { book: state.last.book, ch: state.last.ch } : { book: 'JHN', ch: 1 });
  let pos = { ...start }, mode = null, lock = null, tick = null;
  const trId = () => bible.trFor(pos.book);
  const label = () => `${bible.bookName(pos.book)} ${pos.ch}`;

  async function play() {
    tts.stop(true);
    state.drive = { ...pos }; save();
    const ns = state.settings.listenMode === 'tts' ? [] : await N.forChapter(pos.book, pos.ch);
    const a = ns[0] && await N.url(ns[0], pos.book, pos.ch);
    if (a) {
      mode = 'audio';
      await W.playChapter(a.src, label(), { start: a.start, credit: `${ns[0].name} · ${ns[0].reader}`, onEnded: () => { state.read[`${pos.book}.${pos.ch}`] = Date.now(); save(); step(1); }, onNext: () => step(1), onPrev: () => step(-1) });
    } else {
      mode = 'tts';
      const c = await bible.chapter(trId(), pos.book, pos.ch).catch(() => null);
      if (!c) { toast(t('app.offpage', 'This page isn’t saved on your device yet.')); return; }
      const items = [{ text: label() }, ...c.map((v, i) => ({ id: i + 1, text: typeof v === 'string' ? v : '' }))];
      tts.play(items, { label: label(), onEnd: () => { state.read[`${pos.book}.${pos.ch}`] = Date.now(); save(); step(1); } });
    }
    paint();
  }
  function step(d) {
    const n = d > 0 ? bible.nextChapter(pos.book, pos.ch, trId()) : bible.prevChapter(pos.book, pos.ch, trId());
    if (!n) { toast(t('dr.end', 'That’s the end of the Bible. 🎉')); return; }
    pos = { book: n.book || pos.book, ch: n.ch }; play();
  }
  function toggle() {
    if (mode === 'audio' && W.chapterAudio()) W.chapterToggle();
    else if (mode === 'tts' && tts.isPlaying()) tts.pause();
    else play();
    setTimeout(paint, 150);
  }
  const playing = () => (mode === 'audio' ? W.chapterAudio() && !W.chapterAudio().paused : mode === 'tts' && tts.isPlaying() && !tts.isPaused());
  function paint() {
    const pp = el.querySelector('#drPP'); if (!pp) return;
    pp.textContent = playing() ? '⏸' : '▶';
    pp.setAttribute('aria-label', playing() ? t('a.pause', 'Pause') : t('a.play', 'Play'));
    el.querySelector('#drTitle').textContent = label();
    el.querySelector('#drSub').textContent = mode === 'tts' ? t('au.tts', 'Read-aloud voice') : mode === 'audio' ? t('dr.narrated', 'Narrated Bible') : t('dr.tap', 'Tap play to start');
    el.querySelectorAll('.dr-seek').forEach(b => { b.hidden = mode !== 'audio'; });
  }
  el.innerHTML = `<div class="drive">
    <div class="dr-now"><div class="dr-title" id="drTitle"></div><div class="dr-sub" id="drSub"></div></div>
    <button class="dr-pp" id="drPP">▶</button>
    <div class="dr-row"><button class="dr-btn" id="drPrev" aria-label="${t('prev')}">⏮</button><button class="dr-btn dr-seek" id="drBack" aria-label="−15s">↺ 15</button><button class="dr-btn dr-seek" id="drFwd" aria-label="+15s">15 ↻</button><button class="dr-btn" id="drNext" aria-label="${t('next')}">⏭</button></div>
    <div class="row" style="gap:8px;justify-content:center;margin-top:18px"><button class="btn" id="drPick">📖 ${t('dr.pick', 'Choose a book')}</button><a class="btn" href="#/">✕ ${t('dr.exit', 'Exit')}</a></div>
    <p class="tiny muted center" style="margin-top:14px">${t('dr.safe', 'Set it up before you drive. Stay safe and keep your eyes on the road.')}</p></div>`;
  el.querySelector('#drPP').onclick = toggle;
  el.querySelector('#drPrev').onclick = () => step(-1);
  el.querySelector('#drNext').onclick = () => step(1);
  el.querySelector('#drBack').onclick = () => W.chapterSeek(-15);
  el.querySelector('#drFwd').onclick = () => W.chapterSeek(15);
  el.querySelector('#drPick').onclick = async () => {
    const { sheet } = await import('../ui.js');
    const bs = bible.books().filter(b => bible.tr(bible.trFor(b.id)).books[b.id]);
    const s = sheet(`<h3>📖 ${t('dr.pick', 'Choose a book')}</h3><div class="dr-books">${bs.map(b => `<button class="chip" data-b="${b.id}">${esc(bible.bookName(b.id))}</button>`).join('')}</div>`);
    s.el.querySelectorAll('[data-b]').forEach(x => x.onclick = () => { pos = { book: x.dataset.b, ch: 1 }; s.close(); play(); });
  };
  // keep the screen on for a phone mount
  try { if ('wakeLock' in navigator) lock = await navigator.wakeLock.request('screen'); } catch { }
  const relock = async () => { if (!document.hidden && !lock) try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { } };
  document.addEventListener('visibilitychange', relock);
  tick = setInterval(paint, 700);
  paint();
  if (query.b) play();
  return () => { if (!location.hash.startsWith('#/drive')) document.body.classList.remove('drive-mode'); clearInterval(tick); document.removeEventListener('visibilitychange', relock); lock?.release().catch(() => { }); };
}

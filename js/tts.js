// Read-aloud using the browser's built-in, free Web Speech API.
import { $, esc, sheet } from './ui.js';
import { state, save } from './store.js';
import { t, lang as uiLang } from './i18n.js';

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
  const chosen = (state.settings.voices || {})[lang] || state.settings.voice;
  const want = chosen && all.find(v => v.name === chosen && v.lang.toLowerCase().startsWith(lang));
  if (want) return want;
  const pool = all.filter(v => v.lang.toLowerCase().startsWith(lang));
  // prefer natural / enhanced voices when the device has them
  return pool.find(v => /natural|neural|enhanced|premium|siri|google/i.test(v.name)) || pool.find(v => v.default) || pool[0] || null;
}

/** items: [{ id, text }]; options: { lang, label, onItem(id), onEnd(), onStop() } */
export function play(items, options = {}) {
  if (!supported) { alert(t('v.nosupport', "Read-aloud isn't supported in this browser.")); return; }
  stop(true);
  queue = items.filter(i => i.text && i.text.trim()); idx = options.start || 0; opts = options; playing = true;
  startedAt = Date.now();
  showBar(true);
  mediaSession(options.label);
  keepAwake(true);
  speakCurrent();
}

// Phones stop the browser voice when the screen sleeps, so keep the screen on while
// reading aloud (Screen Wake Lock API). Turned off in Settings if the person prefers.
let lock = null, wordTimer = null;
async function keepAwake(on) {
  try {
    if (!on || state.settings.keepAwake === false) { const l = lock; lock = null; if (l) await l.release(); return; }
    if (lock || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => { lock = null; });
  } catch { lock = null; }
}
/** Call after the setting changes, so it applies to reading that is already playing. */
export const refreshAwake = () => keepAwake(playing);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !playing) return;
  keepAwake(true);
  // If the phone locked anyway and cut the voice off, pick up again at the verse it stopped on.
  setTimeout(() => {
    if (playing && supported && !synth.speaking && !synth.pending && !synth.paused) { synth.cancel(); speakCurrent(); }
  }, 400);
});
// Lock-screen / headphone controls where the browser supports them for speech.
function mediaSession(label) {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: label || 'Lamp', artist: t('au.tts', 'Read-aloud voice'), album: 'Lamp', artwork: [{ src: 'assets/icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
    const ms = navigator.mediaSession;
    ms.setActionHandler('play', () => { if (synth.paused) pause(); });
    ms.setActionHandler('pause', () => { if (!synth.paused) pause(); });
    ms.setActionHandler('nexttrack', () => skip(1));
    ms.setActionHandler('previoustrack', () => skip(-1));
    ms.setActionHandler('stop', () => stop());
    ms.playbackState = 'playing';
  } catch { }
}
function speakCurrent() {
  if (idx >= queue.length) { const end = opts.onEnd; finish(); end && end(); return; }
  const item = queue[idx];
  const u = new SpeechSynthesisUtterance(item.text.replace(/[{}]/g, ''));
  const raw = (item.lang || opts.lang || 'en').toLowerCase();
  const lang = ({ grc: 'el', tl: 'fil' })[raw] || raw;
  const v = pickVoice(lang);
  if (v) u.voice = v;
  u.lang = v?.lang || lang;
  const pr = PRESETS[state.settings.preset || 'natural'] || PRESETS.natural;
  u.rate = (state.settings.rate || 1) * pr.rate;
  u.pitch = Math.min(2, (state.settings.pitch || 1) * pr.pitch * (opts.kid ? 1.12 : 1));
  // Word-by-word callbacks (kids read-along). Real word boundaries where the voice reports them;
  // otherwise an estimate from the speaking rate so the highlight still moves along.
  clearInterval(wordTimer);
  if (opts.onWord) {
    let real = false, guess = 0;
    const starts = [...u.text.matchAll(/\S+/g)].map(m => m.index);
    u.onboundary = e => { if (e.name && e.name !== 'word') return; real = true; clearInterval(wordTimer); opts.onWord(item.id, e.charIndex); };
    u.onstart = () => {
      opts.onWord(item.id, 0);
      setTimeout(() => {
        if (real || !playing || queue[idx] !== item) return;
        wordTimer = setInterval(() => {
          if (synth.paused) return;
          if (++guess >= starts.length || queue[idx] !== item) { clearInterval(wordTimer); return; }
          opts.onWord(item.id, starts[guess]);
        }, 1000 / (2.6 * u.rate));
      }, 600);
    };
  }
  u.onend = () => { clearInterval(wordTimer); if (!playing) return; idx++; speakCurrent(); };
  u.onerror = (e) => { if (e.error === 'interrupted' || e.error === 'canceled') return; idx++; if (playing) speakCurrent(); };
  opts.onItem && opts.onItem(item.id, idx);
  $('#ttsLabel').textContent = (opts.label || 'Reading') + (queue.length > 1 ? ` · ${idx + 1}/${queue.length}` : '');
  synth.speak(u);
}
export function pause() {
  if (!playing) return;
  const btn = $('#ttsPlay');
  if (synth.paused) { synth.resume(); btn.textContent = '⏸'; btn.setAttribute('aria-label', t('a.pause', 'Pause')); }
  else { synth.pause(); btn.textContent = '▶'; btn.setAttribute('aria-label', t('a.play', 'Play')); }
}
export function skip(d) {
  if (!queue.length) return;
  idx = Math.max(0, Math.min(queue.length - 1, idx + d));
  synth.cancel();
  setTimeout(() => { if (playing) speakCurrent(); }, 60);
}
function finish() {
  keepAwake(false); clearInterval(wordTimer);
  if ('mediaSession' in navigator) try { navigator.mediaSession.playbackState = 'none'; } catch { }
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
export const isPaused = () => playing && supported && synth.paused;

function showBar(on) {
  $('#ttsBar').hidden = !on;
  document.body.classList.toggle('has-tts', on);
  $('#ttsPlay').textContent = '⏸'; $('#ttsPlay').setAttribute('aria-label', t('a.pause', 'Pause'));
}
export const PRESETS = {
  natural: { name: 'Natural', icon: '🙂', rate: 1, pitch: 1 },
  storyteller: { name: 'Storyteller', icon: '📖', rate: .9, pitch: .92 },
  calm: { name: 'Calm', icon: '🌙', rate: .82, pitch: .96 },
  bright: { name: 'Bright', icon: '☀️', rate: 1.08, pitch: 1.12 },
  deep: { name: 'Deep', icon: '🎙️', rate: .95, pitch: .78 },
  fast: { name: 'Quick', icon: '⚡', rate: 1.3, pitch: 1 },
};
// Language names in the app's own language (falls back to the code if the browser has no names for it).
export const langName = code => { try { return new Intl.DisplayNames([uiLang(), 'en'], { type: 'language' }).of(code) || code; } catch { return code; } };

export const presetName = k => { const p = PRESETS[k] ? k : 'natural'; return t('vp.' + p, PRESETS[p].name); };

/** Preview a voice saying a short line. */
export function preview(voice, text) {
  if (!supported) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice; u.lang = voice.lang;
  const pr = PRESETS[state.settings.preset || 'natural'];
  u.rate = (state.settings.rate || 1) * pr.rate; u.pitch = (state.settings.pitch || 1) * pr.pitch;
  synth.speak(u);
}
const SAMPLE = { en: 'The Lord is my shepherd; I shall not want.', es: 'El Señor es mi pastor; nada me faltará.', pt: 'O Senhor é o meu pastor; nada me faltará.', fr: 'L’Éternel est mon berger: je ne manquerai de rien.', de: 'Der Herr ist mein Hirte; mir wird nichts mangeln.', it: 'Il Signore è il mio pastore: non manco di nulla.', zh: '耶和华是我的牧者，我必不致缺乏。', ko: '여호와는 나의 목자시니 내게 부족함이 없으리로다', ja: '主は私の羊飼い。私は乏しいことがありません。', ru: 'Господь — Пастырь мой; я ни в чем не буду нуждаться.', vi: 'Đức Giê-hô-va là Đấng chăn giữ tôi; tôi sẽ chẳng thiếu thốn gì.', tl: 'Ang Panginoon ay aking pastor; hindi ako mangangailangan.', ar: 'الرب راعي فلا يعوزني شيء.', hi: 'यहोवा मेरा चरवाहा है, मुझे कुछ घटी न होगी।', nl: 'De HEERE is mijn Herder, mij zal niets ontbreken.', sv: 'HERREN är min herde, mig skall intet fattas.', hu: 'Az Úr az én pásztorom; nem szűkölködöm.', pl: 'Pan jest moim pasterzem, nie brak mi niczego.', uk: 'Господь — мій Пастир, тож недостатку не матиму!', he: 'יְהוָה רֹעִי לֹא אֶחְסָר׃', el: 'Ο Κύριος ποιμαίνει με, και ουδέν θέλει μοι λείψει.', sw: 'Bwana ndiye mchungaji wangu, sitapungukiwa na kitu.', id: 'TUHAN adalah gembalaku, takkan kekurangan aku.', ht: 'Seyè a se gadò mwen, mwen p\'ap manke anyen.' };

/** Voice chooser sheet: presets, pitch, speed and every installed voice with a preview button. */
export function voiceSheet(lang = 'en') {
  if (!supported) { alert(t('v.nosupport', "Read-aloud isn't supported in this browser.")); return; }
  let showAll = false;
  const s = state.settings;
  const sh = sheet(`<h3>${t('m.voice', "Read-aloud voice")}</h3><div id="vbody"></div>`);
  const body = sh.el.querySelector('#vbody');
  const draw = () => {
    const all = voices();
    const list = showAll ? all : all.filter(v => v.lang.toLowerCase().startsWith(lang));
    const chosen = (s.voices || {})[lang] || '';
    const langs = [...new Set(all.map(v => v.lang.split(/[-_]/)[0].toLowerCase()))];
    body.innerHTML = `
      <div class="small muted" style="margin-bottom:8px">${t('v.style', "Style")}</div>
      <div class="chips">${Object.entries(PRESETS).map(([k, p]) => `<button class="chip ${(s.preset || 'natural') === k ? 'active' : ''}" data-pre="${k}">${p.icon} ${esc(presetName(k))}</button>`).join('')}</div>
      <div class="grid-2" style="margin:6px 0 14px">
        <label class="small">${t('v.speed', "Speed")} <b id="rv">${(s.rate || 1).toFixed(2)}×</b><input class="range" type="range" min="0.6" max="1.8" step="0.05" value="${s.rate || 1}" id="rate"></label>
        <label class="small">${t('v.pitch', "Pitch")} <b id="pv">${(s.pitch || 1).toFixed(2)}</b><input class="range" type="range" min="0.6" max="1.5" step="0.05" value="${s.pitch || 1}" id="pitch"></label>
      </div>
      <div class="row"><div class="small muted" style="flex:1">${showAll ? t('v.allvoices', "All voices ({n}) in {l} languages").replace('{n}', all.length).replace('{l}', langs.length) : t('v.langvoices', "{lang} voices on this device ({n})").replace('{lang}', esc(langName(lang))).replace('{n}', list.length)}</div><button class="chip" id="toggleAll">${showAll ? t('v.just', "Only {lang}").replace('{lang}', esc(langName(lang))) : t('v.showall', "Show all languages")}</button></div>
      <div class="list" style="margin-top:8px;max-height:40vh;overflow:auto">
        <button class="list-item" data-v=""><span>${chosen ? '○' : '●'}</span><div class="li-main"><div class="li-title">${t('v.auto', "Automatic")}</div><div class="li-sub">${t('v.autosub', "Best available voice for each language")}</div></div></button>
        ${list.map((v, i) => `<div class="list-item"><button class="li-main" style="text-align:left" data-v="${esc(v.name)}"><div class="li-title">${chosen === v.name ? '● ' : ''}${esc(v.name)}</div><div class="li-sub">${esc(langName(v.lang))}${v.localService ? '' : ' · ' + t('v.online', "online")}${/natural|neural|enhanced|premium|siri/i.test(v.name) ? ' · ✨ ' + t('v.hq', "high quality") : ''}</div></button><button class="icon-btn sm" data-prev="${i}" aria-label="${t('v.preview', "Preview")}">▶</button></div>`).join('')}
        ${list.length ? '' : `<div class="empty small">${t('v.none', "No voices for this language are installed. On iPhone: Settings → Accessibility → Spoken Content → Voices. On Android: Settings → Text-to-speech → install voice data.")}</div>`}
      </div>
      <p class="small muted">${t('v.free', "Voices come free with your device. iPhone and Mac can download higher-quality voices in Accessibility → Spoken Content → Voices; Android in Settings → Text-to-speech.")}</p>`;
    body.querySelectorAll('[data-pre]').forEach(b => b.onclick = () => { s.preset = b.dataset.pre; save(); draw(); const v = pickVoice(lang); v && preview(v, SAMPLE[lang] || SAMPLE.en); });
    body.querySelector('#rate').oninput = e => { s.rate = +e.target.value; body.querySelector('#rv').textContent = s.rate.toFixed(2) + '×'; save(); };
    body.querySelector('#pitch').oninput = e => { s.pitch = +e.target.value; body.querySelector('#pv').textContent = s.pitch.toFixed(2); save(); };
    body.querySelector('#toggleAll').onclick = () => { showAll = !showAll; draw(); };
    body.querySelectorAll('[data-prev]').forEach(b => b.onclick = () => { const v = list[+b.dataset.prev]; const l = v.lang.split(/[-_]/)[0].toLowerCase(); preview(v, SAMPLE[l] || SAMPLE.en); });
    body.querySelectorAll('[data-v]').forEach(b => b.onclick = () => {
      const name = b.dataset.v; s.voices ||= {};
      const v = list.find(x => x.name === name);
      const l = v ? v.lang.split(/[-_]/)[0].toLowerCase() : lang;
      if (name) s.voices[l] = name; else delete s.voices[lang];
      save(); draw(); if (v) preview(v, SAMPLE[l] || SAMPLE.en);
    });
  };
  draw();
  if (!voices().length && synth) synth.onvoiceschanged = () => draw();
}

export function wire() {
  $('#ttsVoice').onclick = () => voiceSheet((opts.lang || state.settings.lang || 'en').toLowerCase());
  $('#ttsPlay').onclick = pause;
  $('#ttsStop').onclick = () => stop();
  $('#ttsNext').onclick = () => skip(1);
  $('#ttsPrev').onclick = () => skip(-1);
  // Chrome stops long sessions after ~15s of a paused tab; keep it alive.
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) return;
  setInterval(() => { if (playing && supported && synth.speaking && !synth.paused) { synth.pause(); synth.resume(); } }, 12000);
}

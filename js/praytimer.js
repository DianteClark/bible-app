// Prayer timer: a quiet countdown with ACTS prompts (Adoration, Confession, Thanksgiving, Supplication).
import { t } from './i18n.js';
import { sheet, confetti, todayKey } from './ui.js';
import { state, save, markActive } from './store.js';
import * as sfx from './sfx.js';

const STEPS = () => [
  ['🙌', t('pt.a', 'Adoration'), t('pt.asub', 'Praise God for who He is: faithful, loving, holy.')],
  ['💧', t('pt.c', 'Confession'), t('pt.csub', 'Be honest with Him. He is ready to forgive.')],
  ['🙏', t('pt.t', 'Thanksgiving'), t('pt.tsub', 'Thank Him for what He’s done, big and small.')],
  ['🤲', t('pt.s', 'Supplication'), t('pt.ssub', 'Bring your requests and pray for others.')],
];
export function open() {
  let mins = state.ptMins || 5, left = 0, timer = null, lock = null;
  const s = sheet(`<h3>⏱ ${t('pt.title', 'Prayer timer')}</h3>
    <div id="ptBody"></div>`, { onClose: () => stop() });
  const body = s.el.querySelector('#ptBody');
  const stop = () => { clearInterval(timer); timer = null; lock?.release?.().catch(() => { }); lock = null; };
  const pick = () => {
    body.innerHTML = `<p class="small muted">${t('pt.intro', 'Set a time, put the phone down and pray. Gentle prompts guide you through four parts.')}</p>
      <div class="chips" style="justify-content:center">${[2, 5, 10, 15, 20].map(m => `<button class="chip ${m === mins ? 'active' : ''}" data-m="${m}">${m} ${t('pt.min', 'min')}</button>`).join('')}</div>
      <button class="btn primary block big-btn" id="ptGo" style="margin-top:14px">▶ ${t('pt.start', 'Start')}</button>`;
    body.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mins = +b.dataset.m; state.ptMins = mins; save(); pick(); });
    body.querySelector('#ptGo').onclick = run;
  };
  const run = async () => {
    left = mins * 60; const total = left, steps = STEPS();
    try { if ('wakeLock' in navigator) lock = await navigator.wakeLock.request('screen'); } catch { }
    const paint = () => {
      const k = Math.min(3, Math.floor((total - left) / total * 4)), st = steps[k];
      const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0');
      body.innerHTML = `<div class="pt-ring" style="--p:${((total - left) / total * 100).toFixed(1)}"><div><b>${mm}:${ss}</b></div></div>
        <div class="pt-step"><div style="font-size:30px">${st[0]}</div><b>${st[1]}</b><p class="small muted">${st[2]}</p></div>
        <div class="row" style="justify-content:center;gap:8px"><button class="btn" id="ptPause">${timer ? '⏸ ' + t('a.pause', 'Pause') : '▶ ' + t('a.play', 'Play')}</button><button class="btn ghost" id="ptEnd">${t('pt.end', 'End')}</button></div>`;
      body.querySelector('#ptPause').onclick = () => { if (timer) { clearInterval(timer); timer = null; } else tick(); paint(); };
      body.querySelector('#ptEnd').onclick = () => { stop(); pick(); };
    };
    const tick = () => {
      clearInterval(timer);
      timer = setInterval(() => {
        const before = Math.floor((total - left) / total * 4);
        left--;
        if (left <= 0) { stop(); finish(); return; }
        if (Math.floor((total - left) / total * 4) !== before) sfx.play('tap');
        paint();
      }, 1000);
    };
    tick(); paint();
  };
  const finish = () => {
    sfx.play('complete'); confetti(60); markActive();
    state.prayDays = { ...(state.prayDays || {}), [todayKey()]: 1 }; save();
    body.innerHTML = `<div class="center"><div style="font-size:52px">🕊️</div><h3>${t('pt.done', 'Amen.')}</h3><p class="small muted">${t('pt.donesub', '“The prayer of a righteous person has great power.” James 5:16')}</p><button class="btn block" id="ptAgain">${t('pt.again', 'Pray again')}</button></div>`;
    body.querySelector('#ptAgain').onclick = pick;
  };
  pick();
}

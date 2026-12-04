import { t as tx, content } from '../i18n.js';
import { esc, shuffle, seeded, todayKey, confetti } from '../ui.js';
import { state, save, level, markActive } from '../store.js';
import * as bible from '../bible.js';
import * as sfx from '../sfx.js';

const medalImg = m => `<img class="medal-img" src="assets/kenney/medals/${m}.png" alt="${m} medal">`;
const DIFF = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };

export async function render(ctx) {
  const data = await content('trivia');
  if (ctx.mode === 'play') return play(ctx, data);
  const { el, setTitle } = ctx;
  setTitle(tx('tab.trivia'));
  const lv = level(), t = state.trivia;
  const dailyScore = t.daily[todayKey()];
  const acc = t.answered ? Math.round(t.correct / t.answered * 100) : 0;
  el.innerHTML = `
    <div class="card level-card">
      <div class="level-badge">${lv.level}</div>
      <div style="flex:1;min-width:0">
        <div class="eyebrow">${tx('tv.level', 'Level')} ${lv.level}</div>
        <div class="h" style="font-family:var(--font-display);font-size:22px;font-weight:700">${esc(tx('lvl.' + lv.title, lv.title))}</div>
        <div class="progress" style="margin-top:8px"><i style="width:${lv.pct}%"></i></div>
        <div class="small muted" style="margin-top:4px">${t.xp} XP · ${lv.need - lv.into} XP → ${tx('tv.level', 'Level')} ${lv.level + 1}</div>
      </div>
    </div>
    <div class="section stat-row">
      <div class="stat"><b>${t.games}</b><span>${tx('tv.games', 'games')}</span></div>
      <div class="stat"><b>${acc}%</b><span>${tx('tv.accuracy', 'accuracy')}</span></div>
      <div class="stat"><b>${Object.values(t.medals).length}</b><span>${tx('tv.medals', 'medals')}</span></div>
    </div>
    <div class="section">
      <a class="mode-card" href="#/trivia/play?mode=daily" style="border-color:var(--gold)">
        <div class="mc-icon">${dailyScore != null ? '✅' : '🎯'}</div><div style="flex:1"><div class="mc-title">${tx('daily')}</div>
        <div class="mc-sub">${dailyScore != null ? `✓ ${dailyScore}/5 · ${tx('tv.tomorrow', 'come back tomorrow')}` : tx('tv.dailysub', '5 questions, the same for everyone today · 2× XP')}</div></div></a>
      <a class="mode-card" href="#/trivia/play?mode=quick"><div class="mc-icon">🎲</div><div><div class="mc-title">${tx('tv.quick', 'Quick Play')}</div><div class="mc-sub">${tx('tv.quicksub', '10 random questions from everywhere')}</div></div></a>
      <a class="mode-card" href="#/trivia/play?mode=lightning"><div class="mc-icon">⚡</div><div><div class="mc-title">${tx('tv.lightning', 'Lightning Round')}</div><div class="mc-sub">${tx('tv.lightsub', '60 seconds. Answer as many as you can')} · ${tx('tv.best', 'Best')}: ${t.lightning}</div></div></a>
      <a class="mode-card" href="#/party" style="border-color:#f06595"><div class="mc-icon">👨‍👩‍👧</div><div><div class="mc-title">${tx('gn.title', 'Family Game Night')}</div><div class="mc-sub">${tx('gn.sub', 'Pass the phone · 2–6 players · keep score')}</div></div></a>
      <a class="mode-card" href="#/trivia/play?mode=hard"><div class="mc-icon">🦉</div><div><div class="mc-title">${tx('tv.scholar', 'Scholar Mode')}</div><div class="mc-sub">${tx('tv.scholarsub', '10 hard questions only')}</div></div></a>
    </div>
    <div class="section"><div class="section-head"><h2>${tx('tv.cats', 'Categories & medals')}</h2></div>
      <p class="small muted" style="margin:-4px 2px 10px">${tx('tv.medalrule', 'Score 6+ for bronze, 8+ for silver, a perfect 10 for gold.')}</p>
      <div class="medal-grid">${data.categories.map(c => {
        const m = t.medals[c.id], n = data.questions.filter(q => q.cat === c.id).length;
        return `<a class="medal ${m ? '' : 'locked'}" href="#/trivia/play?mode=cat&cat=${c.id}" style="${m ? '' : ''}">
          <div class="m-icon">${m ? medalImg(m) : c.icon}</div><div class="m-name" style="color:var(--text)">${esc(c.name)}</div>
          <div class="m-sub">${m ? tx('medal.' + m, m) : n + ' ?'}${t.best[c.id] != null ? ' · ' + tx('tv.best', 'Best') + ' ' + t.best[c.id] : ''}</div></a>`;
      }).join('')}</div>
    </div>
    <div class="section"><a class="btn block" href="#/me/achievements">🏅 ${tx('tv.achievements', 'View all achievements')}</a></div>`;
}

function pick(data, mode, cat) {
  const qs = data.questions;
  if (mode === 'daily') { const r = seeded('daily-' + todayKey()); return shuffle(qs, r).slice(0, 5).map(q => ({ ...q, rnd: r })); }
  if (mode === 'cat') return shuffle(qs.filter(q => q.cat === cat)).slice(0, 10);
  if (mode === 'hard') return shuffle(qs.filter(q => q.d === 3)).slice(0, 10);
  if (mode === 'lightning') return shuffle(qs.filter(q => q.d <= 2));
  return shuffle(qs).slice(0, 10);
}

async function play(ctx, data) {
  const { el, setTitle, query } = ctx;
  const mode = query.mode || 'quick', cat = query.cat;
  const catObj = data.categories.find(c => c.id === cat);
  const titles = { daily: tx('daily'), quick: tx('tv.quick', 'Quick Play'), lightning: tx('tv.lightning', 'Lightning Round'), hard: tx('tv.scholar', 'Scholar Mode'), cat: catObj?.name || '' };
  setTitle(titles[mode]);
  markActive();
  const t = state.trivia;
  if (mode === 'daily' && t.daily[todayKey()] != null) {
    el.innerHTML = `<div class="result-hero"><div class="rh-medal">✅</div><h2>✓ ${t.daily[todayKey()]}/5</h2><p class="muted">${tx('tv.tomorrow', 'come back tomorrow')}</p><a class="btn primary" href="#/trivia/play?mode=quick">${tx('tv.quick', 'Quick Play')}</a></div>`;
    return;
  }
  const qs = pick(data, mode, cat);
  let i = 0, right = 0, run = 0, xp = 0, timeLeft = 60, timer = null, over = false;
  const mult = mode === 'daily' ? 2 : 1;

  if (mode === 'lightning') {
    timer = setInterval(() => {
      timeLeft--; const tEl = el.querySelector('.timer');
      if (tEl) { tEl.textContent = timeLeft + 's'; tEl.classList.toggle('low', timeLeft <= 10); }
      if (timeLeft <= 5 && timeLeft > 0) sfx.play('tick');
      if (timeLeft <= 0) finish();
    }, 1000);
  }

  function show() {
    if (over) return;
    if (i >= qs.length) return finish();
    const q = qs[i];
    const order = shuffle(q.a.map((a, j) => j), q.rnd || Math.random);
    el.innerHTML = `
      <div class="q-head">
        <span class="small muted">${mode === 'lightning' ? `${right} ✓` : `${i + 1}/${qs.length}`}</span>
        <div class="progress"><i style="width:${mode === 'lightning' ? timeLeft / 60 * 100 : i / qs.length * 100}%"></i></div>
        ${mode === 'lightning' ? `<span class="timer">${timeLeft}s</span>` : `<span class="small muted">${xp} XP</span>`}
      </div>
      <div class="eyebrow">${esc(data.categories.find(c => c.id === q.cat)?.name || '')} · ${tx('diff.' + q.d, DIFF[q.d])}${run >= 3 ? ` · 🔥 ${run}` : ''}</div>
      <div class="q-text">${esc(q.q)}</div>
      <div class="answers">${order.map(j => `<button class="answer" data-j="${j}">${esc(q.a[j])}</button>`).join('')}</div>
      <div id="after"></div>`;
    el.querySelectorAll('.answer').forEach(b => b.onclick = () => answer(q, +b.dataset.j, b));
  }

  function answer(q, j, btn) {
    if (over) return;
    el.querySelectorAll('.answer').forEach(x => x.disabled = true);
    const ok = j === q.c;
    t.answered++;
    if (ok) {
      right++; run++; t.correct++;
      const gain = (q.d * 5 + 5 + (run >= 3 ? 2 * (run - 2) : 0)) * mult;
      xp += gain;
      btn.classList.add('correct');
      sfx.play('correct'); sfx.buzz(12);
    } else {
      run = 0;
      btn.classList.add('wrong');
      el.querySelector(`.answer[data-j="${q.c}"]`).classList.add('correct');
      sfx.play('wrong'); sfx.buzz([30, 40, 30]);
    }
    t.streakBest = Math.max(t.streakBest || 0, run);
    save();
    if (mode === 'lightning') { setTimeout(() => { i++; show(); }, ok ? 350 : 900); return; }
    el.querySelector('#after').innerHTML = `<div class="q-explain">${ok ? '✅ <b>' + tx('tv.correct', 'Correct!') + '</b>' : '❌ <b>' + tx('tv.wrong', 'Not quite.') + '</b>'} ${esc(q.why || '')}
      ${q.ref ? ` <a class="ref" href="${bible.readerUrl(q.ref)}">${esc(bible.refLabel(q.ref))} ›</a>` : ''}</div>
      <button class="btn primary block" style="margin-top:14px" id="nextQ">${i + 1 < qs.length ? tx('tv.nextq', 'Next question') : tx('tv.results', 'See results')}</button>`;
    el.querySelector('#nextQ').onclick = () => { i++; show(); };
  }

  function finish() {
    if (over) return; over = true;
    clearInterval(timer);
    const total = mode === 'lightning' ? right : qs.length;
    const perfect = mode !== 'lightning' && right === qs.length;
    if (perfect) xp += 25 * mult;
    const before = level().level;
    t.xp += xp; t.games++;
    if (perfect) t.perfect++;
    let medal = null, newMedal = false;
    if (mode === 'cat') {
      t.best[cat] = Math.max(t.best[cat] || 0, right);
      medal = right >= 10 ? 'gold' : right >= 8 ? 'silver' : right >= 6 ? 'bronze' : null;
      const rank = { bronze: 1, silver: 2, gold: 3 };
      if (medal && (rank[medal] > (rank[t.medals[cat]] || 0))) { t.medals[cat] = medal; newMedal = true; }
    }
    if (mode === 'daily') t.daily[todayKey()] = right;
    if (mode === 'lightning') t.lightning = Math.max(t.lightning, right);
    save();
    const after = level();
    const icon = medal ? medalImg(medal) : perfect ? '💯' : right / Math.max(total, 1) >= .7 ? '🌟' : mode === 'lightning' ? '⚡' : '📖';
    const headline = mode === 'lightning' ? `${right} ✓` : perfect ? tx('tv.perfect', 'Perfect!') : right / total >= .7 ? tx('tv.great', 'Great job!') : right / total >= .4 ? tx('tv.good', 'Good effort!') : tx('tv.keep', 'Keep studying!');
    el.innerHTML = `
      <div class="result-hero">
        <div class="rh-medal">${icon}</div>
        <div class="banner-title">${headline}</div>
        <p class="muted">${mode === 'lightning' ? `60s · ${tx('tv.best', 'Best')} ${t.lightning}` : `${right} / ${total} ✓`}</p>
        <div class="badge-new" style="display:inline-block;font-size:14px;padding:6px 14px">+${xp} XP${mult > 1 ? ' (2×)' : ''}</div>
        ${newMedal ? `<p style="margin-top:14px"><b>${tx('medal.' + medal, medal)} · ${esc(catObj.name)}!</b></p>` : ''}
        ${after.level > before ? `<p style="margin-top:14px"><b>${tx('tv.levelup', 'Level up!')} ${after.level}: ${esc(tx('lvl.' + after.title, after.title))}</b></p>` : ''}
      </div>
      <div class="section grid-2">
        <a class="btn primary" href="#/trivia/play?mode=${mode === 'daily' ? 'quick' : mode}${cat ? '&cat=' + cat : ''}&r=${Date.now()}">${mode === 'daily' ? tx('tv.quick', 'Quick Play') : tx('tv.again', 'Play again')}</a>
        <a class="btn" href="#/trivia">${tx('tab.trivia')}</a>
      </div>`;
    if (perfect || newMedal || after.level > before) confetti(perfect ? 120 : 70);
    sfx.play(after.level > before ? 'levelup' : (perfect || newMedal) ? 'achievement' : 'complete');
  }

  show();
  return () => clearInterval(timer);
}

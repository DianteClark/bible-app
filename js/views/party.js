// Family game night: a pass-the-phone Bible quiz for 2–6 players.
import { t, content, contentLang } from '../i18n.js';
import { esc, shuffle, confetti } from '../ui.js';
import { state, save, markActive } from '../store.js';
import * as bible from '../bible.js';
import * as sfx from '../sfx.js';

const COLORS = ['#f06595', '#1c7ed6', '#20c997', '#f59f00', '#7950f2', '#e8590c'];
const EMO = ['🦁', '🐑', '🐻', '🦊', '🐬', '🦋'];

export async function render({ el, setTitle }) {
  setTitle(t('gn.title', 'Family Game Night'));
  const data = await content('trivia');
  const saved = state.party || {};
  let players = (saved.players || []).length >= 2 ? saved.players.map(p => p.name) : ['', ''];
  let rounds = saved.rounds || 5, cat = saved.cat || 'all', level = saved.level || 'mix';

  const setup = () => {
    el.innerHTML = `
      <div class="gn-hero"><div style="font-size:48px">🎲</div><h2>${t('gn.title', 'Family Game Night')}</h2>
        <p class="muted">${t('gn.intro', 'Take turns answering Bible questions. Pass the phone, keep score, and see who wins!')}</p></div>
      <div class="card stack">
        <b>👥 ${t('gn.players', 'Players')}</b>
        <div id="plist" class="stack">${players.map((n, i) => `<div class="row gn-p" style="gap:8px"><span class="gn-dot" style="background:${COLORS[i]}">${EMO[i]}</span><input class="input" data-i="${i}" value="${esc(n)}" maxlength="16" placeholder="${t('gn.player', 'Player {n}').replace('{n}', i + 1)}" style="flex:1">${players.length > 2 ? `<button class="btn sm ghost" data-rm="${i}" aria-label="${t('r.delete', 'Delete')}">✕</button>` : ''}</div>`).join('')}</div>
        ${players.length < 6 ? `<button class="btn" id="addP">＋ ${t('gn.add', 'Add a player')}</button>` : ''}
      </div>
      <div class="card stack section">
        <b>❓ ${t('gn.rounds', 'Questions each')}</b>
        <div class="chips">${[3, 5, 10].map(n => `<button class="chip ${rounds === n ? 'active' : ''}" data-r="${n}">${n}</button>`).join('')}</div>
        <b>🗂️ ${t('gn.cat', 'Topic')}</b>
        <div class="chips">${[['all', '🌍 ' + t('x.all', 'All')], ...data.categories.map(c => [c.id, `${c.icon} ${c.name}`])].map(([k, l]) => `<button class="chip ${cat === k ? 'active' : ''}" data-c="${k}">${esc(l)}</button>`).join('')}</div>
        <b>🎯 ${t('gn.level', 'Difficulty')}</b>
        <div class="chips">${[['easy', '🙂 ' + t('gn.easy', 'Easy (good for kids)')], ['mix', '🔀 ' + t('gn.mix', 'Mixed')], ['hard', '🔥 ' + t('gn.hard', 'Hard')]].map(([k, l]) => `<button class="chip ${level === k ? 'active' : ''}" data-l="${k}">${l}</button>`).join('')}</div>
      </div>
      <button class="btn primary block big-btn section" id="go">▶ ${t('gn.start', 'Start the game')}</button>`;
    el.querySelectorAll('#plist input').forEach(i => i.oninput = () => { players[+i.dataset.i] = i.value; });
    el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { players.splice(+b.dataset.rm, 1); setup(); });
    el.querySelector('#addP')?.addEventListener('click', () => { players.push(''); setup(); el.querySelectorAll('#plist input')[players.length - 1]?.focus(); });
    el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { rounds = +b.dataset.r; setup(); });
    el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { cat = b.dataset.c; setup(); });
    el.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { level = b.dataset.l; setup(); });
    el.querySelector('#go').onclick = start;
  };

  function start() {
    const ps = players.map((n, i) => ({ name: n.trim() || t('gn.player', 'Player {n}').replace('{n}', i + 1), score: 0, i }));
    let pool = data.questions.filter(q => (cat === 'all' || q.cat === cat) && (level === 'mix' || (level === 'easy' ? q.d <= 1 : q.d >= 2)));
    if (pool.length < ps.length * rounds) pool = data.questions.filter(q => cat === 'all' || q.cat === cat);
    pool = shuffle(pool.slice());
    const total = ps.length * rounds;
    state.party = { players: ps.map(p => ({ name: p.name })), rounds, cat, level }; save();
    let turn = 0;
    const handoff = () => {
      if (turn >= total || !pool.length) return finish();
      const p = ps[turn % ps.length];
      el.innerHTML = `<div class="gn-pass" style="--pc:${COLORS[p.i]}">
        <div class="small muted">${t('gn.q', 'Question {n} of {total}').replace('{n}', turn + 1).replace('{total}', total)}</div>
        <div class="gn-big">${EMO[p.i]}</div>
        <h2>${t('gn.pass', 'Pass the phone to {name}').replace('{name}', `<span>${esc(p.name)}</span>`)}</h2>
        <button class="btn primary big-btn" id="ready">${t('gn.ready', 'I’m ready!')}</button>
        ${scores()}</div>`;
      el.querySelector('#ready').onclick = ask;
    };
    const scores = () => `<div class="gn-scores">${ps.map(x => `<span style="--pc:${COLORS[x.i]}">${EMO[x.i]} ${esc(x.name)} <b>${x.score}</b></span>`).join('')}</div>`;
    function ask() {
      const p = ps[turn % ps.length], q = pool.pop();
      const order = shuffle(q.a.map((a, j) => j));
      el.innerHTML = `<div class="gn-q" style="--pc:${COLORS[p.i]}">
        <div class="row" style="justify-content:space-between"><span class="gn-who">${EMO[p.i]} ${esc(p.name)}</span><span class="small muted">${turn + 1}/${total}</span></div>
        <h2 data-tx lang="${contentLang()}">${esc(q.q)}</h2>
        <div class="stack">${order.map(j => `<button class="kid-answer gn-a" data-j="${j}" data-tx lang="${contentLang()}">${esc(q.a[j])}</button>`).join('')}</div>
        <div id="why"></div></div>`;
      el.querySelectorAll('.gn-a').forEach(b => b.onclick = () => {
        const ok = +b.dataset.j === q.c;
        el.querySelectorAll('.gn-a').forEach(x => { x.disabled = true; if (+x.dataset.j === q.c) x.classList.add('correct'); });
        if (!ok) b.classList.add('wrong');
        if (ok) { p.score++; sfx.play('correct'); } else sfx.play('wrong');
        el.querySelector('#why').innerHTML = `<div class="card section"><b>${ok ? '🎉 ' + t('gn.right', 'Correct! +1') : '💭 ' + t('gn.wrong', 'Not quite.')}</b>
          ${q.why ? `<p class="small" data-tx lang="${contentLang()}" style="margin:6px 0">${esc(q.why)}</p>` : ''}
          ${q.ref ? `<div class="small muted">📖 ${esc(bible.refLabel(q.ref))}</div>` : ''}
          <button class="btn primary block" id="nx" style="margin-top:10px">${turn + 1 >= total ? '🏆 ' + t('gn.results', 'See who won') : t('next') + ' ›'}</button></div>`;
        el.querySelector('#nx').onclick = () => { turn++; handoff(); };
      });
    }
    function finish() {
      markActive();
      const ranked = ps.slice().sort((a, b) => b.score - a.score), top = ranked[0].score;
      const winners = ranked.filter(x => x.score === top);
      confetti(140); sfx.play('complete');
      el.innerHTML = `<div class="gn-hero"><div style="font-size:56px">🏆</div>
        <h2>${winners.length > 1 ? t('gn.tie', 'It’s a tie!') : t('gn.wins', '{name} wins!').replace('{name}', esc(winners[0].name))}</h2></div>
        <div class="stack">${ranked.map((x, k) => `<div class="card row gn-rank" style="--pc:${COLORS[x.i]}"><span class="gn-medal">${x.score === top ? '🥇' : k === 1 || ranked[k - 1].score === x.score ? '🥈' : '🥉'}</span><span>${EMO[x.i]}</span><b style="flex:1">${esc(x.name)}</b><b>${x.score}</b></div>`).join('')}</div>
        <div class="grid-2 section"><button class="btn primary" id="again">🔁 ${t('gn.again', 'Play again')}</button><button class="btn" id="setup">⚙️ ${t('gn.change', 'Change players')}</button></div>`;
      el.querySelector('#again').onclick = start;
      el.querySelector('#setup').onclick = setup;
    }
    handoff();
  }
  setup();
}

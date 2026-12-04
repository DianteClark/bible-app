// Prayer journal: keep requests, mark them answered, look back on God's faithfulness.
import { esc, sheet, toast, confetti, todayKey } from '../ui.js';
import { state, save, markActive } from '../store.js';
import { t, lang } from '../i18n.js';

const CATS = [['me', '🙋', 'Me'], ['family', '👨‍👩‍👧', 'Family'], ['friends', '🤝', 'Friends'], ['church', '⛪', 'Church'], ['world', '🌍', 'World'], ['thanks', '🙏', 'Thanks']];
const catName = c => t('pr.c.' + c[0], c[2]);
const list = () => (state.prayers ||= []);
const fmt = ts => new Date(ts).toLocaleDateString(lang(), { month: 'short', day: 'numeric', year: 'numeric' });

export async function render({ el, setTitle, setActions, query }) {
  setTitle(t('pr.title', 'Prayer Journal'));
  const tab = query.tab || 'praying';
  const ps = list();
  const praying = ps.filter(p => !p.ans), answered = ps.filter(p => p.ans);
  const shown = (tab === 'answered' ? answered : praying).slice().sort((a, b) => (b.ans || b.t) - (a.ans || a.t));
  const today = new Date().toDateString();
  el.innerHTML = `
    <div class="card prayer-hero">
      <div class="row"><div style="flex:1"><div class="eyebrow">${t('pr.verse', 'Philippians 4:6')}</div>
      <p style="margin:6px 0 0">${t('pr.verseText', 'Don’t worry about anything; instead, pray about everything.')}</p></div><span style="font-size:40px">🙏</span></div>
      <div class="stat-row" style="margin-top:12px"><div class="stat"><b>${praying.length}</b><span>${t('pr.praying', 'Praying')}</span></div><div class="stat"><b>${answered.length}</b><span>${t('pr.answered', 'Answered')}</span></div><div class="stat"><b>${ps.filter(p => p.last && new Date(p.last).toDateString() === today).length}</b><span>${t('pr.today', 'Prayed today')}</span></div></div>
    </div>
    <button class="btn primary block" id="add" style="margin-top:14px">＋ ${t('pr.add', 'New prayer request')}</button>
    <div class="grid-2" style="margin-top:10px"><a class="btn" href="#/pray">🙏 ${t('dp.title', 'Daily Prayer')}</a><a class="btn" href="#/pray?s=help">🤲 ${t('hp.short', 'Hard days')}</a></div>
    <div class="grid-2" style="margin-top:8px"><button class="btn" id="ptOpen">⏱ ${t('pt.title', 'Prayer timer')}</button><a class="btn" href="#/buddy">🤝 ${t('bd.title', 'Prayer Buddy')}</a></div>
    <div class="chips" style="margin-top:14px"><a class="chip ${tab === 'praying' ? 'active' : ''}" href="#/prayer">🕯️ ${t('pr.praying', 'Praying')} ${praying.length}</a><a class="chip ${tab === 'answered' ? 'active' : ''}" href="#/prayer?tab=answered">✨ ${t('pr.answered', 'Answered')} ${answered.length}</a></div>
    <div class="stack" style="margin-top:12px">${shown.length ? shown.map(p => {
      const c = CATS.find(c => c[0] === p.cat) || CATS[0];
      return `<div class="card prayer ${p.ans ? 'ans' : ''}" data-id="${p.id}">
        <div class="row"><span class="chip sm">${c[1]} ${esc(catName(c))}</span><span class="spacer"></span><span class="small muted">${fmt(p.t)}</span></div>
        <p class="pr-text">${esc(p.text)}</p>
        ${p.ans ? `<div class="pr-answer">✨ <b>${t('pr.answeredOn', 'Answered')} ${fmt(p.ans)}</b>${p.ansNote ? `<br>${esc(p.ansNote)}` : ''}</div>` : `<div class="small muted">${p.count ? `🕯️ ${t('pr.prayedN', 'Prayed')} ${p.count}× · ${fmt(p.last)}` : ''}</div>`}
        <div class="row" style="margin-top:8px;gap:8px">
          ${p.ans ? '' : `<button class="btn sm" data-a="pray">🕯️ ${t('pr.iprayed', 'I prayed')}</button><button class="btn sm primary" data-a="ans">✨ ${t('pr.markans', 'Answered!')}</button>`}
          <span class="spacer"></span><button class="btn sm ghost" data-a="edit">✎</button></div>
      </div>`;
    }).join('') : `<div class="empty"><div class="big">${tab === 'answered' ? '✨' : '🕯️'}</div>${tab === 'answered' ? t('pr.noans', 'Answered prayers will show up here. It’s a great place to look back on God’s faithfulness.') : t('pr.none', 'Write down what’s on your heart. You can come back and pray through your list any time.')}</div>`}</div>`;

  el.querySelector('#ptOpen').onclick = () => import('../praytimer.js').then(m => m.open());
  el.querySelector('#add').onclick = () => edit();
  el.querySelectorAll('[data-id]').forEach(card => {
    const p = ps.find(x => x.id === card.dataset.id);
    card.querySelector('[data-a="pray"]')?.addEventListener('click', () => { p.count = (p.count || 0) + 1; p.last = Date.now(); (state.prayDays ||= {})[todayKey()] = 1; markActive(); save(); toast('🕯️ ' + t('pr.amen', 'Amen')); rerender(); });
    card.querySelector('[data-a="ans"]')?.addEventListener('click', () => answer(p));
    card.querySelector('[data-a="edit"]').addEventListener('click', () => edit(p));
  });
  const rerender = () => render({ el, setTitle, setActions, query });

  function edit(p) {
    const s = sheet(`<h3>${p ? t('pr.edit', 'Edit prayer') : t('pr.add', 'New prayer request')}</h3>
      <textarea class="input" id="txt" placeholder="${t('pr.ph', 'What would you like to pray about?')}">${esc(p?.text || '')}</textarea>
      <div class="chips" style="margin-top:10px">${CATS.map(c => `<button class="chip ${(p?.cat || 'me') === c[0] ? 'active' : ''}" data-cat="${c[0]}">${c[1]} ${esc(catName(c))}</button>`).join('')}</div>
      <div class="row" style="margin-top:14px">${p ? `<button class="btn" id="del">${t('r.delete', 'Delete')}</button>` : ''}<span class="spacer"></span><button class="btn primary" id="ok">${t('save')}</button></div>`);
    let cat = p?.cat || 'me';
    s.el.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { cat = b.dataset.cat; s.el.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('active', x === b)); });
    const ta = s.el.querySelector('#txt'); setTimeout(() => ta.focus(), 300);
    s.el.querySelector('#ok').onclick = () => {
      const text = ta.value.trim(); if (!text) return;
      if (p) Object.assign(p, { text, cat }); else list().push({ id: Date.now().toString(36), text, cat, t: Date.now() });
      markActive(); save(); s.close(); rerender();
    };
    s.el.querySelector('#del')?.addEventListener('click', () => { state.prayers = list().filter(x => x !== p); save(); s.close(); rerender(); });
  }
  function answer(p) {
    const s = sheet(`<h3>✨ ${t('pr.howans', 'How did God answer?')}</h3><p class="small muted">${t('pr.optional', 'Optional, but you’ll love reading this later.')}</p>
      <textarea class="input" id="note"></textarea><button class="btn primary block" id="ok" style="margin-top:12px">${t('pr.markans', 'Answered!')}</button>`);
    s.el.querySelector('#ok').onclick = () => { p.ans = Date.now(); p.ansNote = s.el.querySelector('#note').value.trim(); save(); s.close(); confetti(90); rerender(); };
  }
}

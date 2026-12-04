// Accountability buddy: you and one or two friends see each other's streaks and send encouragement.
// Built on the shared-group sync (a group whose plan id is 'buddy').
import { t, lang } from '../i18n.js';
import { esc, toast, share } from '../ui.js';
import { state, save, streak } from '../store.js';
import * as G from '../groups.js';

const PID = 'buddy';
const QUICK = () => [
  ['🙏', t('bd.q1', 'Praying for you today')],
  ['💪', t('bd.q2', 'Keep going, you’ve got this!')],
  ['📖', t('bd.q3', 'Want to read the same chapter today?')],
  ['❤️', t('bd.q4', 'Thinking of you')],
  ['🎉', t('bd.q5', 'So proud of your streak!')],
];
const ago = ts => {
  const d = Math.floor((Date.now() - ts) / 864e5);
  if (d <= 0) return t('bd.today', 'active today');
  try { return new Intl.RelativeTimeFormat(lang(), { numeric: 'auto' }).format(-d, 'day'); } catch { return `${d}d`; }
};
const url = code => `${location.origin}${location.pathname}#/buddy?join=${code}`;

export async function render({ el, setTitle, query }) {
  setTitle(t('bd.title', 'Prayer Buddy'));
  if (!G.enabled()) { el.innerHTML = `<div class="empty">${t('sy.server', "Couldn't reach the sync server. Try again in a moment.")}</div>`; return; }
  const askName = () => `<label class="jr-field card"><b>${t('bd.yourname', 'Your name (so your buddy knows it’s you)')}</b><input class="input" id="bdName" value="${esc(state.name || '')}" maxlength="24"></label>`;
  const takeName = () => { const n = el.querySelector('#bdName')?.value.trim(); if (n) { state.name = n; save(); } return !!state.name; };

  const intro = () => {
    el.innerHTML = `<div class="gn-hero"><div style="font-size:52px">🤝</div><h2>${t('bd.title', 'Prayer Buddy')}</h2>
      <p class="muted">${t('bd.intro', 'Pair up with a friend. You’ll see each other’s streaks, cheer each other on and pray for each other. Only your name, streak and the messages you send are shared.')}</p></div>
      ${askName()}
      ${query.join ? `<button class="btn primary block big-btn section" id="join">🤝 ${t('bd.join', 'Join your buddy')}</button>` : `<button class="btn primary block big-btn section" id="start">✨ ${t('bd.start', 'Invite a buddy')}</button>`}`;
    el.querySelector('#start')?.addEventListener('click', async e => {
      if (!takeName()) return toast(t('kp.needname', 'Type a name first'));
      e.target.disabled = true;
      try { const { code } = await G.create(PID, streak()); show(); share({ title: t('bd.title', 'Prayer Buddy'), text: t('bd.invite', 'Be my prayer buddy on Lamp? We can cheer each other on.'), url: url(code) }); }
      catch (err) { toast(err.message); e.target.disabled = false; }
    });
    el.querySelector('#join')?.addEventListener('click', async e => {
      if (!takeName()) return toast(t('kp.needname', 'Type a name first'));
      e.target.disabled = true;
      try { await G.join(PID, String(query.join).toUpperCase(), streak()); history.replaceState(null, '', '#/buddy'); show(); }
      catch (err) { toast(err.message); e.target.disabled = false; }
    });
  };

  async function show() {
    el.innerHTML = '<div class="spinner"></div>';
    let g;
    try { G.push(PID, streak()); g = await G.load(PID); } catch (e) { el.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
    if (!g) return intro();
    const me = G.myId(), code = G.codeFor(PID);
    const members = Object.entries(g.members).sort(([a], [b]) => (a === me ? -1 : b === me ? 1 : 0));
    const others = members.filter(([id]) => id !== me);
    el.innerHTML = `
      <div class="bd-people">${members.map(([id, m]) => `<div class="card bd-p ${id === me ? 'me' : ''}"><div class="bd-av">${id === me ? '🙂' : '🤝'}</div><b>${esc(m.n)}${id === me ? ` <span class="muted small">(${t('bd.you', 'you')})</span>` : ''}</b><div class="bd-streak">${id === me ? streak() : m.d || 0}🔥</div><small class="muted">${id === me ? t('bd.today', 'active today') : ago(m.t)}</small></div>`).join('')}</div>
      ${others.length ? '' : `<div class="card section center"><p>${t('bd.waiting', 'Waiting for your buddy to join. Send them the link:')}</p><button class="btn primary" id="inv">↗ ${t('bd.send', 'Send invite')}</button><div class="tiny muted" style="margin-top:6px">${t('gr.code', 'Code')}: <b>${esc(code)}</b></div></div>`}
      <div class="section"><div class="section-head"><h2>💬 ${t('bd.cheer', 'Cheer them on')}</h2></div>
        <div class="chips">${QUICK().map(([e, q]) => `<button class="chip" data-q="${esc(e + ' ' + q)}">${e} ${esc(q)}</button>`).join('')}</div>
        <div class="row" style="gap:8px;margin-top:10px"><input class="input" id="msg" maxlength="240" placeholder="${t('bd.write', 'Write a message or prayer request…')}" style="flex:1"><button class="btn primary" id="send">${t('bd.sendmsg', 'Send')}</button></div></div>
      <div class="section bd-notes">${g.notes.slice().reverse().slice(0, 30).map(n => `<div class="bd-note ${n.id === me ? 'mine' : ''}"><b>${esc(n.n)}</b><p>${esc(n.text)}</p><small class="muted">${new Date(n.t).toLocaleString(lang(), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</small></div>`).join('') || `<p class="small muted center">${t('bd.nonotes', 'No messages yet. Say hello!')}</p>`}</div>
      <div class="row section" style="gap:8px"><button class="btn sm" id="refresh">↻ ${t('bd.refresh', 'Refresh')}</button>${others.length ? `<button class="btn sm" id="inv">＋ ${t('bd.another', 'Invite another')}</button>` : ''}<span class="spacer"></span><button class="btn sm ghost" id="leave">${t('gr.leave', 'Leave group')}</button></div>`;
    const send = async text => { if (!text.trim()) return; try { await G.note(PID, text.trim()); toast('💌 ' + t('bd.sent', 'Sent')); show(); } catch (e) { toast(e.message); } };
    el.querySelectorAll('[data-q]').forEach(b => b.onclick = () => send(b.dataset.q));
    el.querySelector('#send').onclick = () => send(el.querySelector('#msg').value);
    el.querySelector('#msg').onkeydown = e => { if (e.key === 'Enter') send(e.target.value); };
    el.querySelectorAll('#inv').forEach(b => b.onclick = () => share({ title: t('bd.title', 'Prayer Buddy'), text: t('bd.invite', 'Be my prayer buddy on Lamp? We can cheer each other on.'), url: url(code) }));
    el.querySelector('#refresh').onclick = show;
    el.querySelector('#leave').onclick = async () => { if (!confirm(t('bd.leaveq', 'Stop being buddies? Your messages will disappear for you.'))) return; await G.leave(PID); intro(); };
    state.buddySeen = Date.now(); save();
  }
  if (query.join && G.codeFor(PID) !== String(query.join).toUpperCase()) intro();
  else show();
}

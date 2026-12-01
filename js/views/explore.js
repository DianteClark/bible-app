// Explore hub: connections, timeline, calendar & feasts, Book of Enoch, names of God, people, Jesus.
import { t, content, lang } from '../i18n.js';
import { esc, verseHtml, sheet } from '../ui.js';
import { save } from '../store.js';
import * as bible from '../bible.js';
import { explore as exploreStats } from '../achievements.js';

const SECTIONS = [
  { id: 'connections', icon: '🧵', title: 'Old ↔ New Connections', sub: 'Prophecies, pictures and themes that tie the Testaments together', color: '#7950f2' },
  { id: 'timeline', icon: '🕰️', title: 'Bible Timeline', sub: 'From Creation to Revelation, era by era', color: '#f08c00' },
  { id: 'calendar', icon: '🌙', title: 'Hebrew Calendar & Feasts', sub: 'The biblical months, festivals and how they point to Jesus', color: '#1098ad' },
  { id: 'enoch', icon: '📕', title: 'The Book of Enoch', sub: 'Watchers, archangels, the Son of Man and how it connects to the Bible', color: '#c2255c' },
  { id: 'jesus', icon: '✝️', title: 'Jesus: Sayings, Parables & Miracles', sub: '"I am" statements, 22 parables and 20 miracles', color: '#e8590c' },
  { id: 'names', icon: '✨', title: 'Names of God', sub: 'Elohim, El Shaddai, Jehovah Jireh and more', color: '#2f9e44' },
  { id: 'people', icon: '👥', title: "Who's Who", sub: '100+ people you meet in the Bible', color: '#1971c2' },
];

function seen(id) { const e = exploreStats(); e.sections ||= {}; if (!e.sections[id]) { e.sections[id] = Date.now(); save(); } }

export async function render(ctx) {
  const { el, setTitle, params } = ctx;
  const sub = params[0];
  if (sub) { if (!VIEWS[sub]) { location.replace('#/explore'); return; } seen(sub); return VIEWS[sub](ctx); }
  setTitle(t('tab.explore'));
  const e = exploreStats(); e.sections ||= {};
  el.innerHTML = `
    <div class="explore-hero">
      <div class="eyebrow">${t('godeeper')}</div>
      <h2>${t('x.title', 'Explore the Bible')}</h2>
      <p>${t('x.sub', 'Connections, history, feasts, ancient books and the people behind the story.')}</p>
    </div>
    <a class="kids-banner pop" href="#/kids">
      <span class="kb-emoji">🧸</span>
      <span><b>${t('kids')}</b><br><span class="small">${t('h.kidssub', 'Stories, quizzes & memory verses for little ones')}</span></span>
      <span class="chev">›</span>
    </a>
    <a class="kids-banner pop" href="#/maps" style="background:linear-gradient(120deg,#1971c2,#1098ad);box-shadow:0 12px 26px -12px rgba(25,113,194,.7)">
      <span class="kb-emoji">🗺️</span>
      <span><b>${t('mp.title', 'Bible Maps')}</b><br><span class="small">${t('mp.banner', "Follow Abraham, the Exodus, Jesus and Paul's journeys")}</span></span>
      <span class="chev">›</span>
    </a>
    <a class="kids-banner pop" href="#/dict" style="background:linear-gradient(120deg,#5f3dc4,#ae3ec9);box-shadow:0 12px 26px -12px rgba(95,61,196,.7)">
      <span class="kb-emoji">📖</span>
      <span><b>${t('sb.dict', 'Bible Dictionary')}</b><br><span class="small">${t('sb.banner', 'Look up any person, place or idea in the Bible')}</span></span>
      <span class="chev">›</span>
    </a>
    <div class="explore-grid">${SECTIONS.map((s, i) => `
      <a class="explore-card pop" style="--c:${s.color};animation-delay:${i * 40}ms" href="#/explore/${s.id}">
        <span class="ec-icon">${s.icon}</span>
        <span class="ec-title">${esc(t('x.' + s.id, s.title))}</span>
        <span class="ec-sub">${esc(t('x.' + s.id + '.sub', s.sub))}</span>
        ${e.sections[s.id] ? '<span class="ec-check">✓</span>' : ''}
      </a>`).join('')}</div>`;
}

const refLink = (r, cls = 'chip') => `<a class="${cls}" href="${bible.readerUrl(r)}">${esc(bible.refLabel(r))}</a>`;
async function verseText(ref) {
  try { const p = await bible.passage(ref); return p.verses.map(v => verseHtml(v.text)).join(' '); } catch { return ''; }
}

const VIEWS = {
  async connections({ el, setTitle, query }) {
    setTitle(t('x.connections', 'Old ↔ New Connections'));
    const data = await content('connections');
    const cat = query.c || 'all';
    const items = data.items.filter(i => cat === 'all' || i.cat === cat);
    el.innerHTML = `<p class="muted">${esc(data.intro)}</p>
      <div class="chips"><a class="chip ${cat === 'all' ? 'active' : ''}" href="#/explore/connections">${t('x.all', 'All')} ${data.items.length}</a>${data.categories.map(c => `<a class="chip ${cat === c.id ? 'active' : ''}" href="#/explore/connections?c=${c.id}">${c.icon} ${esc(c.name)}</a>`).join('')}</div>
      ${cat !== 'all' ? `<p class="small muted">${esc(data.categories.find(c => c.id === cat).about)}</p>` : ''}
      <div class="stack">${items.map((it, i) => `
        <button class="conn-card pop" data-i="${data.items.indexOf(it)}" style="animation-delay:${Math.min(i, 12) * 30}ms">
          <div class="conn-refs"><span class="conn-ot">${esc(bible.refLabel(it.ot))}</span><span class="conn-arrow">→</span><span class="conn-nt">${esc(bible.refLabel(it.nt))}</span></div>
          <div class="conn-title">${esc(it.title)}</div>
          <div class="small muted">${esc(data.categories.find(c => c.id === it.cat).name)}</div>
        </button>`).join('')}</div>`;
    el.querySelectorAll('[data-i]').forEach(b => b.onclick = async () => {
      const it = data.items[+b.dataset.i];
      const s = sheet(`<h3>${esc(it.title)}</h3><p>${esc(it.summary)}</p>
        <div class="conn-pair"><div class="conn-side ot"><div class="eyebrow">${t('x.ot', 'Old Testament')}</div><a class="kbd-ref" href="${bible.readerUrl(it.ot)}">${esc(bible.refLabel(it.ot))} ›</a><div class="cb-text" id="otText"><div class="spinner"></div></div></div>
        <div class="conn-side nt"><div class="eyebrow">${t('x.nt', 'New Testament')}</div><a class="kbd-ref" href="${bible.readerUrl(it.nt)}">${esc(bible.refLabel(it.nt))} ›</a><div class="cb-text" id="ntText"><div class="spinner"></div></div></div></div>`);
      const [o, n] = await Promise.all([verseText(it.ot), verseText(it.nt)]);
      s.el.querySelector('#otText').innerHTML = o; s.el.querySelector('#ntText').innerHTML = n;
      s.el.querySelectorAll('a').forEach(a => a.addEventListener('click', () => s.close()));
    });
  },

  async timeline({ el, setTitle }) {
    setTitle(t('x.timeline', 'Bible Timeline'));
    const data = await content('timeline');
    el.innerHTML = `<p class="small muted">${esc(data.note)}</p>
      <div class="chips">${data.eras.map(e => `<a class="chip" href="#era-${e.id}" style="border-color:${e.color}">${esc(e.title)}</a>`).join('')}</div>
      <div class="timeline">${data.eras.map(era => `
        <div class="tl-era" id="era-${era.id}" style="--c:${era.color}">
          <div class="tl-era-head"><span class="tl-era-title">${esc(era.title)}</span><span class="small muted">${esc(era.range)}</span></div>
          ${data.events.map((ev, i) => [ev, ev.ord ?? i]).filter(([ev]) => ev.era === era.id).sort((a, b) => a[1] - b[1]).map(([ev]) => `
            <div class="tl-event pop">
              <span class="tl-dot"></span>
              <div class="tl-when">${esc(ev.when)}</div>
              <div class="tl-title">${esc(ev.title)}</div>
              <div class="tl-text">${esc(ev.text)}</div>
              <div class="row wrap" style="gap:6px;margin-top:6px">${ev.refs.map(r => refLink(r, 'chip sm-chip')).join('')}${ev.story ? `<a class="chip sm-chip story-chip" href="#/story/${ev.story}">🧭 ${t('x.story', 'Story')}</a>` : ''}</div>
            </div>`).join('')}
        </div>`).join('')}</div>`;
    el.querySelectorAll('a[href^="#era-"]').forEach(a => a.onclick = e => { e.preventDefault(); el.querySelector(a.getAttribute('href')).scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  },

  async calendar({ el, setTitle }) {
    setTitle(t('x.calendar', 'Hebrew Calendar & Feasts'));
    const data = await content('calendar');
    let hebrewToday = '', curMonth = '';
    try {
      hebrewToday = new Intl.DateTimeFormat((lang() === 'he' ? 'he' : lang()) + '-u-ca-hebrew', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
      curMonth = new Intl.DateTimeFormat('en-u-ca-hebrew', { month: 'long' }).format(new Date());
    } catch { }
    const norm = s => s.toLowerCase().replace(/[^a-z]/g, '').replace('heshvan', 'cheshvan').replace('iyar', 'iyyar').replace(/adar(i|ii)$/, 'adar');
    const feast = id => data.feasts.find(f => f.id === id);
    el.innerHTML = `
      ${hebrewToday ? `<div class="today-hebrew pop"><div class="eyebrow">${t('x.today', 'Today on the Hebrew calendar')}</div><div class="th-date">${esc(hebrewToday)}</div><div class="small">${esc(new Date().toLocaleDateString(lang(), { weekday: 'long', month: 'long', day: 'numeric' }))}</div></div>` : ''}
      <p class="muted">${esc(data.intro)}</p>
      <div class="section-head"><h2>${t('x.months', 'The 12 months')}</h2></div>
      <div class="month-grid">${data.months.map(m => {
        const cur = curMonth && norm(curMonth) === norm(m.name);
        return `<button class="month-card pop ${cur ? 'current' : ''}" data-m="${m.n}">
          <span class="mc-num">${m.n}</span><span class="mc-name">${esc(m.name)}</span><span class="mc-modern">${esc(m.modern)}</span>
          ${m.feasts.length ? `<span class="mc-feast">🎉 ${m.feasts.map(f => esc(feast(f).name)).join(', ')}</span>` : ''}${cur ? `<span class="badge-new">${t('x.now', "Now")}</span>` : ''}</button>`;
      }).join('')}</div>
      <div class="section-head" style="margin-top:26px"><h2>${t('x.feastsT', 'Feasts of the LORD')}</h2></div>
      <p class="small muted" style="margin-top:-4px">${t('x.feastsSub', "Leviticus 23 lists God's appointed festivals. Christians see each one as a picture that Jesus fulfills.")}</p>
      <div class="list">${data.feasts.map(f => `<button class="list-item" data-f="${f.id}"><span class="feast-dot"></span><div class="li-main"><div class="li-title">${esc(f.name)} <span class="small muted">· ${esc(f.hebrew)}</span></div><div class="li-sub">${esc(f.when)}</div></div><span class="chev">›</span></button>`).join('')}</div>`;
    const feastSheet = f => {
      const s = sheet(`<div class="eyebrow">${esc(f.hebrew)} · ${esc(f.when)}</div><h3>${esc(f.name)}</h3><p>${esc(f.about)}</p>
        <div class="reflect" style="font-style:normal"><b>✝️ ${t('x.pointing', 'Pointing to Jesus')}:</b> ${esc(f.jesus)}</div>
        <div class="row wrap" style="margin-top:14px">${f.refs.map(r => refLink(r)).join('')}</div>`);
      s.el.querySelectorAll('a').forEach(a => a.addEventListener('click', () => s.close()));
    };
    el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => feastSheet(feast(b.dataset.f)));
    el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
      const m = data.months.find(x => x.n === +b.dataset.m);
      const s = sheet(`<div class="eyebrow">${m.n}${m.old ? ` · ${esc(m.old)}` : ''}</div><h3>${esc(m.name)}</h3>
        <p class="small muted" style="margin-top:-8px">${esc(m.modern)} · ${esc(m.season)}</p><p>${esc(m.about)}</p>
        ${m.feasts.length ? `<div class="list" style="margin:10px 0">${m.feasts.map(id => `<button class="list-item" data-f="${id}"><span>🎉</span><div class="li-main"><div class="li-title">${esc(feast(id).name)}</div><div class="li-sub">${esc(feast(id).when)}</div></div><span class="chev">›</span></button>`).join('')}</div>` : ''}
        <div class="row wrap">${m.refs.map(r => refLink(r)).join('')}</div>`);
      s.el.querySelectorAll('[data-f]').forEach(x => x.onclick = () => feastSheet(feast(x.dataset.f)));
      s.el.querySelectorAll('a').forEach(a => a.addEventListener('click', () => s.close()));
    });
  },

  async enoch({ el, setTitle }) {
    setTitle(t('x.enoch', 'The Book of Enoch'));
    const d = await content('enoch');
    const xl = (x, label) => { const [c, v] = x.split('.'); return `<a class="chip" href="#/x/1-enoch/${c}?v=${v}">${esc(label || `1 Enoch ${c}:${v}`)}</a>`; };
    explore().lost++; save();
    el.innerHTML = `
      <div class="enoch-hero pop"><div class="eh-icon">📕</div><h2>${esc(d.title)}</h2><p>${esc(d.tagline)}</p>
        <a class="btn primary" href="#/x/1-enoch/1">${t('start')} ›</a></div>
      <div class="section card"><table class="facts">${d.facts.map(f => `<tr><th>${esc(f.k)}</th><td>${esc(f.v)}</td></tr>`).join('')}</table></div>
      <div class="section card"><h2 class="h">${t('e.who', 'Who was Enoch?')}</h2><p>${esc(d.who)}</p><h2 class="h" style="margin-top:14px">${t('e.why', 'Why read it?')}</h2><p>${esc(d.why)}</p></div>
      <div class="section"><div class="section-head"><h2>${t('e.five', 'The five books inside Enoch')}</h2></div>
        ${d.sections.map((s, i) => `<details class="enoch-sec pop" ${i === 0 ? 'open' : ''}><summary><span class="es-icon">${s.icon}</span><span><b>${esc(s.title)}</b><br><span class="small muted">${t('chs', 'chapters')} ${esc(s.chapters)}</span></span></summary>
          <p>${esc(s.about)}</p>
          <div class="small muted" style="margin-bottom:6px">${t('e.key', 'Key passages')}</div>
          <div class="row wrap" style="gap:6px">${s.highlights.map(h => xl(h.x, h.label)).join('')}</div>
          <a class="btn sm" style="margin-top:12px" href="#/x/1-enoch/${s.from}">${t('e.readsec', 'Read this section')} ›</a></details>`).join('')}</div>
      <div class="section"><div class="section-head"><h2>${t('e.angels', 'The seven archangels')}</h2></div><p class="small muted" style="margin-top:-4px">${t('e.angelsSub', 'Named in 1 Enoch 20. Only Michael and Gabriel are named in the Protestant Bible; Raphael appears in Tobit.')}</p>
        <div class="list">${d.angels.map(a => { const [c, v] = a.x.split('.'); return `<a class="list-item" href="#/x/1-enoch/${c}?v=${v}"><span>🪽</span><div class="li-main"><div class="li-title">${esc(a.name)}</div><div class="li-sub">${esc(a.role)}</div></div><span class="chev">›</span></a>`; }).join('')}</div></div>
      <div class="section"><div class="section-head"><h2>${t('e.watchers', 'The Watchers')}</h2></div><p class="small muted" style="margin-top:-4px">${t('e.watchersSub', 'Leaders of the fallen angels in the Book of the Watchers (chapters 6–8).')}</p>
        <div class="list">${d.watchers.map(w => `<div class="list-item"><span>👁️</span><div class="li-main"><div class="li-title">${esc(w.name)}</div><div class="li-sub">${esc(w.role)}</div></div></div>`).join('')}</div></div>
      <div class="section"><div class="section-head"><h2>${t('e.bible', 'Where it touches the Bible')}</h2></div>
        <div class="list">${d.bible.map(b => `<a class="list-item" href="${bible.readerUrl(b.ref)}"><span>📖</span><div class="li-main"><div class="li-title">${esc(bible.refLabel(b.ref))}</div><div class="li-sub">${esc(b.note)}</div></div><span class="chev">›</span></a>`).join('')}</div></div>
      <div class="section"><div class="section-head"><h2>${t('e.related', 'Related books')}</h2></div>
        <div class="list">${d.also.map(a => `<a class="list-item" href="#/xbook/${a.id}"><span>🗝️</span><div class="li-main"><div class="li-title">${esc(a.name)}</div><div class="li-sub">${esc(a.note)}</div></div><span class="chev">›</span></a>`).join('')}</div></div>
      <p class="small muted center" style="margin-top:20px">${t('e.disclaimer', 'Not part of the Bible for most churches. Included here as an important ancient writing.')}</p>`;
    function explore() { return exploreStats(); }
  },

  async jesus({ el, setTitle, query }) {
    setTitle(t('x.jesus', 'Jesus: Sayings, Parables & Miracles'));
    const d = await content('jesus');
    const tab = query.t || 'iam';
    const tabs = [['iam', '🗣️ ' + t('j.iam', '"I am"')], ['parables', '📖 ' + t('x.parables', 'Parables')], ['miracles', '✨ ' + t('j.miracles', 'Miracles')]];
    const list = d[tab];
    el.innerHTML = `<div class="chips">${tabs.map(([k, v]) => `<a class="chip ${tab === k ? 'active' : ''}" href="#/explore/jesus?t=${k}">${v}</a>`).join('')}</div>
      <div class="list">${list.map(it => `<a class="list-item" href="${bible.readerUrl(it.ref)}"><div class="li-main"><div class="li-title">${esc(it.title)}</div><div class="li-sub">${esc(it.about)}${it.kind ? ` · <b>${esc(it.kind)}</b>` : ''}</div></div><span class="kbd-ref small">${esc(bible.refLabel(it.ref))}</span></a>`).join('')}</div>`;
  },

  async names({ el, setTitle }) {
    setTitle(t('x.names', 'Names of God'));
    const d = await content('names');
    el.innerHTML = `<p class="muted">${esc(d.intro)}</p><div class="name-grid">${d.names.map((n, i) => `
      <a class="name-card pop" href="${bible.readerUrl(n.ref)}" style="animation-delay:${Math.min(i, 12) * 30}ms"><div class="nc-name">${esc(n.name)}</div><div class="nc-meaning">${esc(n.meaning)}</div><div class="small">${esc(n.about)}</div><div class="kbd-ref small" style="margin-top:6px">${esc(bible.refLabel(n.ref))} ›</div></a>`).join('')}</div>`;
  },

  async people({ el, setTitle }) {
    setTitle(t('x.people', "Who's Who"));
    const d = await content('people');
    let tf = 'all';
    el.innerHTML = `<input class="input" id="pq" placeholder="${t('search')}…" style="margin-bottom:10px">
      <div class="chips" id="pt">${[['all', t('x.all', 'All') + ' ' + d.people.length], ['ot', t('x.ot', 'Old Testament')], ['nt', t('x.nt', 'New Testament')]].map(([k, l]) => `<button class="chip ${k === 'all' ? 'active' : ''}" data-tf="${k}">${l}</button>`).join('')}</div>
      <div class="people-grid" id="pg"></div>`;
    el.querySelectorAll('[data-tf]').forEach(b => b.onclick = () => { tf = b.dataset.tf; el.querySelectorAll('[data-tf]').forEach(x => x.classList.toggle('active', x === b)); draw(el.querySelector('#pq').value.trim().toLowerCase()); });
    const draw = q => {
      el.querySelector('#pg').innerHTML = d.people.filter(p => (tf === 'all' || p.t === tf) && (!q || (p.name + p.role + p.about).toLowerCase().includes(q))).map(p => `
        <button class="person-card pop" data-n="${esc(p.name)}"><span class="pc-emoji">${p.emoji}</span><span class="pc-name">${esc(p.name)}</span><span class="pc-role">${esc(p.role)}</span></button>`).join('');
      el.querySelectorAll('[data-n]').forEach(b => b.onclick = () => {
        const p = d.people.find(x => x.name === b.dataset.n);
        const s = sheet(`<div style="font-size:48px">${p.emoji}</div><h3>${esc(p.name)}</h3><div class="eyebrow">${esc(p.role)}</div><p>${esc(p.about)}</p>
          ${p.facts ? `<ul class="facts">${p.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
          ${p.lesson ? `<div class="reflect">💡 ${esc(p.lesson)}</div>` : ''}
          <div class="row wrap" style="margin-top:12px">${refLink(p.ref)}${p.story ? `<a class="chip story-chip" href="#/story/${p.story}">🧭 ${t('x.story', 'Story')}</a>` : ''}</div>`);
        s.el.querySelectorAll('a').forEach(a => a.addEventListener('click', () => s.close()));
      });
    };
    draw('');
    el.querySelector('#pq').oninput = e => draw(e.target.value.trim().toLowerCase());
  },
};

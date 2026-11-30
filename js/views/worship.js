// Worship: live Christian radio, artist players, and paste-any-link player.
// Music never streams from this app's server; it plays through official embeds
// (Spotify, YouTube, Apple Music, SoundCloud) or the stations' own public streams.
import { $, esc, getJSON, toast, sheet } from '../ui.js';
import { state, save } from '../store.js';

const RB_HOSTS = ['de1.api.radio-browser.info', 'de2.api.radio-browser.info', 'fi1.api.radio-browser.info', 'nl1.api.radio-browser.info', 'at1.api.radio-browser.info'];
let rbHost = null;
async function rb(path) {
  const hosts = rbHost ? [rbHost, ...RB_HOSTS.filter(h => h !== rbHost)] : RB_HOSTS;
  for (const h of hosts) {
    try {
      const r = await fetch(`https://${h}/json/${path}`, { headers: { 'Accept': 'application/json' } });
      if (r.ok) { rbHost = h; return await r.json(); }
    } catch { }
  }
  throw new Error('Radio directory unreachable');
}
const httpsOnly = list => list.filter(s => (s.url_resolved || s.url || '').startsWith('https://') && s.lastcheckok !== 0);

const resolved = {};
async function resolveStation(st) {
  if (resolved[st.id] !== undefined) return resolved[st.id];
  for (const term of st.search) {
    try {
      let res = httpsOnly(await rb(`stations/byname/${encodeURIComponent(term)}?hidebroken=true&order=clickcount&reverse=true&limit=30`));
      if (st.match) { const re = new RegExp(st.match, 'i'); res = res.filter(s => re.test(`${s.name} ${s.homepage} ${s.tags} ${s.state}`)); }
      if (res.length) return (resolved[st.id] = res[0]);
    } catch { break; }
  }
  return (resolved[st.id] = null);
}

// ---------- link → embed ----------
export function toEmbed(input) {
  let u; try { u = new URL(input.trim()); } catch { return null; }
  const host = u.hostname.replace(/^www\./, '');
  if (host === 'open.spotify.com') {
    const m = u.pathname.match(/(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]+)/);
    if (m) return { kind: 'spotify', src: `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=lamp&theme=0`, h: m[1] === 'track' || m[1] === 'episode' ? 152 : 380 };
  }
  if (host === 'youtu.be') return { kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}?autoplay=1`, h: 220 };
  if (host.endsWith('youtube.com')) {
    const list = u.searchParams.get('list'), v = u.searchParams.get('v');
    if (v) return { kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${v}?autoplay=1${list ? '&list=' + list : ''}`, h: 220 };
    if (list) return { kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/videoseries?list=${list}`, h: 220 };
    const sh = u.pathname.match(/\/(shorts|embed|live)\/([\w-]+)/); if (sh) return { kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${sh[2]}?autoplay=1`, h: 220 };
  }
  if (host === 'music.apple.com') return { kind: 'apple', src: `https://embed.music.apple.com${u.pathname}${u.search}`, h: u.searchParams.get('i') ? 175 : 450 };
  if (host === 'soundcloud.com') return { kind: 'soundcloud', src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(u.href)}&auto_play=true`, h: 166 };
  return null;
}

// ---------- persistent mini player (lives outside the routed view) ----------
let audio = null;
export function playEmbed(embed, title) {
  stopAll();
  $('#miniTitle').textContent = title || 'Now playing';
  $('#miniFrame').innerHTML = `<iframe src="${embed.src}" height="${Math.min(embed.h, 380)}" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;
  $('#miniPlayer').hidden = false; $('#miniPlayer').classList.remove('collapsed'); $('#miniToggle').textContent = '▾';
}
export function playStream(url, st) {
  stopAll();
  $('#miniTitle').textContent = `📻 ${st.name}${st.call ? ' · ' + st.call : ''}`;
  $('#miniFrame').innerHTML = `<div style="padding:4px 14px 12px" class="row"><button class="btn sm primary" id="radioPP">⏸ Pause</button><span class="small muted" id="radioStatus">Connecting…</span></div>`;
  audio = new Audio(url);
  audio.play().catch(() => { $('#radioStatus').textContent = 'Tap play to start'; $('#radioPP').textContent = '▶ Play'; });
  audio.onplaying = () => { $('#radioStatus').textContent = 'Live'; $('#radioPP').textContent = '⏸ Pause'; };
  audio.onpause = () => { $('#radioPP') && ($('#radioPP').textContent = '▶ Play'); };
  audio.onerror = () => { $('#radioStatus').textContent = 'Stream unavailable right now'; };
  $('#radioPP').onclick = () => audio.paused ? audio.play() : audio.pause();
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: st.name, artist: st.style || 'Live radio', album: 'Lamp Radio', artwork: [{ src: 'assets/icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
    navigator.mediaSession.setActionHandler('play', () => audio && audio.play());
    navigator.mediaSession.setActionHandler('pause', () => audio && audio.pause());
    navigator.mediaSession.setActionHandler('stop', () => stopAll());
  }
  $('#miniPlayer').hidden = false; $('#miniPlayer').classList.remove('collapsed'); $('#miniToggle').textContent = '▾';
}
function stopAll() {
  if (audio) { audio.pause(); audio.src = ''; audio = null; }
  $('#miniFrame').innerHTML = '';
}
export function wireMini() {
  $('#miniClose').onclick = () => { stopAll(); $('#miniPlayer').hidden = true; };
  $('#miniToggle').onclick = () => { const c = $('#miniPlayer').classList.toggle('collapsed'); $('#miniToggle').textContent = c ? '▴' : '▾'; };
}

// ---------- view ----------
export async function render(ctx) {
  const { el, setTitle, query } = ctx;
  setTitle('Worship');
  const data = await getJSON('data/music.json');
  const tab = query.t || 'radio';
  el.innerHTML = `
    <div class="chips">${[['radio', '📻 Radio'], ['artists', '🎤 Artists'], ['mine', '💾 My music']].map(([k, v]) => `<a class="chip ${tab === k ? 'active' : ''}" href="#/worship?t=${k}">${v}</a>`).join('')}</div>
    <div id="wbody" class="section" style="margin-top:12px"></div>`;
  const body = el.querySelector('#wbody');
  if (tab === 'radio') return radio(body, data);
  if (tab === 'artists') return artists(body, data);
  return mine(body);
}

async function radio(body, data) {
  body.innerHTML = `
    <div class="section-head"><h2>Featured stations</h2></div>
    <div class="list" id="featured">${data.stations.map(st => `
      <button class="list-item" data-st="${st.id}">
        <div class="avatar" style="width:46px;height:46px;font-size:20px">${st.pinned ? '⭐' : '📻'}</div>
        <div class="li-main"><div class="li-title">${esc(st.name)} ${st.call ? `<span class="small muted">${esc(st.call)}</span>` : ''}</div>
        <div class="li-sub">${esc(st.where)} · ${esc(st.style)}</div></div><span class="chev">▶</span></button>`).join('')}</div>
    <p class="small muted">Radio keeps playing while you read. Stations come from <a class="link" href="https://www.radio-browser.info" target="_blank" rel="noopener">Radio Browser</a>, a free open directory.</p>
    <div class="section-head" style="margin-top:22px"><h2>Browse by genre</h2></div>
    <div class="chips" id="genres">${data.genres.map((g, i) => `<button class="chip ${i === 0 ? 'active' : ''}" data-tag="${esc(g.tag)}">${esc(g.label)}</button>`).join('')}</div>
    <div class="list" id="glist"><div class="spinner"></div></div>`;
  body.querySelectorAll('[data-st]').forEach(b => b.onclick = async () => {
    const st = data.stations.find(s => s.id === b.dataset.st);
    b.querySelector('.chev').textContent = '…';
    const found = await resolveStation(st);
    b.querySelector('.chev').textContent = '▶';
    if (found) playStream(found.url_resolved || found.url, st);
    else sheet(`<h3>${esc(st.name)}</h3><p class="muted">We couldn't find a stream for this station that plays inside the app right now. You can listen on the station's own site:</p><a class="btn primary block" href="${st.home}" target="_blank" rel="noopener">Open ${esc(st.name)} ↗</a>`);
  });
  const loadTag = async (tag) => {
    const list = body.querySelector('#glist');
    list.innerHTML = '<div class="spinner"></div>';
    try {
      const res = httpsOnly(await rb(`stations/bytagexact/${encodeURIComponent(tag)}?hidebroken=true&order=clickcount&reverse=true&limit=60`)).slice(0, 40);
      if (!res.length) { list.innerHTML = '<div class="empty">No stations found.</div>'; return; }
      list.innerHTML = res.map((s, i) => `<button class="list-item" data-i="${i}">
        <div class="li-main"><div class="li-title">${esc(s.name.trim())}</div><div class="li-sub">${esc([s.state, s.country].filter(Boolean).join(', '))}${s.bitrate ? ' · ' + s.bitrate + 'kbps' : ''}</div></div><span class="chev">▶</span></button>`).join('');
      list.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const s = res[+b.dataset.i]; playStream(s.url_resolved || s.url, { name: s.name.trim(), style: tag }); });
    } catch { list.innerHTML = '<div class="empty">Couldn\'t reach the radio directory. Check your connection.</div>'; }
  };
  body.querySelectorAll('[data-tag]').forEach(b => b.onclick = () => { body.querySelectorAll('[data-tag]').forEach(x => x.classList.toggle('active', x === b)); loadTag(b.dataset.tag); });
  loadTag(data.genres[0].tag);
}

function artists(body, data) {
  body.innerHTML = `
    <p class="small muted" style="margin-top:0">Tap an artist to play. Spotify plays full songs if you're signed in to Spotify in this browser (otherwise 30-second previews). YouTube always plays full songs.</p>
    <div class="artist-grid">${data.artists.map((a, i) => `
      <button class="artist" data-i="${i}">
        <div class="a-avatar" style="background:${a.color}">${esc(a.name[0].toUpperCase())}</div>
        <div class="a-name">${esc(a.name)}</div><div class="a-sub">${esc(a.style)}</div></button>`).join('')}</div>`;
  body.querySelectorAll('[data-i]').forEach(b => b.onclick = () => artistSheet(data.artists[+b.dataset.i]));
}
function artistSheet(a) {
  const q = encodeURIComponent(a.name);
  const s = sheet(`<h3>${esc(a.name)}</h3><p class="muted small" style="margin-top:-6px">${esc(a.style)}</p>
    ${a.spotify ? `<div class="embed-wrap"><iframe src="https://open.spotify.com/embed/artist/${a.spotify}?theme=0" height="352" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe></div>
      <button class="btn primary block" style="margin-top:10px" id="pin">Keep playing while I read</button>` : ''}
    <div class="link-row" style="margin-top:12px">
      <a class="btn sm" target="_blank" rel="noopener" href="https://open.spotify.com/search/${q}">Spotify ↗</a>
      <a class="btn sm" target="_blank" rel="noopener" href="${a.apple ? `https://music.apple.com/us/artist/${a.apple}` : `https://music.apple.com/us/search?term=${q}`}">Apple Music ↗</a>
      <a class="btn sm" target="_blank" rel="noopener" href="https://music.youtube.com/search?q=${q}">YouTube Music ↗</a>
    </div>
    <p class="small muted" style="margin-top:14px">Tip: copy a song or playlist link from any of these apps and paste it under <b>My music</b> to play it right here.</p>`);
  const pin = s.el.querySelector('#pin');
  if (pin) pin.onclick = () => { playEmbed({ src: `https://open.spotify.com/embed/artist/${a.spotify}?theme=0`, h: 352 }, a.name); s.close(); };
}

function mine(body) {
  const saved = state.music.saved;
  body.innerHTML = `
    <div class="card">
      <b>Play any song or playlist</b>
      <p class="small muted" style="margin:4px 0 10px">Paste a link from Spotify, YouTube, YouTube Music, Apple Music or SoundCloud.</p>
      <form id="f" class="stack"><input class="input" id="url" placeholder="https://open.spotify.com/playlist/…" inputmode="url">
      <input class="input" id="title" placeholder="Name (optional)"><div class="row"><button class="btn" type="button" id="play">▶ Play</button><span class="spacer"></span><button class="btn primary">Save</button></div></form>
    </div>
    <div class="section-head" style="margin-top:22px"><h2>Saved</h2></div>
    ${saved.length ? `<div class="list">${saved.map((m, i) => `<div class="list-item"><button class="li-main" style="text-align:left" data-play="${i}"><div class="li-title">${esc(m.title)}</div><div class="li-sub">${esc(m.kind)}</div></button><button class="icon-btn sm" data-del="${i}" aria-label="Remove">✕</button></div>`).join('')}</div>`
      : '<div class="empty"><div class="big">🎶</div>Save your favorite worship playlists here.<br>They sync with your transfer code too.</div>'}`;
  const read = () => {
    const url = body.querySelector('#url').value, e = toEmbed(url);
    if (!e) { toast('That link isn\'t supported yet'); return null; }
    return { url, ...e, title: body.querySelector('#title').value.trim() || e.kind[0].toUpperCase() + e.kind.slice(1) + ' link' };
  };
  body.querySelector('#play').onclick = () => { const e = read(); if (e) playEmbed(e, e.title); };
  body.querySelector('#f').onsubmit = ev => {
    ev.preventDefault(); const e = read(); if (!e) return;
    state.music.saved.unshift({ url: e.url, title: e.title, kind: e.kind, t: Date.now() }); save(); toast('Saved'); mine(body);
  };
  body.querySelectorAll('[data-play]').forEach(b => b.onclick = () => { const m = saved[+b.dataset.play]; const e = toEmbed(m.url); if (e) playEmbed(e, m.title); });
  body.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { saved.splice(+b.dataset.del, 1); save(); mine(body); });
}

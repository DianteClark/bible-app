// Worship: live Christian radio, artist players, and paste-any-link player.
// Music never streams from this app's server; it plays through official embeds
// (Spotify, YouTube, Apple Music, SoundCloud) or the stations' own public streams.
import { t, content, contentLang } from '../i18n.js';
import * as bible from '../bible.js';
import { $, esc, getJSON, toast, sheet, nest as nestTxt, plain } from '../ui.js';
import { state, save } from '../store.js';
import * as sfx from '../sfx.js';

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
  $('#miniTitle').textContent = title || t('w.nowplaying', "Now playing");
  $('#miniFrame').innerHTML = `<iframe src="${embed.src}" height="${Math.min(embed.h, 380)}" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;
  showMini();
}
// ---------- now playing (song title / artist / artwork) ----------
let metaTimer = null, metaAbort = null, nowSong = null;
const songHistory = [];
async function rtnMeta(id) {
  const r = await fetch(`https://www.rtndev.com/rtndev2026/pages/playlist/${id}/api/current.json?src=lamp`, { cache: 'no-store' });
  const j = await r.json(); const tr = j.track || {};
  if (tr.type !== 'song') return null;
  return { title: tr.title, artist: tr.subtitle, art: tr.images?.['600'] || tr.images?.['200'] || '' };
}
/** Read ICY "StreamTitle" from the stream itself (only where the server allows it). */
async function icyMeta(url) {
  metaAbort?.abort(); metaAbort = new AbortController();
  const r = await fetch(url, { headers: { 'Icy-MetaData': '1' }, cache: 'no-store', signal: metaAbort.signal });
  const rd = r.body.getReader(); let buf = '', got = 0;
  try {
    while (got < 160000) {
      const { value, done } = await rd.read(); if (done) break;
      got += value.length; buf += String.fromCharCode.apply(null, value);
      const m = buf.match(/StreamTitle='(.*?)';/);
      if (m) {
        const raw = decodeURIComponent(escape(m[1])).trim();
        const art = (buf.match(/(?:StreamUrl|StreamArtwork)='[^']*?(https?:\/\/[^';]+\.(?:jpg|jpeg|png))/i) || [])[1] || '';
        if (!raw) return null;
        const [artist, ...rest] = raw.split(' - ');
        return rest.length ? { artist: artist.trim(), title: rest.join(' - ').trim(), art } : { title: raw, artist: '', art };
      }
      if (buf.length > 200000) buf = buf.slice(-2000);
    }
  } finally { try { rd.cancel(); metaAbort.abort(); } catch { } }
  return null;
}
const artCache = {};
async function artwork(song) {
  if (song.art) return song.art;
  const k = song.artist + '|' + song.title;
  if (k in artCache) return artCache[k];
  try {
    const r = await fetch(`https://itunes.apple.com/search?media=music&entity=song&limit=1&term=${encodeURIComponent((song.artist + ' ' + song.title).slice(0, 90))}`);
    const j = await r.json();
    return (artCache[k] = (j.results?.[0]?.artworkUrl100 || '').replace('100x100', '600x600'));
  } catch { return (artCache[k] = ''); }
}
function stopMeta() { clearTimeout(metaTimer); metaTimer = null; metaAbort?.abort(); nowSong = null; }
function startMeta(st, url) {
  stopMeta();
  let fails = 0;
  const tick = async () => {
    let song = null;
    try { song = st.meta?.rtn ? await rtnMeta(st.meta.rtn) : await icyMeta(url); fails = 0; } catch { fails++; }
    if (!audio) return;
    if (song && song.title && (!nowSong || nowSong.title !== song.title)) {
      song.art = await artwork(song);
      nowSong = { ...song, t: Date.now() };
      if (!songHistory.length || songHistory[0].title !== song.title) { songHistory.unshift(nowSong); songHistory.length = Math.min(songHistory.length, 12); }
      paintNow(st);
    } else if (!song && !nowSong) paintNow(st);
    if (fails < 3) metaTimer = setTimeout(tick, st.meta?.rtn ? 15000 : 25000);
  };
  tick();
}
function paintNow(st) {
  const box = $('#nowBox'); if (!box) return;
  const s = nowSong;
  box.innerHTML = s ? `<div class="np">
      ${s.art ? `<img class="np-art" src="${esc(s.art)}" alt="" loading="lazy">` : `<div class="np-art np-ph">🎵</div>`}
      <div class="np-main"><div class="np-title">${esc(s.title)}</div><div class="np-artist">${esc(s.artist || st.name)}</div><div class="np-station"><span class="eq"><i></i><i></i><i></i></span> ${esc(st.name)}${st.call ? ' · ' + esc(st.call) : ''}</div></div>
    </div>
    ${songHistory.length > 1 ? `<details class="np-hist"><summary class="small">${t('w.earlier', 'Earlier on this station')}</summary>${songHistory.slice(1).map(h => `<div class="np-h">${h.art ? `<img src="${esc(h.art)}" alt="">` : '<span>🎵</span>'}<div><b>${esc(h.title)}</b><br><span class="small muted">${esc(h.artist)} · ${new Date(h.t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span></div></div>`).join('')}</details>` : ''}`
    : `<div class="np"><div class="np-art np-ph">${st.icon || '📻'}</div><div class="np-main"><div class="np-title">${esc(st.name)}</div><div class="np-artist">${esc(st.style || '')}</div><div class="np-station"><span class="eq"><i></i><i></i><i></i></span> ${t('w.live', 'Live')}</div></div></div>`;
  $('#miniTitle').innerHTML = `<span class="eq"><i></i><i></i><i></i></span> ${s ? esc(s.title) + ' · ' + esc(s.artist || '') : esc(st.name)}`;
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: s ? s.title : st.name, artist: s ? `${s.artist} · ${st.name}` : (st.style || t('w.liveradio', "Live radio")), album: st.name, artwork: [{ src: s?.art || new URL('assets/icons/icon-512.png', location.href).href, sizes: '512x512', type: s?.art ? 'image/jpeg' : 'image/png' }] });
  document.dispatchEvent(new CustomEvent('lamp:nowplaying', { detail: { st, song: s } }));
}
export const nowPlaying = () => ({ song: nowSong, station: currentStation, playing: !!audio && !audio.paused && !!audio.getAttribute('src') });
let currentStation = null;
export function playStream(url, st) {
  stopAll();
  currentStation = st; songHistory.length = 0;
  $('#miniTitle').innerHTML = `<span class="eq"><i></i><i></i><i></i></span> ${esc(st.name)}${st.call ? ' · ' + esc(st.call) : ''}`;
  $('#miniFrame').innerHTML = `<div id="nowBox"></div><div style="padding:4px 14px 12px" class="row"><button class="btn sm primary" id="radioPP">⏸ ${t('w.pause', 'Pause')}</button><span class="small muted" id="radioStatus">${t('w.connecting', 'Connecting…')}</span>${st.home ? `<span class="spacer"></span><a class="btn sm ghost" href="${esc(st.home)}" target="_blank" rel="noopener">↗</a>` : ''}</div>`;
  paintNow(st);
  // Live radio: "pause" really disconnects, and "play" reconnects to the live stream. Resuming a paused
  // stream fails on phones (especially from the lock screen) because the connection has gone stale.
  const a = audio = new Audio(url);
  let want = true, tries = 0;
  const status = txt => { const el = $('#radioStatus'); if (el && a === audio) el.textContent = txt; };
  const button = playing => { const b = $('#radioPP'); if (b && a === audio) b.textContent = playing ? '⏸ ' + t('w.pause', 'Pause') : '▶ ' + t('w.play', 'Play'); };
  const state = st2 => { if ('mediaSession' in navigator) try { navigator.mediaSession.playbackState = st2; } catch { } };
  const connect = () => {
    if (a !== audio) return;
    want = true; status(t('w.connecting', 'Connecting…')); button(true); state('playing');
    if (a.getAttribute('src') !== url) a.src = url; else a.load();
    a.play().catch(() => { if (a !== audio) return; want = false; status(t('w.tapplay', 'Tap play to start')); button(false); state('paused'); });
  };
  const pause = () => {
    if (a !== audio) return;
    want = false; a.pause(); a.removeAttribute('src'); a.load();
    status(t('w.paused', 'Paused')); button(false); state('paused'); $('#miniPlayer').classList.remove('playing');
  };
  a.onplaying = () => { if (a !== audio) return; tries = 0; status('● ' + t('w.live', 'Live')); button(true); state('playing'); $('#miniPlayer').classList.add('playing'); };
  a.onpause = () => { if (a !== audio) return; button(false); state('paused'); $('#miniPlayer').classList.remove('playing'); };
  // A dropped connection (tunnel, switching Wi-Fi to cell) reconnects by itself a few times.
  const retry = () => {
    if (a !== audio || !want) return;
    if (tries++ < 4) { status(t('w.reconnect', 'Reconnecting…')); setTimeout(() => want && a === audio && connect(), 1500 * tries); }
    else { want = false; status(t('w.unavail', 'Stream unavailable right now')); button(false); state('paused'); }
  };
  a.onerror = retry;
  a.onstalled = () => { if (want && a.paused === false) setTimeout(() => { if (want && a === audio && a.readyState < 3) retry(); }, 8000); };
  a.onended = retry;
  connect();
  $('#radioPP').onclick = () => (want && !a.paused ? pause() : connect());
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play', connect);
    navigator.mediaSession.setActionHandler('pause', pause);
    navigator.mediaSession.setActionHandler('stop', () => { stopAll(); $('#miniPlayer').hidden = true; });
  }
  showMini();
  startMeta(st, url);
}
function showMini() { $('#miniPlayer').hidden = false; $('#miniPlayer').classList.remove('collapsed'); $('#miniToggle').textContent = '▾'; document.body.classList.add('has-mini'); }
/** Play a narrated Bible chapter in the mini player. */
export async function playChapter(url, title, { onEnded, onNext, onPrev, start = 0, credit = '', readAlong = null, resumeKey = '' } = {}) {
  stopAll();
  $('#miniTitle').innerHTML = `🎙️ ${esc(title)}`;
  $('#miniFrame').innerHTML = `<div style="padding:4px 14px 12px">
    <input type="range" class="range" id="abSeek" min="0" max="100" value="0" style="width:100%">
    <div class="row" style="gap:6px"><button class="btn sm" id="abBack">↺ 15</button><button class="btn sm primary" id="abPP">⏸</button><button class="btn sm" id="abFwd">15 ↻</button><button class="btn sm" id="abRate">1×</button><button class="btn sm sleep-btn" id="abSleep" aria-label="${t('sl.title', 'Sleep timer')}">🌙</button><button class="btn sm" id="abSave" aria-label="${t('oa.save', 'Save for offline')}">⬇</button><span class="spacer"></span><span class="small muted" id="abTime">…</span></div>
    ${readAlong ? `<a class="btn sm block" id="abRead" style="margin-top:8px" href="${esc(readAlong.url)}">📖 ${t('au.readalong', 'Read along in')} ${esc(readAlong.short)}</a>` : ''}
    <div class="tiny muted" style="margin-top:4px">${esc(credit)}${start ? ' · ' + t('au.near', 'starts near this chapter') : ''}</div></div>`;
  const OA = await import('../offaudio.js');
  audio = new Audio(await OA.playable(url));
  const saveBtn = $('#abSave');
  const paintSave = () => { if (saveBtn) { saveBtn.textContent = OA.has(url) ? '✓' : '⬇'; saveBtn.title = OA.has(url) ? t('oa.saved', 'Saved for offline') : t('oa.save', 'Save for offline'); } };
  paintSave();
  if (saveBtn) saveBtn.onclick = async () => {
    if (OA.has(url)) { if (confirm(t('oa.removeq', 'Remove this chapter from your device?'))) { await OA.remove(url); paintSave(); } return; }
    saveBtn.textContent = '…'; saveBtn.disabled = true;
    try { await OA.add(url, title); toast('⬇ ' + t('oa.done', 'Saved. It will play with no signal.')); } catch { toast(t('oa.fail', 'Couldn’t save this one. Try again with a connection.')); }
    saveBtn.disabled = false; paintSave();
  };
  // Pick up where you left off in this chapter.
  const pos = (state.audioAt ||= {});
  let lastSave = 0;
  audio.preload = 'auto';
  $('#abRead')?.addEventListener('click', () => { sessionStorage.setItem('lamp.keepaudio', '1'); setTimeout(() => $('#abRead')?.remove(), 50); });
  audio.addEventListener('loadedmetadata', () => {
    if (!isFinite(audio.duration)) return;
    const at = resumeKey && pos[resumeKey];
    if (at && at > 10 && at < audio.duration - 15) { audio.currentTime = at; toast('▶ ' + t('au.resume', 'Picking up where you left off')); }
    else if (start) audio.currentTime = Math.max(0, start * audio.duration - 4);
  }, { once: true });
  const fmt = x => isFinite(x) ? `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}` : '–';
  const pp = $('#abPP'), seek = $('#abSeek');
  audio.play().catch(() => { pp.textContent = '▶'; });
  audio.onplaying = () => { pp.textContent = '⏸'; $('#miniPlayer').classList.add('playing'); };
  audio.onpause = () => { pp.textContent = '▶'; $('#miniPlayer').classList.remove('playing'); };
  audio.ontimeupdate = () => { if (!audio) return;
    if (resumeKey && Date.now() - lastSave > 5000) { lastSave = Date.now(); pos[resumeKey] = Math.floor(audio.currentTime); const ks = Object.keys(pos); if (ks.length > 40) delete pos[ks[0]]; save(); } seek.value = audio.duration ? audio.currentTime / audio.duration * 100 : 0; $('#abTime').textContent = `${fmt(audio.currentTime)} / ${fmt(audio.duration)}`; };
  audio.onerror = () => { $('#abTime').textContent = t('w.audiofail', "Audio unavailable right now"); };
  audio.onended = () => { $('#miniPlayer').classList.remove('playing'); if (resumeKey) { delete pos[resumeKey]; save(); } onEnded && onEnded(); };
  seek.oninput = () => { if (audio?.duration) audio.currentTime = seek.value / 100 * audio.duration; };
  pp.onclick = () => audio.paused ? audio.play() : audio.pause();
  $('#abBack').onclick = () => audio.currentTime = Math.max(0, audio.currentTime - 15);
  $('#abFwd').onclick = () => audio.currentTime += 15;
  import('../sleep.js').then(S => S.bind($('#abSleep')));
  const rates = [1, 1.25, 1.5, 1.75, 0.75];
  $('#abRate').onclick = e => { const r = rates[(rates.indexOf(audio.playbackRate) + 1) % rates.length]; audio.playbackRate = r; e.target.textContent = r + '×'; };
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title, artist: credit.split(' · ')[0] || 'Audio Bible', album: 'Lamp Audio Bible', artwork: [{ src: 'assets/icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
    navigator.mediaSession.setActionHandler('play', () => audio && audio.play());
    navigator.mediaSession.setActionHandler('pause', () => audio && audio.pause());
    navigator.mediaSession.setActionHandler('seekbackward', () => audio && (audio.currentTime -= 15));
    navigator.mediaSession.setActionHandler('seekforward', () => audio && (audio.currentTime += 15));
    try { navigator.mediaSession.setActionHandler('nexttrack', onNext || null); navigator.mediaSession.setActionHandler('previoustrack', onPrev || null); } catch { }
  }
  showMini();
}
/** Sleep timer ran out: stop whatever is playing in the mini player. */
/** For driving mode: is a narrated chapter loaded, and pause/resume or skip it. */
export const chapterAudio = () => (audio && !currentStation ? { paused: audio.paused, time: audio.currentTime, dur: audio.duration || 0 } : null);
export function chapterToggle() { if (audio && !currentStation) { if (audio.paused) audio.play().catch(() => { }); else audio.pause(); } }
export function chapterSeek(d) { if (audio && !currentStation) audio.currentTime = Math.max(0, audio.currentTime + d); }
export function sleepStop() { if (audio || $('#miniFrame').innerHTML) { stopAll(); $('#miniPlayer').hidden = true; document.body.classList.remove('has-mini'); document.dispatchEvent(new CustomEvent('lamp:nowplaying', { detail: {} })); } }
function stopAll() {
  stopMeta(); currentStation = null;
  if ('mediaSession' in navigator) try { navigator.mediaSession.setActionHandler('nexttrack', null); navigator.mediaSession.setActionHandler('previoustrack', null); } catch { }
  if (audio) { audio.pause(); audio.src = ''; audio = null; }
  $('#miniFrame').innerHTML = '';
}
export function wireMini() {
  $('#miniClose').onclick = () => { stopAll(); $('#miniPlayer').hidden = true; document.body.classList.remove('has-mini'); document.dispatchEvent(new CustomEvent('lamp:nowplaying', { detail: {} })); };
  new ResizeObserver(() => document.documentElement.style.setProperty('--mini-h', ($('#miniPlayer').hidden ? 0 : $('#miniPlayer').offsetHeight) + 'px')).observe($('#miniPlayer'));
  $('#miniToggle').onclick = () => { const c = $('#miniPlayer').classList.toggle('collapsed'); $('#miniToggle').textContent = c ? '▴' : '▾'; };
}

// ---------- view ----------
export async function render(ctx) {
  const { el, setTitle, query } = ctx;
  setTitle(t('tab.worship'));
  const data = await getJSON('data/music.json');
  const tab = query.t || 'radio';
  el.innerHTML = `
    <div class="chips" style="flex-wrap:wrap">${[['radio', '📻 ' + t('radio')], ['hymns', '🎼 ' + t('hy.tab', 'Hymns')], ['artists', '🎤 ' + t('artists')], ['mine', '💾 ' + t('mymusic')]].map(([k, v]) => `<a class="chip ${tab === k ? 'active' : ''}" href="#/worship?t=${k}">${v}</a>`).join('')}</div>
    <div id="wbody" class="section" style="margin-top:12px"></div>`;
  const body = el.querySelector('#wbody');
  if (tab === 'radio') { await radio(body, data); return () => body._cleanup && body._cleanup(); }
  if (tab === 'artists') return artists(body, data);
  if (tab === 'hymns') return hymns(body, query);
  return mine(body);
}

const favs = () => { state.music.favStations ||= {}; state.music.favArtists ||= {}; state.music.recent ||= []; return state.music; };
const stKey = st => st.id || st.uuid || st.url;
function remember(st, url) {
  const m = favs(); const key = stKey(st);
  m.recent = [{ ...st, url, key, t: Date.now() }, ...m.recent.filter(r => r.key !== key)].slice(0, 8); save();
}
function stationRow(st, i, extra = '') {
  const fav = !!favs().favStations[stKey(st)];
  return `<div class="list-item station-row" data-row="${i}">
    <button class="st-play" data-play="${i}"><span class="avatar st-av" style="background:${st.color || 'var(--card-2)'}">${st.icon || (st.pinned ? '⭐' : '📻')}</span>
    <span class="li-main"><span class="li-title">${esc(st.name)} ${st.call ? `<span class="small muted">${esc(st.call)}</span>` : ''}</span>
    <span class="li-sub">${esc([st.where, st.style].filter(Boolean).join(' · '))}${extra}</span></span></button>
    <button class="heart ${fav ? 'on' : ''}" data-fav="${i}" aria-label="${t('w.fav', "Favorite")}">${fav ? '♥' : '♡'}</button></div>`;
}
function wireRows(container, list, onPlay) {
  container.querySelectorAll('[data-play]').forEach(b => b.onclick = () => onPlay(list[+b.dataset.play], b));
  container.querySelectorAll('[data-fav]').forEach(b => b.onclick = () => {
    const st = list[+b.dataset.fav], m = favs(), k = stKey(st);
    if (m.favStations[k]) { delete m.favStations[k]; toast(t('w.unfaved', "Removed from favorites")); }
    else { m.favStations[k] = { ...st, key: k, t: Date.now() }; toast('♥ ' + t('w.faved', "Added to favorites")); sfx.play('tap'); }
    save(); b.classList.toggle('on', !!m.favStations[k]); b.textContent = m.favStations[k] ? '♥' : '♡'; b.classList.add('bump'); setTimeout(() => b.classList.remove('bump'), 400);
  });
}
async function playStation(st, btn) {
  if (st.url || st.stream) { const u = st.stream || st.url; remember(st, u); return playStream(u, st); }
  const chev = btn?.querySelector('.st-av'); const old = chev?.textContent; if (chev) chev.textContent = '⏳';
  const found = await resolveStation(st);
  if (chev) chev.textContent = old;
  if (found) { const url = found.url_resolved || found.url; remember(st, url); playStream(url, st); }
  else sheet(`<h3>${esc(st.name)}</h3><p class="muted">${t('w.nostream', "We couldn't find a stream for this station that plays inside the app right now. You can listen on the station's own site:")}</p><a class="btn primary block" href="${esc(st.home)}" target="_blank" rel="noopener">${esc(st.name)} ↗</a>`);
}

async function radio(body, data) {
  const m = favs();
  const favList = Object.values(m.favStations).sort((a, b) => b.t - a.t);
  const COLORS = ['#ffd43b', '#ff8787', '#74c0fc', '#8ce99a', '#b197fc', '#ffa94d'];
  data.stations.forEach((st, i) => st.color ||= COLORS[i % COLORS.length]);
  const favKeys = new Set(Object.keys(m.favStations));
  const featured = [...data.stations].sort((a, b) => favKeys.has(stKey(b)) - favKeys.has(stKey(a)));
  body.innerHTML = `
    <div id="radioNow"></div>
    ${favList.length ? `<div class="section-head"><h2>♥ ${t('favorites')}</h2></div><div class="list" id="favs">${favList.map((st, i) => stationRow(st, i)).join('')}</div>` : ''}
    ${m.recent.length ? `<div class="section-head" style="margin-top:20px"><h2>🕘 ${t('w.recent', 'Recently played')}</h2></div><div class="chips" id="recent">${m.recent.map((r, i) => `<button class="chip" data-r="${i}">${esc(r.name)}</button>`).join('')}</div>` : ''}
    <div class="section-head" style="margin-top:20px"><h2>${t('w.featured', 'Featured stations')}</h2></div>
    <div class="list" id="featured">${featured.map((st, i) => stationRow(st, i)).join('')}</div>
    <p class="small muted">${t('w.info', 'Tap ♡ to save a station. Radio keeps playing while you read.')} Radio Browser: <a class="link" href="https://www.radio-browser.info" target="_blank" rel="noopener">Radio Browser</a>, a free open directory.</p>
    <div class="section-head" style="margin-top:22px"><h2>${t('w.genre', 'Browse by genre')}</h2></div>
    <div class="chips" id="genres">${data.genres.map((g, i) => `<button class="chip ${i === 0 ? 'active' : ''}" data-tag="${esc(g.tag)}">${esc(g.label)}</button>`).join('')}</div>
    <input class="input" id="rsearch" placeholder="${t('w.search', 'Search any station by name…')}" style="margin-bottom:10px">
    <div class="list" id="glist"><div class="spinner"></div></div>`;
  if (favList.length) wireRows(body.querySelector('#favs'), favList, playStation);
  wireRows(body.querySelector('#featured'), featured, playStation);
  const paintRadioNow = () => {
    const box = body.querySelector('#radioNow'); if (!box) return;
    const { song, station } = nowPlaying();
    box.innerHTML = station ? `<div class="card now-card">${song ? `${song.art ? `<img class="np-art big" src="${esc(song.art)}" alt="">` : '<div class="np-art big np-ph">🎵</div>'}` : `<div class="np-art big np-ph">${station.icon || '📻'}</div>`}
      <div class="np-main"><div class="eyebrow"><span class="eq"><i></i><i></i><i></i></span> ${t('w.nowplaying', 'Now playing')} · ${esc(station.name)}</div>
      <div class="np-title big">${esc(song ? song.title : station.name)}</div><div class="np-artist">${esc(song ? song.artist : station.style || '')}</div>
      ${song ? `<div class="row" style="gap:6px;margin-top:8px"><a class="btn sm" target="_blank" rel="noopener" href="https://open.spotify.com/search/${encodeURIComponent(song.artist + ' ' + song.title)}">Spotify ↗</a><a class="btn sm" target="_blank" rel="noopener" href="https://music.apple.com/us/search?term=${encodeURIComponent(song.artist + ' ' + song.title)}">Apple ↗</a><a class="btn sm" target="_blank" rel="noopener" href="https://music.youtube.com/search?q=${encodeURIComponent(song.artist + ' ' + song.title)}">YouTube ↗</a></div>` : ''}</div></div>` : '';
  };
  paintRadioNow();
  const onNow = () => paintRadioNow();
  document.addEventListener('lamp:nowplaying', onNow);
  body._cleanup = () => document.removeEventListener('lamp:nowplaying', onNow);
  body.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const r = m.recent[+b.dataset.r]; playStream(r.url, r); remember(r, r.url); });
  const showList = (res, label) => {
    const list = body.querySelector('#glist');
    const sts = res.slice(0, 40).map(s => ({ uuid: s.stationuuid, name: s.name.trim(), url: s.url_resolved || s.url, where: [s.state, s.country].filter(Boolean).join(', '), style: label, icon: '📻', home: s.homepage }));
    if (!sts.length) { list.innerHTML = `<div class="empty">${t('w.none', "No stations found.")}</div>`; return; }
    list.innerHTML = sts.map((st, i) => stationRow(st, i)).join('');
    wireRows(list, sts, playStation);
  };
  const loadTag = async (tag) => {
    const list = body.querySelector('#glist'); list.innerHTML = '<div class="spinner"></div>';
    try { showList(httpsOnly(await rb(`stations/bytagexact/${encodeURIComponent(tag)}?hidebroken=true&order=clickcount&reverse=true&limit=60`)), tag); }
    catch { list.innerHTML = `<div class="empty">${t('w.offline', "Couldn't reach the radio directory. Check your connection.")}</div>`; }
  };
  body.querySelectorAll('[data-tag]').forEach(b => b.onclick = () => { body.querySelectorAll('[data-tag]').forEach(x => x.classList.toggle('active', x === b)); loadTag(b.dataset.tag); });
  let tmr; body.querySelector('#rsearch').oninput = e => {
    clearTimeout(tmr); const q = e.target.value.trim(); if (q.length < 3) return;
    tmr = setTimeout(async () => { try { showList(httpsOnly(await rb(`stations/byname/${encodeURIComponent(q)}?hidebroken=true&order=clickcount&reverse=true&limit=40`)), 'search'); } catch { } }, 400);
  };
  loadTag(data.genres[0].tag);
}

function artists(body, data) {
  const m = favs();
  const list = [...data.artists].sort((a, b) => (!!m.favArtists[b.name]) - (!!m.favArtists[a.name]));
  body.innerHTML = `
    <p class="small muted" style="margin-top:0">${t('w.artistinfo', "Tap an artist to play. Spotify plays full songs if you're signed in to Spotify in this browser (otherwise 30-second previews). YouTube always plays full songs.")}</p>
    <div class="artist-grid">${list.map((a, i) => `
      <button class="artist pop" data-i="${i}" style="animation-delay:${i * 30}ms">
        <div class="a-avatar" style="background:${a.color}">${esc(a.name[0].toUpperCase())}</div>
        ${m.favArtists[a.name] ? '<span class="a-fav">♥</span>' : ''}
        <div class="a-name">${esc(a.name)}</div><div class="a-sub">${esc(a.style)}</div></button>`).join('')}</div>`;
  body.querySelectorAll('[data-i]').forEach(b => b.onclick = () => artistSheet(list[+b.dataset.i], () => artists(body, data)));
}
function artistSheet(a, refresh) {
  const q = encodeURIComponent(a.name);
  const isFav = () => !!favs().favArtists[a.name];
  const s = sheet(`<div class="row"><h3 style="flex:1">${esc(a.name)}</h3><button class="heart ${isFav() ? 'on' : ''}" id="afav">${isFav() ? '♥' : '♡'}</button></div><p class="muted small" style="margin-top:-6px">${esc(a.style)}</p>
    ${a.spotify ? `<div class="embed-wrap"><iframe src="https://open.spotify.com/embed/artist/${a.spotify}?theme=0" height="352" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe></div>
      <button class="btn primary block" style="margin-top:10px" id="pin">${t('w.pin', "Keep playing while I read")}</button>` : ''}
    <div class="link-row" style="margin-top:12px">
      <a class="btn sm" target="_blank" rel="noopener" href="https://open.spotify.com/search/${q}">Spotify ↗</a>
      <a class="btn sm" target="_blank" rel="noopener" href="${a.apple ? `https://music.apple.com/us/artist/${a.apple}` : `https://music.apple.com/us/search?term=${q}`}">Apple Music ↗</a>
      <a class="btn sm" target="_blank" rel="noopener" href="https://music.youtube.com/search?q=${q}">YouTube Music ↗</a>
    </div>
    <p class="small muted" style="margin-top:14px">${t('w.tip', "Tip: copy a song or playlist link from any of these apps and paste it under “My music” to play it right here.")}</p>`);
  s.el.querySelector('#afav').onclick = e => { const m = favs(); if (m.favArtists[a.name]) delete m.favArtists[a.name]; else m.favArtists[a.name] = Date.now(); save(); e.target.textContent = isFav() ? '♥' : '♡'; e.target.classList.toggle('on', isFav()); refresh && refresh(); };
  const pin = s.el.querySelector('#pin');
  if (pin) pin.onclick = () => { playEmbed({ src: `https://open.spotify.com/embed/artist/${a.spotify}?theme=0`, h: 352 }, a.name); s.close(); };
}

// ---------- hymns ----------
const TAG = {
  advent: () => t('hy.advent', 'Advent'), christmas: () => t('hy.christmas', 'Christmas'), lent: () => t('hy.lent', 'Lent'),
  easter: () => t('hy.easter', 'Easter'), kids: () => t('hy.kids', 'For kids'),
};
const inSeason = (h, now = new Date()) => {
  const m = now.getMonth();
  if (m === 11 || (m === 0 && now.getDate() <= 6)) return h.tags.includes('advent') || h.tags.includes('christmas');
  return false;
};
async function hymns(body, query) {
  const data = await content('worship');
  const m = favs(); m.favHymns ||= {};
  const { season } = await import('./plans.js');
  const ss = season();
  const seasonal = h => inSeason(h) || (ss === 'lent' && h.tags.includes('lent')) || (ss === 'holyweek' && (h.tags.includes('easter') || h.tags.includes('lent')));
  const list = [...data.hymns].sort((a, b) => seasonal(b) - seasonal(a));
  const pool = list.filter(seasonal).length ? list.filter(seasonal) : list;
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
  const today = pool[day % pool.length];
  const f = query.f || 'all';
  const tags = ['all', ...Object.keys(TAG).filter(k => data.hymns.some(h => h.tags.includes(k))), 'saved'];
  const shown = list.filter(h => f === 'all' || (f === 'saved' ? m.favHymns[h.id] : h.tags.includes(f)));
  const row = h => `<button class="list-item hymn-row" data-h="${h.id}"><span class="hy-icon">${h.tags.includes('kids') && f === 'kids' ? '🧸' : h.tags.includes('christmas') ? '⭐' : h.tags.includes('advent') ? '🕯️' : h.tags.includes('easter') ? '✝️' : '🎼'}</span>
    <div class="li-main"><div class="li-title" lang="en">${esc(h.hymn)}${m.favHymns[h.id] ? ' <span class="hy-fav">♥</span>' : ''}</div><div class="li-sub">${esc(h.by)} · ${h.year}</div></div><span class="chev">›</span></button>`;
  body.innerHTML = `
    <p class="small muted" style="margin-top:0">${esc(data.intro)}</p>
    <button class="card hymn-today pop" data-h="${today.id}">
      <div class="eyebrow">🎼 ${t('hy.today', 'Hymn of the day')}</div>
      <div class="hy-title" lang="en">${esc(today.hymn)}</div>
      <p class="small" data-tx lang="${contentLang()}">${esc(today.about)}</p>
      <span class="small muted">${esc(today.by)} · ${today.year} · ${esc(bible.refLabel(today.ref))}</span>
    </button>
    <div class="chips" style="margin:16px 0 10px">${tags.map(k => `<a class="chip ${f === k ? 'active' : ''}" href="#/worship?t=hymns&f=${k}">${k === 'all' ? t('x.all', 'All') : k === 'saved' ? '♥ ' + t('saved') : TAG[k]()}</a>`).join('')}</div>
    ${shown.length ? `<div class="list">${shown.map(row).join('')}</div>` : `<div class="empty small">${t('hy.nosaved', 'Tap ♡ on a hymn to save it here.')}</div>`}
    <div class="section-head" style="margin-top:24px"><h2>🙌 ${t('hy.psalms', 'Psalms of praise')}</h2></div>
    <p class="small muted" style="margin-top:-4px">${t('hy.psalmsub', 'The Bible’s own songbook. Read one aloud as your worship today.')}</p>
    <div class="list">${data.psalms.map(p => `<a class="list-item" href="${bible.readerUrl(p.ref)}"><span class="hy-icon">📖</span><div class="li-main"><div class="li-title">${esc(bible.refLabel(p.ref))}</div><div class="li-sub" data-tx lang="${contentLang()}">${esc(p.label)}</div></div><span class="chev">›</span></a>`).join('')}</div>
    <p class="tiny muted" style="margin-top:14px">${t('hy.note', 'Hymn titles are shown in English, the language they were sung in. Recordings open in YouTube, Spotify or Apple Music.')}</p>`;
  body.querySelectorAll('[data-h]').forEach(b => b.onclick = () => hymnSheet(data.hymns.find(h => h.id === b.dataset.h), () => hymns(body, query)));
  if (query.h && data.hymns.some(h => h.id === query.h)) hymnSheet(data.hymns.find(h => h.id === query.h), () => hymns(body, { ...query, h: '' }));
}
function hymnSheet(h, refresh) {
  const q = encodeURIComponent(`${h.hymn} hymn`);
  const isFav = () => !!favs().favHymns?.[h.id];
  const s = sheet(`<div class="row"><h3 style="flex:1" lang="en">${esc(h.hymn)}</h3><button class="heart ${isFav() ? 'on' : ''}" id="hfav" aria-label="${t('save')}">${isFav() ? '♥' : '♡'}</button></div>
    <p class="muted small" style="margin-top:-6px">${esc(h.by)} · ${h.year}${h.tags.length ? ' · ' + h.tags.map(k => TAG[k]()).join(', ') : ''}</p>
    <p data-tx lang="${contentLang()}">${esc(h.about)}</p>
    <a class="card hy-verse" href="${bible.readerUrl(h.ref)}" id="hverse"><span class="eyebrow">📖 ${t('hy.scripture', 'The Scripture behind it')}</span><span id="hvt" class="small">${esc(bible.refLabel(h.ref))}</span></a>
    <div class="section-head" style="margin-top:16px"><h2 style="font-size:17px">▶ ${t('hy.listen', 'Find a recording')}</h2></div>
    <div class="link-row">
      <a class="btn sm" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${q}">YouTube ↗</a>
      <a class="btn sm" target="_blank" rel="noopener" href="https://open.spotify.com/search/${q}">Spotify ↗</a>
      <a class="btn sm" target="_blank" rel="noopener" href="https://music.apple.com/us/search?term=${q}">Apple Music ↗</a>
    </div>
    <p class="small muted" style="margin-top:12px">${t('w.tip', "Tip: copy a song or playlist link from any of these apps and paste it under “My music” to play it right here.")}</p>`);
  s.el.querySelector('#hverse').onclick = () => s.close();
  bible.passage(h.ref).then(p => { const el = s.el.querySelector('#hvt'); if (el) el.innerHTML = `“${esc(nestTxt(plain(p.verses.map(v => v.text).join(' '))))}” <b>${esc(bible.refLabel(h.ref))}</b>`; }).catch(() => { });
  s.el.querySelector('#hfav').onclick = e => { const m = favs(); m.favHymns ||= {}; if (m.favHymns[h.id]) delete m.favHymns[h.id]; else m.favHymns[h.id] = Date.now(); save(); e.target.textContent = isFav() ? '♥' : '♡'; e.target.classList.toggle('on', isFav()); refresh && refresh(); };
}

function mine(body) {
  const saved = state.music.saved;
  body.innerHTML = `
    <div class="card">
      <b>${t('w.playany', 'Play any song or playlist')}</b>
      <p class="small muted" style="margin:4px 0 10px">${t('w.paste', 'Paste a link from Spotify, YouTube, YouTube Music, Apple Music or SoundCloud.')}</p>
      <form id="f" class="stack"><input class="input" id="url" placeholder="https://open.spotify.com/playlist/…" inputmode="url">
      <input class="input" id="title" placeholder="${t('w.nameopt', "Name (optional)")}"><div class="row"><button class="btn" type="button" id="play">▶ ${t('w.play', 'Play')}</button><span class="spacer"></span><button class="btn primary">${t('save')}</button></div></form>
    </div>
    <div class="section-head" style="margin-top:22px"><h2>${t('saved')}</h2></div>
    ${saved.length ? `<div class="list">${saved.map((m, i) => `<div class="list-item"><button class="li-main" style="text-align:left" data-play="${i}"><div class="li-title">${esc(m.title)}</div><div class="li-sub">${esc(m.kind)}</div></button><button class="icon-btn sm" data-del="${i}" aria-label="${t('a.remove', 'Remove')}">✕</button></div>`).join('')}</div>`
      : `<div class="empty"><div class="big">🎶</div>${t('w.mineempty', "Save your favorite worship playlists here. They move with your transfer code too.")}</div>`}`;
  const read = () => {
    const url = body.querySelector('#url').value, e = toEmbed(url);
    if (!e) { toast(t('w.badlink', "That link isn't supported yet")); return null; }
    return { url, ...e, title: body.querySelector('#title').value.trim() || e.kind[0].toUpperCase() + e.kind.slice(1) + ' link' };
  };
  body.querySelector('#play').onclick = () => { const e = read(); if (e) playEmbed(e, e.title); };
  body.querySelector('#f').onsubmit = ev => {
    ev.preventDefault(); const e = read(); if (!e) return;
    state.music.saved.unshift({ url: e.url, title: e.title, kind: e.kind, t: Date.now() }); save(); toast(t('saved')); mine(body);
  };
  body.querySelectorAll('[data-play]').forEach(b => b.onclick = () => { const m = saved[+b.dataset.play]; const e = toEmbed(m.url); if (e) playEmbed(e, m.title); });
  body.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { saved.splice(+b.dataset.del, 1); save(); mine(body); });
}

// Bible maps: journeys drawn on a real map (Leaflet + CARTO/OpenStreetMap tiles).
import { esc } from '../ui.js';
import * as bible from '../bible.js';
import { t, content } from '../i18n.js';

let leaflet = null;
function loadLeaflet() {
  if (leaflet) return leaflet;
  leaflet = new Promise((res, rej) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(css);
    const s = document.createElement('script'); s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    s.onload = () => res(window.L); s.onerror = () => { leaflet = null; rej(new Error('map library')); };
    document.head.appendChild(s);
  });
  return leaflet;
}

export async function render({ el, setTitle, params, query = {} }) {
  const data = await content('maps');
  const id = params[0];
  if (!id) {
    setTitle(t('mp.title', 'Bible Maps'));
    el.innerHTML = `<p class="muted">${t('mp.intro', 'See where the stories happened. Pick a journey to follow it stop by stop.')}</p>
      <div class="stack">${data.journeys.map(j => `<a class="card plan-card pop" href="#/maps/${j.id}" style="--c:${j.color}"><div class="row"><span class="plan-icon">${j.icon}</span><div style="flex:1;min-width:0"><b>${esc(j.title)}</b><div class="small muted">${esc(j.sub)}</div><div class="small" style="color:var(--c)">${j.stops.length} ${t('mp.stops', 'stops')}</div></div><span class="chev">›</span></div></a>`).join('')}</div>`;
    return;
  }
  const j = data.journeys.find(x => x.id === id);
  if (!j) { location.hash = '#/maps'; return; }
  setTitle(j.title);
  el.innerHTML = `<p class="small muted" style="margin-top:0">${esc(j.sub)}</p>
    <div id="map" class="bible-map"><div class="spinner"></div></div>
    <div class="row" style="gap:8px;margin:10px 0"><button class="btn sm" id="prev">‹</button><b id="stopName" style="flex:1;text-align:center"></b><button class="btn sm primary" id="next">›</button></div>
    <div class="stack" id="stops">${j.stops.map((s, i) => `<div class="card map-stop" data-i="${i}" style="--c:${j.color}"><div class="row"><span class="map-num">${i + 1}</span><div style="flex:1;min-width:0"><b>${esc(s.name)}</b><div class="small">${esc(s.note)}</div><a class="small link" href="${bible.readerUrl(s.ref)}">${esc(bible.refLabel(s.ref))} ›</a></div></div></div>`).join('')}</div>
    <p class="tiny muted">${t('mp.credit', 'Some locations are approximate or debated.')} ${t('mp.data', "Map data")} © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors</p>`;
  let L;
  try { L = await loadLeaflet(); } catch { el.querySelector('#map').innerHTML = `<div class="empty small">${t('mp.offline', 'The map needs an internet connection. The stops are listed below.')}</div>`; }
  let map, markers = [], cur = 0;
  if (L) {
    const box = el.querySelector('#map'); box.innerHTML = '';
    map = L.map(box, { zoomControl: true, attributionControl: false, scrollWheelZoom: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(map);
    const pts = j.stops.map(s => [s.lat, s.lng]);
    L.polyline(pts, { color: j.color, weight: 4, opacity: .85, dashArray: '8 8' }).addTo(map);
    markers = j.stops.map((s, i) => L.marker([s.lat, s.lng], { icon: L.divIcon({ className: '', html: `<div class="map-pin" style="--c:${j.color}">${i + 1}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] }) })
      .addTo(map).bindPopup(`<b>${esc(s.name)}</b><br>${esc(s.note)}`).on('click', () => go(i, false)));
    map.fitBounds(L.latLngBounds(pts).pad(.15));
  }
  const go = (i, fly = true) => {
    cur = Math.max(0, Math.min(j.stops.length - 1, i));
    const s = j.stops[cur];
    el.querySelector('#stopName').textContent = `${cur + 1}. ${s.name}`;
    el.querySelectorAll('.map-stop').forEach(c => c.classList.toggle('sel', +c.dataset.i === cur));
    if (map && fly) { map.flyTo([s.lat, s.lng], Math.max(map.getZoom(), j.id === 'passion' ? 15 : 7), { duration: .8 }); markers[cur].openPopup(); }
  };
  el.querySelector('#prev').onclick = () => go(cur - 1);
  el.querySelector('#next').onclick = () => go(cur + 1);
  el.querySelectorAll('.map-stop').forEach(c => c.onclick = e => { if (!e.target.closest('a')) { go(+c.dataset.i); el.querySelector('#map').scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
  el.querySelector('#stopName').textContent = `1. ${j.stops[0].name}`;
  if (query.s && j.stops[+query.s]) setTimeout(() => go(+query.s), map ? 300 : 0);
  return () => map && map.remove();
}

// Advent wreath: one candle each Sunday of Advent (Hope, Peace, Joy, Love) and the Christ candle at Christmas,
// each with a family reading, a question to talk about and a prayer.
import { t, content, contentLang, lang } from '../i18n.js';
import { esc, confetti, toast } from '../ui.js';
import { state, save, markActive } from '../store.js';
import * as bible from '../bible.js';
import * as tts from '../tts.js';

const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** The four Sundays of Advent for the Christmas of year y, plus Christmas Eve for the Christ candle. */
export function dates(y) {
  const xmas = new Date(y, 11, 25), dow = xmas.getDay();
  const fourth = addDays(xmas, -(dow === 0 ? 7 : dow));
  return [addDays(fourth, -21), addDays(fourth, -14), addDays(fourth, -7), fourth, new Date(y, 11, 24)];
}
/** Which Christmas we're heading to (or just had, through Epiphany). */
const yearFor = (now = new Date()) => now.getMonth() === 0 && now.getDate() <= 6 ? now.getFullYear() - 1 : now.getFullYear();
export function inSeason(now = new Date()) {
  const y = yearFor(now), d = dates(y);
  return now >= addDays(d[0], -3) && now <= new Date(y + 1, 0, 6, 23, 59);
}
/** How many candles are lit today (0–5). */
export function litCount(now = new Date()) {
  const d = dates(yearFor(now)), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return d.filter(x => x <= today).length;
}

function wreathSvg(lit, cands) {
  // four candles round the ring, the Christ candle in the middle
  const pos = [[70, 118], [130, 92], [190, 118], [130, 150]];
  const candle = (x, y, h, color, on, i) => `<g class="wc ${on ? 'on' : ''}" data-i="${i}" style="cursor:pointer">
    <rect x="${x - 9}" y="${y - h}" width="18" height="${h}" rx="4" fill="${color}" stroke="rgba(0,0,0,.18)"/>
    <line x1="${x}" y1="${y - h}" x2="${x}" y2="${y - h - 6}" stroke="#333" stroke-width="2"/>
    <g class="flame"><ellipse cx="${x}" cy="${y - h - 14}" rx="6" ry="11" fill="#ffd43b"/><ellipse cx="${x}" cy="${y - h - 11}" rx="3" ry="6" fill="#fff4c2"/></g>
    <circle class="glow" cx="${x}" cy="${y - h - 12}" r="22" fill="url(#wglow)"/></g>`;
  const leaves = Array.from({ length: 22 }, (_, i) => { const a = i / 22 * Math.PI * 2, x = 130 + Math.cos(a) * 92, y = 128 + Math.sin(a) * 36; return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="20" ry="9" transform="rotate(${(a * 57.3 + 90).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${i % 2 ? '#2b8a3e' : '#37b24d'}"/>`; }).join('');
  const berries = Array.from({ length: 9 }, (_, i) => { const a = (i / 9 + .05) * Math.PI * 2; return `<circle cx="${(130 + Math.cos(a) * 96).toFixed(1)}" cy="${(132 + Math.sin(a) * 40).toFixed(1)}" r="4" fill="#e03131"/>`; }).join('');
  // draw back candles first so front ones overlap
  const order = [1, 0, 2, 4, 3];
  return `<svg viewBox="0 0 260 200" class="wreath" role="img" aria-label="${t('adv.wreath', 'Advent wreath')}">
    <defs><radialGradient id="wglow"><stop offset="0" stop-color="#ffe066" stop-opacity=".55"/><stop offset="1" stop-color="#ffe066" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="130" cy="132" rx="104" ry="44" fill="#1b4332" opacity=".25"/>${leaves}${berries}
    ${order.map(i => i === 4 ? candle(130, 128, 78, '#fff', lit > 4, 4) : candle(pos[i][0], pos[i][1], 56, cands[i].color, lit > i, i)).join('')}
  </svg>`;
}

export async function render({ el, setTitle, query }) {
  setTitle(t('adv.title', 'Advent Wreath'));
  const data = await content('advent');
  const now = new Date(), y = yearFor(now), d = dates(y), lit = litCount(now);
  const done = ((state.advent ||= {})[y] ||= {});
  const fmt = x => x.toLocaleDateString(lang(), { weekday: 'long', month: 'long', day: 'numeric' });
  let sel = query.c != null ? +query.c : Math.max(0, Math.min(4, lit - 1));
  const draw = () => {
    const c = data.candles[sel], open = sel < lit;
    el.innerHTML = `
      <p class="muted" style="margin-top:0" data-tx lang="${contentLang()}">${esc(data.intro)}</p>
      <div class="card wreath-card">${wreathSvg(lit, data.candles)}
        <div class="chips wreath-chips">${data.candles.map((x, i) => `<button class="chip ${i === sel ? 'active' : ''}" data-c="${i}">${i < lit ? '🕯️' : '○'} ${esc(x.name)}${done[x.id] ? ' ✓' : ''}</button>`).join('')}</div>
      </div>
      <div class="card section adv-week" style="--cc:${c.color === '#ffffff' ? '#f59f00' : c.color}">
        <div class="eyebrow">${sel === 4 ? t('adv.christ', 'Christmas Eve · the Christ candle') : t('adv.week', 'Week {n} of Advent').replace('{n}', sel + 1)} · ${esc(fmt(d[sel]))}</div>
        <h2 style="margin:6px 0 10px" data-tx lang="${contentLang()}">🕯️ ${esc(c.name)}</h2>
        ${open ? '' : `<p class="small muted">🔒 ${t('adv.notyet', 'This candle is lit on {date}. You can still read ahead.').replace('{date}', esc(fmt(d[sel])))}</p>`}
        <a class="btn block" href="${bible.readerUrl(c.ref)}">📖 ${t('adv.read', 'Read together')}: ${esc(bible.refLabel(c.ref))}</a>
        <p data-tx lang="${contentLang()}" style="line-height:1.6">${esc(c.text)}</p>
        <div class="adv-ask"><b>💬 ${t('adv.talk', 'Talk about it')}</b><p data-tx lang="${contentLang()}" style="margin:4px 0 0">${esc(c.ask)}</p></div>
        <div class="adv-ask"><b>🙏 ${t('adv.pray', 'Pray together')}</b><p data-tx lang="${contentLang()}" style="margin:4px 0 0"><i>${esc(c.prayer)}</i></p></div>
        <div class="row" style="gap:8px;margin-top:14px;flex-wrap:wrap">
          <button class="btn" id="hear">🔊 ${t('adv.hear', 'Read it aloud')}</button>
          <button class="btn ${done[c.id] ? '' : 'primary'}" id="litBtn" ${open ? '' : 'disabled'}>${done[c.id] ? '✓ ' + t('adv.didlight', 'We lit this candle') : '🕯️ ' + t('adv.light', 'We lit it')}</button>
        </div>
      </div>
      <a class="card list-item section" href="#/christmas"><span style="font-size:24px">⭐</span><div class="li-main"><div class="li-title">${t('ce.title', 'Christmas Eve Service')}</div><div class="li-sub">${t('ce.cardsub', 'A 15-minute candlelight service for your family')}</div></div><span class="chev">›</span></a>`;
    el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { sel = +b.dataset.c; draw(); });
    el.querySelectorAll('.wc').forEach(g => g.addEventListener('click', () => { sel = +g.dataset.i; draw(); }));
    el.querySelector('#hear').onclick = async () => {
      const p = await bible.passage(c.ref).catch(() => null);
      tts.play([{ text: c.name }, ...(p ? p.verses.map(v => ({ text: v.text })) : []), { text: c.text }, { text: c.ask }, { text: c.prayer }], { label: `${t('adv.title', 'Advent Wreath')} · ${c.name}` });
    };
    el.querySelector('#litBtn').onclick = () => {
      if (done[c.id]) delete done[c.id]; else { done[c.id] = Date.now(); markActive(); confetti(50); toast('🕯️ ' + c.name); }
      save(); draw();
    };
  };
  draw();
}

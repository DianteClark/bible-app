// Verse image maker: draws a shareable picture of a verse on a canvas.
import { sheet, toast, nest } from './ui.js';
import { t } from './i18n.js';
import { CONFIG } from './config.js';

const GRADS = [
  ['Sunrise', ['#ff9a5a', '#ff5e8a', '#7b5cff'], '#fff'],
  ['Ocean', ['#0b8ad9', '#18c6b3'], '#fff'],
  ['Meadow', ['#a8e063', '#2f9e44'], '#fff'],
  ['Night', ['#141a33', '#3b2a6b'], '#ffe9a8'],
  ['Parchment', ['#fbf3dd', '#ecdcb3'], '#4a3520'],
  ['Clean', ['#ffffff', '#f1f3f8'], '#1a1d29'],
  ['Gold', ['#3a2a0a', '#7a5a14'], '#ffe9a8'],
  ['Rose', ['#ffd6e7', '#ffc2a8'], '#5a2340'],
];
const SCENES = ['creation', 'flood', 'redsea', 'sinai', 'david', 'elijah', 'jonah', 'birth', 'sermon', 'cross', 'resurrection', 'pentecost', 'newcreation', 'ruth', 'abraham', 'jacob'];
const SIZES = { story: [1080, 1920], square: [1080, 1080], wide: [1600, 900], wall: [1179, 2556] };

const imgCache = {};
const loadImg = src => imgCache[src] ||= new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

function wrap(ctx, text, maxW) {
  const out = []; let line = '';
  for (const w of text.split(/\s+/)) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { out.push(line); line = w; } else line = test;
  }
  if (line) out.push(line);
  return out;
}

async function draw(cv, o) {
  const [W, H] = SIZES[o.size];
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  let ink = '#fff';
  if (o.bg.startsWith('scene:')) {
    const img = await loadImg(`assets/scenes/${o.bg.slice(6)}.webp`);
    const s = Math.max(W / img.width, H / img.height);
    c.imageSmoothingEnabled = false;
    c.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(0,0,0,.25)'); g.addColorStop(.5, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,.35)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  } else {
    const [, cols, inkC] = GRADS.find(g => g[0] === o.bg) || GRADS[0];
    const g = c.createLinearGradient(0, 0, W, H); cols.forEach((col, i) => g.addColorStop(i / (cols.length - 1), col));
    c.fillStyle = g; c.fillRect(0, 0, W, H); ink = inkC;
    // soft light circles
    c.globalAlpha = .12; c.fillStyle = '#fff';
    [[.15, .2, .35], [.85, .8, .4], [.9, .15, .18]].forEach(([x, y, r]) => { c.beginPath(); c.arc(W * x, H * y, W * r, 0, 7); c.fill(); });
    c.globalAlpha = 1;
  }
  await document.fonts.load(`600 60px ${o.font}`).catch(() => { });
  const pad = W * .1, maxW = W - pad * 2;
  // Lock-screen wallpaper: keep the text below the clock (top third) and above the swipe bar.
  const wall = o.size === 'wall', room = wall ? .42 : .62;
  let size = Math.round(W * (o.size === 'wide' ? .05 : wall ? .074 : .068));
  let lines;
  for (; size > 26; size -= 2) {
    c.font = `${o.italic ? 'italic ' : ''}600 ${size}px ${o.font}`;
    lines = wrap(c, `“${nest(o.text)}”`, maxW);
    if (lines.length * size * 1.35 < H * room) break;
  }
  const lh = size * 1.35, blockH = lines.length * lh + size * 1.6;
  let y = wall ? H * .36 + (H * room - blockH) / 2 + size : (H - blockH) / 2 + size;
  c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.shadowColor = o.bg.startsWith('scene:') ? 'rgba(0,0,0,.6)' : 'transparent'; c.shadowBlur = 18;
  for (const l of lines) { c.fillText(l, W / 2, y); y += lh; }
  c.font = `600 ${Math.round(size * .62)}px Outfit, sans-serif`;
  c.globalAlpha = .9; c.fillText('— ' + o.ref, W / 2, y + size * .5);
  c.globalAlpha = .55; c.shadowBlur = 0;
  c.font = `500 ${Math.round(W * .022)}px Outfit, sans-serif`;
  c.fillText('🕯️ ' + CONFIG.APP_NAME, W / 2, H - W * .05);
  c.globalAlpha = 1;
}

export function open(text, ref, size = 'square') {
  const o = { text: text.replace(/\s+/g, ' ').trim(), ref, size, bg: 'Sunrise', font: 'Fraunces', italic: false };
  const s = sheet(`<h3>🖼️ ${t('vi.title', 'Verse image')}</h3>
    <div class="vi-wrap"><canvas id="vi"></canvas></div>
    <div class="chips" id="sz">${[['square', '◻️ ' + t('vi.square', 'Square')], ['story', '📱 ' + t('vi.story', 'Story')], ['wide', '🖥️ ' + t('vi.wide', 'Wide')], ['wall', '🔒 ' + t('vi.wall', 'Lock screen')]].map(([k, l]) => `<button class="chip ${k === o.size ? 'active' : ''}" data-sz="${k}">${l}</button>`).join('')}</div>
    <div class="vi-bgs" id="bgs">${GRADS.map(([n, cols]) => `<button class="vi-bg ${n === o.bg ? 'sel' : ''}" data-bg="${n}" style="background:linear-gradient(135deg,${cols.join(',')})" aria-label="${n}"></button>`).join('')}
      ${SCENES.map(n => `<button class="vi-bg" data-bg="scene:${n}" style="background-image:url(assets/scenes/${n}-t.webp)" aria-label="${n}"></button>`).join('')}</div>
    <div class="chips" id="fonts">${[['Fraunces', 'Aa Serif'], ['Literata', 'Aa Book'], ['Outfit', 'Aa Modern'], ['Fredoka', 'Aa Round']].map(([f, l]) => `<button class="chip ${f === o.font ? 'active' : ''}" data-f="${f}" style="font-family:${f}">${l}</button>`).join('')}</div>
    <p class="tiny muted" id="wallTip" hidden>${t('vi.walltip', 'Save it, then set it as your wallpaper in your phone’s Photos or Settings.')}</p>
    <div class="row" style="gap:8px;margin-top:12px"><button class="btn block" id="dl">⬇ ${t('vi.save', 'Save')}</button><button class="btn block primary" id="sh">↗ ${t('share')}</button></div>`);
  const cv = s.el.querySelector('#vi');
  const redraw = () => draw(cv, o).catch(e => console.warn(e));
  const pick = (sel, attr, key) => s.el.querySelectorAll(`[${attr}]`).forEach(b => b.onclick = () => {
    o[key] = b.getAttribute(attr); s.el.querySelectorAll(`[${attr}]`).forEach(x => x.classList.toggle(sel, x === b)); redraw();
    s.el.querySelector('#wallTip').hidden = o.size !== 'wall';
  });
  pick('active', 'data-sz', 'size'); pick('sel', 'data-bg', 'bg'); pick('active', 'data-f', 'font');
  const blob = () => new Promise(r => cv.toBlob(r, 'image/png'));
  const name = () => (o.ref.replace(/[^\w]+/g, '-') || 'verse') + '.png';
  s.el.querySelector('#dl').onclick = async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(await blob()); a.download = name(); a.click(); toast('🖼️ ' + t('vi.saved', 'Image saved')); };
  s.el.querySelector('#sh').onclick = async () => {
    const f = new File([await blob()], name(), { type: 'image/png' });
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: o.ref }); } catch { } }
    else s.el.querySelector('#dl').click();
  };
  redraw();
}

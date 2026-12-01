// Lamp — app shell & router
import { $, $$ } from './ui.js';
import { state, markActive, onChange } from './store.js';
import * as bible from './bible.js';
import * as tts from './tts.js';
import { evaluate, setContext } from './achievements.js';
import { CONFIG } from './config.js';
import * as music from './views/worship.js';
import { applyStatic, pickLanguage, t } from './i18n.js';

const routes = [
  [/^\/?$/, () => import('./views/home.js'), 'home'],
  [/^\/read$/, () => import('./views/library.js'), 'read'],
  [/^\/read\/([^/]+)\/([^/]+)\/(\d+)$/, () => import('./views/reader.js'), 'read'],
  [/^\/x\/([^/]+)\/(\d+)$/, () => import('./views/reader.js'), 'read', 'extra'],
  [/^\/book\/([^/]+)$/, () => import('./views/library.js'), 'read', 'book'],
  [/^\/xbook\/([^/]+)$/, () => import('./views/library.js'), 'read', 'xbook'],
  [/^\/lost$/, () => import('./views/library.js'), 'read', 'lost'],
  [/^\/search$/, () => import('./views/search.js'), 'read'],
  [/^\/stories$/, () => import('./views/stories.js'), 'stories'],
  [/^\/story\/([^/]+)$/, () => import('./views/stories.js'), 'stories', 'story'],
  [/^\/trivia$/, () => import('./views/trivia.js'), 'trivia'],
  [/^\/trivia\/play$/, () => import('./views/trivia.js'), 'trivia', 'play'],
  [/^\/worship$/, () => import('./views/worship.js'), 'worship'],
  [/^\/me$/, () => import('./views/me.js'), 'me'],
  [/^\/me\/(highlights|notes|bookmarks|achievements|settings|sync|progress)$/, () => import('./views/me.js'), 'me', 'sub'],
  [/^\/daily$/, () => import('./views/home.js'), 'home', 'archive'],
  [/^\/explore$/, () => import('./views/explore.js'), 'explore'],
  [/^\/explore\/(\w+)$/, () => import('./views/explore.js'), 'explore'],
  [/^\/plans$/, () => import('./views/plans.js'), 'home'],
  [/^\/plans\/(\w+)$/, () => import('./views/plans.js'), 'home'],
  [/^\/prayer$/, () => import('./views/prayer.js'), 'home'],
  [/^\/pray$/, () => import('./views/pray.js'), 'home'],
  [/^\/pray\/(\w+)$/, () => import('./views/pray.js'), 'home'],
  [/^\/journal$/, () => import('./views/journal.js'), 'home'],
  [/^\/quiet$/, () => import('./views/quiet.js'), 'home'],
  [/^\/memory$/, () => import('./views/memory.js'), 'home'],
  [/^\/memory\/(practice)$/, () => import('./views/memory.js'), 'home'],
  [/^\/help$/, () => import('./views/help.js'), 'home'],
  [/^\/dict$/, () => import('./views/dict.js'), 'explore'],
  [/^\/maps$/, () => import('./views/maps.js'), 'explore'],
  [/^\/maps\/(\w+)$/, () => import('./views/maps.js'), 'explore'],
  [/^\/word\/([HG]\d{4})$/, () => import('./wordstudy.js'), 'read'],
  [/^\/kids$/, () => import('./views/kids.js'), 'explore'],
  [/^\/kids\/(stories|questions|verses|quiz|read|match|order|count|who)$/, () => import('./views/kids.js'), 'explore'],
  [/^\/kids\/(story)\/([\w-]+)$/, () => import('./views/kids.js'), 'explore'],
];

let cleanup = null, navDepth = 0;
// Remember scroll positions so Back returns you to where you were.
const scrollPos = new Map(), stack = [];
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const view = $('#view');

export function applySettings() {
  const s = state.settings;
  const theme = s.theme === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'bright') : s.theme;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.setProperty('--reader-size', s.font + 'px');
  document.documentElement.style.setProperty('--reader-leading', s.leading);
  // Accessibility: whole-app text scale, easier-to-read fonts, less motion.
  document.body.style.zoom = s.uiScale && s.uiScale !== 1 ? s.uiScale : '';
  document.documentElement.dataset.font = s.uiFont || '';
  document.documentElement.classList.toggle('reduce-motion', !!s.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches);
  const meta = document.querySelector('meta[name="theme-color"]');
  meta && (meta.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#12141c');
}

function setTitle(t, onClick) {
  const el = $('#topTitle');
  el.innerHTML = '';
  if (onClick) { const b = document.createElement('button'); b.textContent = t + ' ▾'; b.onclick = onClick; el.appendChild(b); }
  else el.textContent = t;
  document.title = t === CONFIG.APP_NAME ? `${CONFIG.APP_NAME} — Bible` : `${t} · ${CONFIG.APP_NAME}`;
  fitTitle();
}
function setActions(html) { $('#topActions').innerHTML = html || ''; fitTitle(); return $('#topActions'); }
// Shrink a long title (down to 15px) before it gets cut off with "…", so "John 3" never loses its number.
let fitQueued = false;
function fitTitle() {
  if (fitQueued) return; fitQueued = true;
  requestAnimationFrame(() => {
    fitQueued = false;
    const el = $('#topTitle'); el.style.fontSize = ''; el.classList.remove('two-line');
    let size = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > el.clientWidth + 1 && size > 15) { size -= 1; el.style.fontSize = size + 'px'; }
    if (el.scrollWidth > el.clientWidth + 1) { el.style.fontSize = ''; el.classList.add('two-line'); }
  });
}
addEventListener('resize', fitTitle);

let lastHash = location.hash || '#/';
let routeSeq = 0;
async function route() {
  const my = ++routeSeq;
  const hash = location.hash.slice(1) || '/';
  scrollPos.set(lastHash, scrollY);
  const isBack = stack.length > 1 && stack[stack.length - 2] === (location.hash || '#/');
  if (isBack) stack.pop(); else stack.push(location.hash || '#/');
  lastHash = location.hash || '#/';
  const [path, qs] = hash.split('?');
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  let match = null, entry = null;
  for (const r of routes) { const m = path.match(r[0]); if (m) { match = m; entry = r; break; } }
  if (!entry) { location.hash = '#/'; return; }
  const [, loader, tab, mode] = entry;
  $$('#tabbar a').forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
  const isRoot = ['/', '/read', '/stories', '/trivia', '/worship', '/me', '/explore'].includes(path);
  $('#backBtn').hidden = isRoot;
  $('#meBtn').hidden = !isRoot || path === '/me';
  try { cleanup && cleanup(); } catch { }
  cleanup = null;
  setActions('');
  const mod = await loader();
  if (my !== routeSeq) return;
  // Each route renders into its own box, so a slow page that finishes late can't overwrite a newer one.
  const box = document.createElement('div'); box.style.display = 'contents';
  view.replaceChildren(box);
  view.className = 'fade-in';
  void view.offsetWidth;
  const live = () => my === routeSeq;
  const ctx = { params: match.slice(1), query, mode, el: box, path,
    setTitle: (...a) => live() ? setTitle(...a) : undefined,
    setActions: (...a) => live() ? setActions(...a) : document.createElement('div') };
  let c;
  try { c = await mod.render(ctx); }
  catch (e) { console.error(e); box.innerHTML = `<div class="empty"><div class="big">⚠️</div>${t('g.error', "Something went wrong loading this page.")}<br><span class="small muted">${e.message}</span></div>`; }
  if (!live()) { try { c && c(); } catch { } return; }
  cleanup = c;
  if (query.v) return;
  const y = isBack ? scrollPos.get(location.hash || '#/') : 0;
  if (y) { requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, y))); setTimeout(() => { if (Math.abs(scrollY - y) > 40) window.scrollTo(0, y); }, 350); }
  else window.scrollTo(0, 0);
}

async function boot() {
  applySettings();
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', applySettings);
  tts.wire();
  import('./sleep.js').then(S => S.wire());
  music.wireMini();
  const top = document.createElement('button'); top.id = 'toTop'; top.setAttribute('aria-label', t('a.top', "Back to top")); top.textContent = '↑';
  top.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' }); document.body.appendChild(top);
  let ticking = false;
  addEventListener('scroll', () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { top.classList.toggle('show', scrollY > innerHeight * 1.5); ticking = false; }); }, { passive: true });
  $('#backBtn').onclick = () => { if (navDepth > 0) history.back(); else location.hash = '#/'; };
  let booted = false;
  // Before the Bible index has loaded, the first route() below picks up the latest hash.
  window.addEventListener('hashchange', () => { navDepth++; if (booted) route(); });
  applyStatic();
  if (!state.settings.lang) await pickLanguage({ first: true });
  await bible.init();
  try {
    const [stories, trivia] = await Promise.all([fetch('data/stories.json').then(r => r.json()), fetch('data/trivia.json').then(r => r.json())]);
    setContext({ storyTotal: stories.stories.length, catTotal: trivia.categories.length });
  } catch { }
  markActive();
  // An installed app can stay open for days: count today when it comes back to the foreground.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) markActive(); });
  onChange(() => evaluate());
  evaluate(true);
  booted = true;
  await route();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => { });
    if (state.settings.remind?.on) import('./remind.js').then(R => R.refresh());
  }
}
boot();

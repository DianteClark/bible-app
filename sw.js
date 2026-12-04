// Offline support: app shell is pre-cached; Bible data is cached as you read.
const VERSION = 'lamp-v64';
const SHELL = [
  './', 'index.html', 'css/app.css', 'css/fonts.css', 'js/crisis.js', 'js/study.js', 'js/views/dict.js', 'js/views/help.js', 'js/views/kidgames.js', 'js/views/advent.js', 'js/views/recap.js', 'js/views/sermon.js', 'js/views/drive.js', 'js/kidprof.js', 'js/views/party.js', 'js/views/christmas.js', 'js/views/buddy.js', 'js/views/promise.js', 'js/praytimer.js', 'data/christmas.json', 'data/promises.json', 'data/advent.json', 'data/worship.json', 'data/games.json', 'js/rhythm.js', 'js/sleep.js', 'js/groups.js', 'js/offaudio.js', 'js/views/journal.js', 'js/views/quiet.js', 'data/intros.json', 'data/topics.json', 'assets/theme/theme.css', 'manifest.webmanifest',
  'js/app.js', 'js/ui.js', 'js/store.js', 'js/bible.js', 'js/tts.js', 'js/sync.js', 'js/config.js', 'js/achievements.js', 'js/sfx.js', 'assets/kenney/ui/frame_gold.png', 'assets/kenney/ui/panel_brown_corners_a.png', 'assets/kenney/ui/minimap_ring_brown_detail.png', 'assets/kenney/ui/banner_classic_curtain.png',
  'js/views/home.js', 'js/views/library.js', 'js/views/reader.js', 'js/views/search.js', 'js/views/stories.js',
  'js/views/trivia.js', 'js/views/worship.js', 'js/views/me.js', 'js/views/explore.js', 'js/views/kids.js', 'js/i18n.js', 'js/spots.js', 'js/views/plans.js', 'js/views/prayer.js', 'js/views/pray.js', 'data/prayers.json', 'js/views/memory.js', 'js/views/maps.js', 'js/verseimg.js', 'js/wordstudy.js', 'js/remind.js',
  'data/translations.json', 'data/books.json', 'data/extra.json', 'data/daily.json', 'data/stories.json', 'data/trivia.json', 'data/music.json', 'data/connections.json', 'data/timeline.json', 'data/calendar.json', 'data/enoch.json', 'data/kids.json', 'data/maps.json', 'data/narrators.json', 'data/jesus.json', 'data/names.json', 'data/people.json', 'js/narrators.js',
  'assets/icons/icon.svg', 'assets/icons/icon-192.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== 'lamp-data' && k !== 'lamp-audio').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Saved narrated chapters (other sites' MP3s): when offline, play them from the "lamp-audio" cache.
  if (e.request.method === 'GET' && url.origin !== location.origin && /\.mp3$/i.test(url.pathname) && !self.navigator.onLine) {
    e.respondWith(caches.open('lamp-audio').then(c => c.match(e.request.url)).then(r => r || fetch(e.request)));
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Bible text never changes: cache-first, kept across app updates.
  if (url.pathname.includes('/data/bible/') || url.pathname.includes('/data/extra/') || url.pathname.includes('/data/words/') || url.pathname.includes('/data/lex/') || url.pathname.includes('/data/conc/') || url.pathname.includes('/data/xref/') || url.pathname.includes('/data/mhcc/') || url.pathname.includes('/data/dict/') || url.pathname.includes('/assets/fonts/') || url.pathname.includes('/data/audio/')) {
    e.respondWith(caches.open('lamp-data').then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }));
    return;
  }
  // App shell: network-first so updates arrive, cache fallback offline.
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});

self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { }
  e.waitUntil(self.registration.showNotification(d.title || 'Lamp', { body: d.body || '', icon: 'assets/icons/icon-192.png', badge: 'assets/icons/icon-192.png', tag: 'lamp-daily', data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = e.notification.data?.url || './';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const w = ws.find(c => c.url.startsWith(self.registration.scope));
    return w ? w.focus() : clients.openWindow(url);
  }));
});

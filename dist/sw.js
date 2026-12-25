'use strict';
// Offline reading and reminders. SHELL is written by tools/stamp.cjs; run it after changing any file listed there.
const VERSION = '9aaaf3ad6d7c';
const SHELL = ["./","fonts/atkinson-400.woff2","fonts/atkinson-700.woff2","fonts/manrope-wght.woff2","fonts/newsreader-opsz-italic.woff2","fonts/newsreader-opsz.woff2","fonts/quicksand-700.woff2","icons/apple-touch.png","icons/badge.png","icons/icon-192.png","icons/icon-512.png","icons/icon.svg","icons/maskable-512.png","js/account.js","js/app.js","js/bible.js","js/bibleviews.js","js/core.js","js/guide.js","js/i18n.js","js/passages.js","js/places.js","js/plans.js","js/planviews.js","js/scene.js","js/share.js","js/store.js","js/today.js","js/you.js","manifest.webmanifest","style.css"];
const LIBRARY = 'library';

self.addEventListener('install', event => event.waitUntil((async () => {
  await (await caches.open('app-' + VERSION)).addAll(SHELL.map(url => new Request(url, {cache: 'reload'})));
  await self.skipWaiting(); // the page decides when to reload, see app.js
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys(), before = names.some(name => name.startsWith('shell-'));
  for (const name of names) if (/^(app|shell)-/.test(name) && name !== 'app-' + VERSION) await caches.delete(name);
  await self.clients.claim();
  // Versions up to December 2026 kept their files in "shell-" and waited for a tap to update, so their pages are reloaded from here.
  if (before) for (const client of await self.clients.matchAll({type: 'window'})) client.navigate(client.url).catch(() => {});
})()));
self.addEventListener('fetch', event => {
  const {request} = event, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || request.headers.has('range')) return;
  const path = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (path.startsWith('api/') || path.startsWith('books/') || path.endsWith('.mp3')) return;
  if (path.startsWith('media/places/')) {
    // A painting never changes, so one that is kept is not fetched again.
    event.respondWith((async () => {
      const cache = await caches.open(LIBRARY), kept = await cache.match(request);
      if (kept) return kept;
      const r = await fetch(request);
      if (r.ok) event.waitUntil(cache.put(request, r.clone()).catch(() => {}));
      return r;
    })());
    return;
  }
  if (/^(data|bible|media)\//.test(path)) {
    // Show the kept copy at once and refresh it in the background.
    event.respondWith((async () => {
      const cache = await caches.open(LIBRARY), kept = await cache.match(request, {ignoreSearch: true});
      const fresh = fetch(request).then(r => { if (r.ok) cache.put(request, r.clone()); return r; });
      if (kept) { event.waitUntil(fresh.catch(() => {})); return kept; }
      return fresh;
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open('app-' + VERSION);
    return await cache.match(request.mode === 'navigate' ? './' : request, {ignoreSearch: true}) || fetch(request);
  })());
});

const words = {
  en: ['Today’s reading is ready', 'A few quiet minutes, whenever you are.'], es: ['Tu lectura de hoy está lista', 'Unos minutos de calma, cuando quieras.'],
  pt: ['A leitura de hoje está pronta', 'Uns minutos de calma, quando quiseres.'], fr: ['La lecture du jour est prête', 'Quelques minutes de calme, quand tu veux.']
};
self.addEventListener('push', event => event.waitUntil((async () => {
  let lang = 'en', body;
  try {
    const cache = await caches.open(LIBRARY), settings = await (await cache.match('reader-settings')).json();
    lang = settings.lang;
    const now = new Date(), book = await (await cache.match('data/' + (settings.aud === 'preteens' ? 'en' : lang) + '-' + settings.aud + '.json')).json();
    const leap = now.getMonth() === 1 && now.getDate() === 29 ? 28 : now.getDate();
    body = book[Math.round((Date.UTC(2025, now.getMonth(), leap) - Date.UTC(2025, 0, 1)) / 864e5)][0];
  } catch { /* the plain message still helps */ }
  const [title, fallback] = words[lang] || words.en;
  await self.registration.showNotification(title, {body: body || fallback, icon: 'icons/icon-192.png', badge: 'icons/badge.png', tag: 'daily', lang});
})()));
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const url = new URL('./#/today', self.registration.scope).href;
    for (const client of await self.clients.matchAll({type: 'window', includeUncontrolled: true})) if (client.url.startsWith(self.registration.scope)) { await client.focus(); return client.navigate(url).catch(() => {}); }
    return self.clients.openWindow(url);
  })());
});

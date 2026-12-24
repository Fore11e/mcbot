// Speichert die App-Dateien, damit sie auch ohne Netz startet. Holt aber IMMER zuerst die neueste Version.
const CACHE = 'mcbot-v18', ZAHL = 'mcbot-zahl';
const DATEIEN = ['./', './index.html', './manifest.json', './apple-touch-icon.png', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE && x !== ZAHL).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET') return; // Daten (Firebase usw.) nie aus dem Cache
  // cache: 'no-store' = am Browser-Zwischenspeicher vorbei, damit Updates sofort ankommen
  e.respondWith(fetch(e.request, { cache: 'no-store' }).then(r => { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});

// ----- Mitteilungen direkt vom Bot (Web Push) -----
// Welche Seite sich beim Antippen oeffnet
const ZIEL = { buch: 'home', timer: 'home', privat: 'chat', erwaehnt: 'chat', alarm: 'bw', test: 'push' };
async function zaehlen() {
  const c = await caches.open(ZAHL), alt = await c.match('zahl');
  const n = (alt ? +await alt.text() || 0 : 0) + 1;
  await c.put('zahl', new Response(String(n)));
  if (self.navigator.setAppBadge) await self.navigator.setAppBadge(n);
}
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch {}
  const art = String(d.art || 'hinweis');
  // Eine Mitteilung muss immer erscheinen, sonst nimmt iOS die Erlaubnis zurueck
  e.waitUntil(Promise.all([
    self.registration.showNotification(String(d.titel || 'MC Bot'), {
      body: String(d.text || 'Es gibt etwas Neues.'), icon: './icon-192.png', badge: './icon-192.png',
      tag: art === 'buch' || art === 'timer' || art === 'test' ? art : art + '-' + (d.t || Date.now()), renotify: true, data: { seite: ZIEL[art] || 'buch' },
    }),
    zaehlen().catch(() => {}),
  ]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const seite = (e.notification.data || {}).seite || 'home';
  e.waitUntil((async () => {
    const offen = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0];
    if (!offen) return self.clients.openWindow('./index.html#' + seite);
    offen.postMessage({ seite });
    return offen.focus();
  })());
});

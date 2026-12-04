const CACHE = 'manthos-habits-v3-5-1';
const ASSETS = [
  './', './index.html', './manifest.json',
  './v33-content.css', './v33-content.js', './v331-install.css', './v331-install.js',
  './v34-core.css', './v34-core.js', './v34-fixes.js', './v34-paths.css', './v34-paths.js',
  './reminders.css', './reminders.js', './assets/archetypes/Krijger-card.webp', './assets/archetypes/Hoeder-card.webp',
  './assets/archetypes/Vakman-card.webp', './assets/navigation/Dashboard.png', './assets/navigation/Manthos-nu.png',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png'
];
const scope = new URL(self.registration.scope);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('manthos-habits-') && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Config and API must remain network-only and never enter the offline cache.
  if (!url.href.startsWith(scope.href) || url.pathname.endsWith('/push-config.json') || url.pathname.includes('/v1/')) return;
  const isHtml = request.mode === 'navigate' || url.pathname.endsWith('/index.html');
  const networkFirst = isHtml || /\.(css|js)$/.test(url.pathname) || url.pathname.endsWith('/manifest.json');
  const refresh = async () => {
    const response = await fetch(request);
    if (!response.ok) return response;
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone()).catch(() => {});
    return response;
  };
  if (networkFirst) {
    event.respondWith(refresh().catch(async () => (await caches.match(request)) ||
      (isHtml && await caches.match('./index.html')) || Response.error()));
  } else {
    event.respondWith(caches.match(request).then(result => result || refresh()));
  }
});
self.addEventListener('push', event => {
  let isTest = false;
  try { isTest = event.data?.json()?.kind === 'test'; } catch { /* Default to daily reminder. */ }
  event.waitUntil(self.registration.showNotification('Manthos Habit Tracker', {
    body: isTest ? 'Het werkt. Dit is je testmelding.' : 'Hoe ging het vandaag? Open Manthos en vink je actie af.',
    icon: new URL('icon-192.png', scope).href,
    tag: isTest ? 'manthos-reminder-test' : 'manthos-reminder',
    data: { path: scope.href }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(client => client.url.startsWith(scope.href));
    if (existing) return existing.focus();
    return self.clients.openWindow(scope.href);
  })());
});

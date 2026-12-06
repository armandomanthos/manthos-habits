const CACHE = 'manthos-habits-v3-9-3';
const ASSETS = [
  './', './index.html', './manifest.json',
  './v33-content.css', './v33-content.js', './v331-install.css', './v331-install.js',
  './v37-shell.css?v=392', './daily-quotes.js?v=392', './v37-shell.js?v=392', './v34-fixes.js', './v34-paths.css', './v37-paths.js?v=39',
  './reminders.css?v=391', './reminders.js?v=391', './backup-v1.css', './backup-v1.js', './assets/archetypes/Krijger-card.webp', './assets/archetypes/Hoeder-card.webp',
  './assets/archetypes/Vakman-card.webp', './assets/navigation/Manthos-nu.png', './assets/navigation/Dashboard.png',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png'
];
const scope = new URL(self.registration.scope);
self.addEventListener('install', event => {
  // Revalidate every precached asset so an update cannot copy the previous shell out of the HTTP cache.
  const requests = ASSETS.map(asset => new Request(new URL(asset, scope), { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(requests)).then(() => self.skipWaiting()));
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
    const response = await fetch(request, networkFirst ? { cache: 'no-cache' } : undefined);
    if (!response.ok) return response;
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone()).catch(() => {});
    return response;
  };
  const matchCurrent = async item => (await caches.open(CACHE)).match(item);
  if (networkFirst) {
    event.respondWith(refresh().catch(async () => (await matchCurrent(request)) ||
      (isHtml && await matchCurrent(new URL('index.html', scope))) || Response.error()));
  } else {
    event.respondWith(matchCurrent(request).then(result => result || refresh()));
  }
});
self.addEventListener('push', event => {
  let isTest = false;
  try { isTest = event.data?.json()?.kind === 'test'; } catch { /* Default to daily reminder. */ }
  event.waitUntil((async () => {
    let goal;
    try {
      const deviceOnly = await caches.open('mh-notification-display');
      goal = await (await deviceOnly.match(new URL('.notification-display', scope)))?.json();
    } catch { /* The generic reminder is always available. */ }
    const hasAction = typeof goal?.action === 'string' && goal.action && typeof goal?.title === 'string';
    const title = hasAction ? goal.title : 'Manthos Habit Tracker';
    const body = isTest ? (hasAction ? 'Testmelding · ' + goal.action : 'Het werkt. Dit is je testmelding.') :
      (hasAction ? goal.action + ' · Tik om je actie te registreren.' : 'Hoe ging het vandaag? Open Manthos en vink je actie af.');
    await self.registration.showNotification(title, {
      body,
      icon: new URL('icon-192.png', scope).href,
      tag: isTest ? 'manthos-reminder-test' : 'manthos-reminder'
    });
  })());
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(client => client.url.startsWith(scope.href));
    if (existing) {
      existing.postMessage?.({kind:'manthos-open-today'});
      return existing.focus();
    }
    return self.clients.openWindow(new URL('#vandaag', scope).href);
  })());
});

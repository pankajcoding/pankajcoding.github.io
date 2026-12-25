const CACHE = 'dwt-v15';
// The rich editor is stored up front so writing works offline even before a box was ever opened
const SHELL = ['/tracker/', '/tracker/index.html', '/tracker/app.css',
  ...['firebase', 'core', 'sessions', 'when', 'journal', 'last', 'prompts', 'timer', 'shutdown', 'meetings', 'stats', 'settings', 'focus', 'breaks', 'flip', 'food', 'phone', 'clock', 'app', 'mac', 'refresh'].map(f => `/tracker/js/${f}.js`),
  '/tracker/vendor/crepe.js', '/tracker/vendor/crepe.css'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'no-cache' })))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  // Only intercept same-origin GET requests (let Firebase/Google go to network)
  if (e.request.method !== 'GET') return;
  if (!e.request.url.startsWith(self.location.origin + '/tracker/')) return;
  // Network-first so new deploys show up immediately; cache is the offline fallback.
  // no-cache, on the request and on what the page gets back: the browser always asks whether its saved copy is
  // still current, so a new page never runs with an old stylesheet or script
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(net => {
      const headers = new Headers(net.headers);
      headers.set('Cache-Control', 'no-cache');
      const res = new Response(net.body, { status: net.status, statusText: net.statusText, headers });
      if (res.ok) {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
      }
      return res;
    }).catch(() => caches.match(e.request))
  );
});

// "Pomodoro done" notification → focus the open tracker tab, or open one
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      const tab = list.find(c => c.url.includes('/tracker/'));
      return tab ? tab.focus() : self.clients.openWindow('/tracker/');
    })
  );
});

/* HabiTara service worker. Plain JS, no build step.
 * - Hashed build assets (/_next/static/*), bundled fonts and icons: cache-first.
 * - Pages and other same-origin GETs: network-first, falling back to the cache (then to the cached "/" shell), so an update is
 *   picked up when online and nothing is stranded when offline.
 * - A new worker waits. It only takes over after the page asks (message SKIP_WAITING), so the person decides when to reload.
 * - Saved households live in localStorage, which a service worker never touches: updating cannot wipe them.
 * - Dev artifacts (HMR, webpack, source maps) and non-GET or cross-origin requests are never cached.
 * VERSION comes from the registration URL (?v=<build id>), so each production build retires the previous build's caches. */
const VERSION = new URL(self.location.href).searchParams.get('v') || 'v5-0';
const CACHE = 'habitara-' + VERSION;
const SHELL = ['/', '/manifest.webmanifest', '/icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('habitara-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type === 'SKIP_WAITING') self.skipWaiting();
  // the page lists what it loaded (and the routes to warm); store them so the next start works offline
  if (d.type === 'CACHE_URLS' && Array.isArray(d.urls)) {
    e.waitUntil(caches.open(CACHE).then((c) => Promise.all(d.urls.filter(cacheable).map((u) => c.add(u).catch(() => {})))));
  }
});

function cacheable(u) {
  try {
    const url = new URL(u, self.location.origin);
    return url.origin === self.location.origin && !/hmr|webpack|turbopack|__nextjs|\.map$|\/api\//.test(url.pathname);
  } catch { return false; }
}
const isStatic = (url) => url.pathname.startsWith('/_next/static/') || /\.(woff2?|svg|png|webmanifest|ico)$/.test(url.pathname);

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !cacheable(req.url)) return;
  if (isStatic(url)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; })));
    return;
  }
  e.respondWith(
    fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('/') : undefined) || Response.error())),
  );
});

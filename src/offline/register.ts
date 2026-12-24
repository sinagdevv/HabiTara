'use client';
// Service worker registration. Production only: a dev server must never be cached.
export const ROUTES_TO_WARM = ['/', '/welcome', '/workspace', '/start', '/profile', '/home', '/rehearse', '/plan', '/day', '/alaga', '/care', '/review', '/settings', '/help', '/clinical', '/clinical/assessment', '/clinical/plan', '/clinical/questions', '/clinical/summary'];

type Fn = () => void;
const listeners = new Set<Fn>();
let waiting: ServiceWorker | null = null;

/** Subscribe to "a new version is waiting". Returns an unsubscribe. Fires immediately if one is already waiting. */
export function onUpdateAvailable(fn: Fn): () => void { listeners.add(fn); if (waiting) fn(); return () => { listeners.delete(fn); }; }
export const updateWaiting = () => waiting !== null;

/** Ask the waiting worker to take over, then reload once it has. Saved households are in localStorage and survive. */
export function applyUpdate() {
  if (!waiting) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
  waiting.postMessage({ type: 'SKIP_WAITING' });
}

function track(reg: ServiceWorkerRegistration) {
  const check = () => { if (reg.waiting && navigator.serviceWorker.controller) { waiting = reg.waiting; listeners.forEach((f) => f()); } };
  check();
  reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', check));
}

/** Call once on the client (e.g. from a Shell effect). Safe to call where service workers are missing. */
export function registerOffline(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  if (process.env.NODE_ENV !== 'production') { retireInDev(); return; }
  // the build id in the URL makes every production build install a fresh worker, whose activate step drops older caches
  const go = () => navigator.serviceWorker.register('/sw.js?v=' + encodeURIComponent(process.env.NEXT_PUBLIC_BUILD_ID ?? 'dev'), { scope: '/', updateViaCache: 'none' }).then((reg) => {
    track(reg);
    // after the worker controls the page, hand it everything this page loaded plus the routes, so a cold offline start works
    navigator.serviceWorker.ready.then((r) => {
      const urls = [...performance.getEntriesByType('resource').map((e) => e.name), location.href, ...ROUTES_TO_WARM.map((p) => new URL(p, location.origin).href)];
      r.active?.postMessage({ type: 'CACHE_URLS', urls });
    });
  }).catch(() => { /* no offline support: the app still works online */ });
  if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
}

/** A worker left over from a production run on the same origin would serve stale chunks to the dev server.
 *  Unregister it and drop only HabiTara's caches. localStorage / IndexedDB (saved households) are never touched. */
function retireInDev() {
  const hadController = !!navigator.serviceWorker.controller;
  Promise.all([
    navigator.serviceWorker.getRegistrations().then((regs) => Promise.all(regs.map((r) => r.unregister()))),
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('habitara-')).map((k) => caches.delete(k)))),
  ]).then(() => { if (hadController) location.reload(); }).catch(() => {});
}

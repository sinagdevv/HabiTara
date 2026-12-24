# Offline support and Gaan (lightweight mode)

Status: **partly verified.** One scenario was tested in Edge with browser offline mode and a reload: after a first online visit and service-worker warm-up, `/profile` reloads offline and an edit persists (passes on the desktop and mobile projects). Everything else below, including other pages offline, the update flow for a new build and other browsers, is not tested. Items marked "by reading" were checked in source only.

## What is stored where

| Data | Where | Offline? |
|---|---|---|
| Households, profiles, layouts, schedules, concerns | `localStorage` (`habitara:v1:hh:<id>`, `index`, `prefs`) | Always local. A service worker never touches it, so an app update cannot wipe it (by reading). |
| App shell, pages, hashed JS/CSS (`/_next/static`), bundled fonts, icon, manifest | Cache Storage, cache `habitara-<VERSION>` | After one successful online load. |
| Route planning | Web Worker (same bundle) | Needs no network (by reading). |

No server, no API calls, no external fonts (fonts come from `@fontsource`, bundled).

## Service worker (`public/sw.js`)

- Registered by `registerOffline()` (`src/offline/register.ts`), **production builds only**, so a dev server is never cached.
- Hashed assets, fonts, icons: cache-first. Pages and other same-origin GETs: network-first, falling back to the cache, then to the cached `/` shell.
- After the worker controls the page, the page sends the list of resources it loaded plus every route (`ROUTES_TO_WARM`) so a cold start offline has what it needs. Routes that do not exist yet are skipped silently.
- Never cached: non-GET, cross-origin, HMR/webpack/source maps/`/api/`.
- **Updates:** a new worker waits. The Offline badge shows an "Update now" button; only then is `SKIP_WAITING` sent and the page reloaded. Bump `VERSION` in `sw.js` to retire old caches.

## Indicators

`OfflineBadge` renders nothing while online, "Offline" when `navigator.onLine` is false, and the update button when a new version waits.

## Gaan — Lightweight mode

- Switched on by `usePrefs().lite`, or automatically when `detectWebGL()` (`src/lib/webgl.ts`) is false.
- `LiteStage` is a plain SVG plan. It imports no `three`, `@react-three/*` or 3D scene module; `lite.test.ts` scans the import graph to keep it that way. Whether the three.js chunk is actually not downloaded depends on the Shell loading `Stage` through `next/dynamic` (see wiring notes) and must be confirmed in the network panel.
- Same calculations as the 3D view: `useModel` → `useRoutes` → `planRoute`, and `store.nudge/rotate` → `checkPlacement`. There is no separate simulation.
- Controls: room and furniture buttons, 44 px nudge pad, rotate, fine (1 cm) steps, undo, original/proposal toggle.
- Measurement editing, budget, scheduling, review and printing are the normal panels and pages, which render beside the stage in every mode.

## Known limits

- While a proposal is previewed, Gaan draws the proposed furniture but the findings text is for the **current** layout (labelled on screen).
- Gaan does not animate the chair along the route; it draws the route and the chair's rest pose.
- Offline cold start of a route that was never visited and not in `ROUTES_TO_WARM` falls back to the `/` shell.
- iOS Safari may evict Cache Storage and `localStorage` for sites unused for a long time.
- Not verified: offline reload, offline editing and persistence, update flow, lite mode on a low-end phone.

## V5: dev-server isolation and per-build cache versioning (2026-12-23)

Cause of the Turbopack runtime error (`src/spatial/light.ts` / `HouseScene.tsx`): `npm run dev` used port 3200, the same origin as the production build. The production service worker stayed registered there and answered `/_next/static/*` cache-first, so the dev client received stale or mismatched chunks.

- `npm run dev` now uses port 3201 (`next start` keeps 3200).
- In development `registerOffline()` never registers; it unregisters any leftover worker and deletes only `habitara-*` caches, then reloads once if a worker was controlling the page. localStorage and IndexedDB are not touched.
- The worker also ignores `turbopack` and `__nextjs` paths.
- Cache name = build id (`/sw.js?v=<NEXT_PUBLIC_BUILD_ID>`, set in `next.config.ts` at build time). A new build installs a new worker that waits for the update prompt; on activation it deletes every older `habitara-*` cache.

Verified (`.evidence/v5/sw-dev-check.mjs`, persistent Edge profile): prod worker installed -> dev server on the same origin -> worker and caches removed, saved data kept, 3D scene rendered, `light.ts` hot reload and refresh with 0 console/page errors; two consecutive prod builds -> previous cache retired, saved data kept; offline/Gaan e2e 16/16 (desktop + mobile).

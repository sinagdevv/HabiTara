<p align="center"><img src="public/icon.svg" alt="HabiTara logo" width="96" height="96"></p>

<h1 align="center">HabiTara</h1>

<p align="center"><strong>Rehearse the day before it happens.</strong><br>An interactive home-preparation and daily-care companion for Filipino families bringing a loved one home from the hospital.</p>

> **Hackathon prototype.** HabiTara has had no clinical validation and no usability testing with real families. It does not diagnose, prescribe, change doses, approve discharge, or certify that a home is safe. Its route results are geometric models, not safety assessments. All households, people, measurements and medicines in the demonstrations are fictional.

## What it does

The house is the interface. Families describe their home, record what the care team told them, and rehearse the first days before they happen.

| Destination | Features |
|---|---|
| **Home** | **Kalagayan** recovery profile · **Tahanan** interactive 3D/2D home editor · **Ayos** budget-aware furniture arrangements (₱0 upward) with original-vs-proposed comparison |
| **Rehearse** | **Lakbay** rolls a modeled wheelchair through the recorded measurements and stops where it would stop (e.g. a 60 cm doorway vs a 68 cm chair: 8 cm short) |
| **Daily Care** | **Alaga** reminders the family records (medication copied from the label, recorded hydration plans, meals, rehab, appointments) with recurrence, explicit completion recording and history · **Araw** simulated first 24 hours · **Katuwang** family availability and confirmed help |
| **Review** | Unresolved concerns, daily care records, questions for the care team, printable summary |

Also: a landing page and a real-time 3D opening film, **Gaan** lightweight 2D mode (works without WebGL), English and Filipino, presentation mode, demo resets that never touch user-created households, accessibility settings, and offline use after the first visit.

The simulated day (Araw) and real care records (Alaga) are kept strictly separate: playing the simulation never records or alerts anything real.

## Run locally

Requires Node.js 20+.

```bash
npm install
npm run build
npm start            # production: http://127.0.0.1:3200
npm run dev          # development: http://127.0.0.1:3201
npm test             # unit tests (Vitest)
npm run e2e          # browser tests (Playwright, installed Microsoft Edge, one worker)
```

## Privacy

Everything stays in the browser's localStorage on the device. There is no backend, account, analytics, AI service or cloud storage. Local storage is **not encrypted**. Reminders alert only while the app is open in a tab.

## Project layout

`src/domain` pure TypeScript models and calculations (plan, routes, obstacles, arrangements, schedule, Alaga reminders) · `src/store` Zustand state and versioned storage · `src/spatial` React Three Fiber scene and SVG plan · `src/ui` app shell, workspaces and landing page · `src/i18n` English/Filipino dictionaries · `public/sw.js` service worker · `e2e` Playwright tests · `docs` specifications, validation and limitations.

## Documentation

- `docs/V5_SPEC.md`, `docs/V5.1_SPEC.md`: what was built
- `docs/VALIDATION.md`: test results and what was not verified
- `docs/TECHNICAL_LIMITATIONS.md`: known limitations, classified by demo / pilot / public release
- `docs/DEMO.md`: demonstration script
- `docs/ASSET_CREDITS.md`: third-party fonts and assets

## License

[MIT](LICENSE) © 2026 John Ray P. Cacananta. Bundled fonts keep their own SIL Open Font License (see `public/licenses/`).

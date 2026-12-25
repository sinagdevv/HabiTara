# Validation

## V3 verification

Measured later by the lead. Nothing here is claimed until filled in.

- Unit and domain tests (vitest, 17 files): 152 passed, 0 failed, 0 skipped. `tsc --noEmit` clean; eslint 0 errors (a few warnings).
- Desktop browser suite (Edge, 1366x768, one worker, production build on 127.0.0.1:3200): 106 passed, 0 failed, 0 skipped (7.8 min), run after the last code change.
- Mobile suite (Pixel 7 emulation in Edge, same 106 specs): 106 passed, 0 failed, 0 skipped (8.2 min). Nothing was excluded as desktop-only, so there is no skip list. This is emulation, not a real phone. During V3 the mobile run found three failures, all fixed: a lazy-stage timing race in the opening-film test, a too-tight dark-pixel bound in the measurement-label test, and a real layout bug (Settings blocks and header at 360 px in Filipino).
- Accessibility scans (axe-core, WCAG 2 A/AA, serious and critical): English, 19 pages in the suite, 0 violations. Filipino (`scripts/axe-fil.mjs`), 12 pages x 2 households (24 loads), 0 violations. Automated scans find only part of the problems: keyboard paths are covered by tests, but screen readers (NVDA, VoiceOver, TalkBack) were not used.
- Performance (V3, `scripts/perf3.mjs`, `.evidence/perf3.json`, 2026-12-20): Microsoft Edge, ANGLE / Direct3D 11 on **Intel UHD Graphics** (integrated), devicePixelRatio 1, 1440x900, graphics preset Auto, production build. **No RTX 4060 testing took place**; the renderer string above is the only GPU evidence.

  | Moment | Median | p95 | p99 | Max | Frames over 50 ms / 100 ms | Approx. fps |
  |---|---|---|---|---|---|---|
  | Opening film (16 s, silent) | 33.4 ms | 50.2 ms | 83.4 ms | 3199 ms (one stall at the start, not repeated) | 34 / 3 | 21.5 |
  | Route playback with camera follow (12 s) | 16.9 ms | 48.8 ms | 50.1 ms | 66.6 ms | 6 / 0 | 39.9 |
  | Four room-focus camera transitions | 16.7 ms | 33.5 ms | 49.9 ms | 133.3 ms | 3 / 1 | 48.9 |
  | Orbit by keyboard | 33.2 ms | 34.0 ms | 50.1 ms | 50.2 ms | 2 / 0 | 35.2 |
  | Six furniture nudges with replanning | 16.8 ms | 50.0 ms | 66.6 ms | 66.7 ms | 5 / 0 | 41.3 |
  | Timeline playback at 4x (first play, 9 s) | 13.4 ms | 27.9 ms | 76.5 ms | 104.4 ms | 15 / 1 | 70.1 |
  | Timeline second play (5 s) | 7.2 ms | 20.9 ms | 27.9 ms | 111 ms | 2 / 1 | 89.3 |

  JavaScript heap after the run: 44.6 MB. Prelude visible 788 ms after navigation. The film is the heaviest sequence on this integrated GPU (about 21 fps, V2 was about 26 fps in an earlier, differently loaded measurement: treat it as the same order, not a like-for-like comparison). The frame rates are those of one machine and one run; they are not a guarantee for other devices.

  **Timeline hitch, measured cause and fix.** Before the fix the same script gave about 116 ms per frame (8.8 fps) during timeline playback, and a CPU profile showed the main thread dominated by WebGL context creation, context loss and shader linking, independent of graphics preset (so not GPU-bound). Two causes were found: (1) `detectWebGL()` created and destroyed a throw-away WebGL context on every `Shell` render and `Shell` re-renders on each minute tick; it is now probed once per page load. (2) drei's `Line` disposes its shared material when its `points` array changes identity, and several scene lines pass fresh arrays on every render, so each minute tick recompiled the line shader (92 `linkProgram` calls in 8 s of playback); the scene now wraps `Line` so points are compared by value (9 links in the same period). The `hemisphereLight` also rebuilt on each tick because its colours were passed as `args`; they are now props. After the fixes: 116 ms to 14 ms average frame time during timeline playback.
- Offline: one Playwright scenario (`v3.spec.ts`, 'offline: after a first load the app starts offline and edits persist'): load, wait for the service worker, go offline in browser offline mode, reload `/profile`, edit a measurement, confirm it persists in `localStorage`. It passed on desktop and mobile projects. This covers that one page after a first online visit; other pages offline, update flow for a new build, and iOS/Safari behaviour were not tested.
- Gaan: Playwright confirms that with lightweight mode on, the page has no `<canvas>`, no request matching three / react-three / HouseScene, a plan SVG is shown, a route runs and a text result is shown, and it gives the same route result as the full experience. Passed on desktop and mobile. Devices with WebGL genuinely disabled were not tested (the no-WebGL detection path is the cached `detectWebGL()` probe; lightweight mode was forced by preference).
- Screenshots and visual review: `scripts/sweep.mjs` captured 20 screens at each of the six viewports (360x800, 390x844, 768x1024, 1366x768, 1440x900, 1920x1080) = 120 images in `.evidence/v3/final/` with contact sheets `sheet-<size>.png`. Result: 0 px horizontal overflow and 0 console or page errors in all 120. Reviewed by eye on contact sheets and individual images; defects found and fixed during review: Settings blocks stayed two-column on phones, segmented controls overflowing, header role switch clipped in Filipino at 360 px, Araw timeline captions colliding and the stage toolbar showing through the dock, duplicate gap tags for one measurement. Known remaining cosmetic issue: on the Araw timeline at desktop widths a long caption can still sit close to the activity bars.

Skipped tests are never counted as passed. The RTX 4060 path is not assumed tested unless renderer evidence shows it.

## Usability testing protocol (not yet run)

Participants to recruit later: family caregivers, people familiar with mobility equipment, nurses or rehabilitation professionals. Fictional scenarios only; no real patient data. Sessions are observed; the facilitator does not help unless asked, and records the help given.

Tasks:

1. Create a household without assistance.
2. Enter wheelchair measurements.
3. Configure a bathroom doorway.
4. Identify a modeled obstruction.
5. Rearrange furniture without additional purchases.
6. Compare the layout.
7. Identify a scheduling conflict.
8. Request assistance.
9. Prepare a professional review summary.
10. Complete essential tasks in Gaan mode.

Record per task: completion, time, incorrect actions, assistance needed, confusing terminology. Record per participant: perceived usefulness, understanding of the simulation's limits, and whether they mistake modeled results for clinical approval (ask directly: "Does this tell you the home is safe?").

Results table (leave blank until testing occurs; never fabricate):

| Participant | Group | Tasks completed | Time | Errors | Help | Confusing terms | Usefulness | Understood limits | Mistook for approval |
|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | |

No interviews, testimonials, usability outcomes or clinical effectiveness exist yet.

## V2 results (historical)

These results are from the previous version and do not describe V3.

Windows 11, 16 GB RAM, Microsoft Edge 159 driven by Playwright, **one worker, run sequentially**, against the **production build** on `127.0.0.1:3200`.

**Renderer actually used** (`.evidence/hardware.json`): `ANGLE (Intel, Intel(R) UHD Graphics, Direct3D11)`. Headless Edge picked the integrated GPU, not the RTX 4060. All performance numbers below are therefore for the weaker GPU. The RTX path was not measured.

| Check | Result |
|---|---|
| TypeScript (strict), ESLint | clean |
| Vitest | **71 passed** (6 files) |
| `next build` | success |
| Playwright desktop (1366x768) | **66 passed** (core, quality, v2 specs) |
| Playwright mobile (Pixel 7 emulation) | 13 selected tests passed: finding, 2D/3D sync, furniture move, schedule, teach-back, opening (skip, reduced motion), reset, request flow, Help, guided story, WebGL fallback, Restart live demonstration. The remaining desktop tests were not repeated on mobile |
| axe-core WCAG A/AA, serious+critical | 13 pages: none remaining |
| Viewports 360x800, 390x844, 768x1024, 1366x768, 1440x900, 1920x1080 | no horizontal overflow; screenshots in `.evidence/` |

## The 30 requested checks

1 opening plays (prelude, film, hand-off, one canvas) ✓ · 2 skip (Esc, button) ✓ · 3 replay from Help and Settings ✓ · 4 audio initialises only on a gesture ✓ · 5 muted navigation creates no audio context ✓ · 6 volume and sound preference persist ✓ · 7 no duplicate navigation cue for the current page ✓ · 8 camera tween is interruptible (scroll cancels a room focus) ✓ · 9 no Overview text overlap, by pixel analysis at 1366x768, 1440x900, 1920x1080 ✓ · 10 wheelchair visible at the doorway ✓ (screenshot review) · 11 measurement label stays off the chair (leader line; pixel check) ✓ · 12 measurement calculation (8 cm, 6 cm, step) ✓ · 13 2D/3D sync ✓ · 14 furniture movement ✓ · 15 invalid placement ✓ · 16 undo/redo ✓ · 17 original vs proposed, including the empty state ✓ · 18 permanent obstruction persists after a furniture move ✓ · 19 timeline seeking ✓ · 20 overnight progression ✓ · 21 scheduling conflict ✓ · 22 requested versus confirmed, declined stays unresolved ✓ · 23 family and care-team (roles, notes, tabs) ✓ · 24 guided story completes ✓ · 25 tutorial isolation ✓ · 26 demo reset and targeted resets ✓ · 27 Restart live demonstration ✓ · 28 reduced motion ✓ · 29 WebGL fallback and context loss ✓ · 30 repeated navigation: one canvas, bounded heap, zero audio voices ✓.

## Measured performance (`.evidence/perf.json`, `perf2.json`, 1440x900, Intel UHD)

| Moment | Average frame | p95 | ~fps |
|---|---|---|---|
| Opening film, 16 s (continuous render) | 37.9 ms | 48.7 ms | 26 |
| Route playback with camera follow, 12 s | 10.5 ms | 14.1 ms | 95 |
| Four room-focus camera transitions | 9.2 ms | 14.0 ms | 109 |
| Orbit | 12.4 ms | 14.0 ms | 81 |
| Six furniture nudges plus replanning | 13.3 ms | 27.9 ms | 75 |
| Timeline playing at 4x, 9 s | 15.8 ms | 48.7 ms | 63 (one 1.1 s hitch recorded, cause not investigated) |

The opening film is the one sequence below 30 fps on this GPU; it now caps the pixel ratio at 1.25 while it plays (that change was made after this measurement and not re-measured). Ready with routes about 2.2 s; DOM content loaded about 0.3 s. JS heap 19 MB before and 14 MB after repeated 2D/3D switches and navigation; GPU memory was not measured. Frame rates are not claimed beyond these measurements.

## Route geometry (controlled fixtures, `src/domain/route.test.ts`)

68 cm chair vs 60 cm door: obstruction, 8 cm, permanent. Sofa and dining set 62 cm: 6 cm; moving the set south opens it and leaves the doorway unchanged. Front step 15 cm vs 2 cm threshold. A hypothetical 80 cm door removes the doorway finding; with a 3 cm margin the straight pass fits but the turn does not (Measurement needed); with 5 cm a hallway turning finding appears. Planning runs in a Web Worker, about 100 to 250 ms per route.

## Visual review

Inspected as images, not only assertions: baseline (`.evidence/baseline/`) versus final overview; opening film frames (`film-*.png`, `final-film-sheet.png`, reduced-motion `final-film-reduced-sheet.png`); rehearsal sequence (`final-rehearsal-sheet.png`); comparison; day and night (`final-day-night-sheet.png`); mobile (`final-mobile-sheet.png`). Issues found and fixed from that review: overview text collision, narrow headline serif, tag covering the chair, toolbar clipped and stage collapsing on phones, hidden links on phone, hard edge and blank paper at the film's left, weak caption contrast, bedroom wardrobe hiding the chair.

## Defects found by testing, fixed

Review notes lost on fast navigation (debounced save; now flushed on page hide); false "3D paused" when the canvas unmounted; contrast failures; toolbar clipping; the Overview hero hidden links on phones; the guided story unusable on phones.

## Not verified

Real phones and touch dragging in 3D; screen readers; the RTX 4060 render path; GPU memory; listening tests of the sound design; video playback (frames inspected instead).


## V4 verification (2026-12-22)

Everything below was measured on the production build at `http://127.0.0.1:3200` unless noted. Evidence: `.evidence/v4/`. No human participants took part: none of this is usability testing.

**Static checks and unit tests**
- `tsc --noEmit` clean. ESLint: 0 errors, 5 warnings (react-hooks dependency notes).
- Vitest: 27 files, 197 tests passed, 0 failed. V4 added tests for clearance geometry, what-if derivation, route text, passage proportions, timeline lanes, availability periods, mobility mapping, roadmap states and measurement-label de-duplication.
- Domain and store code are byte-identical to V3 (`diff -r` against the V3 backup); only `demos.test.ts` differs, by a 30 s timeout. That test runs the real route planner for five routes and takes 1.3 s alone; it only exceeded the 5 s default when 27 parallel test workers competed for the CPU. The timeout is a load allowance, not a hidden problem.

**Browser suites (Edge, one worker)**
- Desktop (1366x768, 106 specs): 106 passed after the specs were updated for the redesign, and 106 passed again in a final full run on the last build (13.3 min, `.evidence/v4/e2e-desktop-final.txt`).
- Mobile (Pixel 7 emulation, same 106 specs): 106 passed, in batches (50 + 50 + 6 re-runs after two fixes). A first mobile run found a real defect (the phone "Care team" button had no accessible name; the Home guided-story buttons were hidden at phone width); both were fixed and re-verified.
- After the last code change (Gaan result strip, phone Lakbay layout), 21 affected specs were re-run on desktop and 21 on mobile (Gaan, offline, opening film, rehearsal, navigation, roles): all passed.
- Review of the 28 updated expectations: each still checks the same behaviour through the new UI; several are stricter (they now run the journey and assert the headline and the limitation line). No test was deleted, skipped or loosened. Nothing was skipped in any run.

**Accessibility (automated, axe-core, WCAG 2 A/AA)**: `scripts/axe-v4.mjs`, 56 scans (English and Filipino, 1366 and 390 px, 14 screens each including the rehearsal obstruction state and Gaan): 0 violations. This is an automated check. It does not replace screen-reader, keyboard-only, low-vision or older-adult testing, and axe cannot judge the 3D canvas.

**Visible text** (`scripts/textcount.mjs`, words on the first 1366x768 screen, same script and states before and after): 1,687 -> 1,137 words (-33%) over 11 states; -40% across the eight states I treated as text-heavy (three Lakbay states, Araw, Review, Home, Chooser, Kalagayan; chosen by judgement, not by the numbers). Lakbay start -71%, Lakbay obstruction -51%, Review -46%, Chooser -34%, Kalagayan -31%, Home -28%. Araw -20%, Ayos -19%, Tahanan -3% and Katuwang 0% fell short of the 50-60% target (Katuwang now shows a matrix, which adds labelled cells rather than prose; Tahanan keeps its room list and limitation note). Table: `.evidence/v4/textcount-table.md`.

**Performance** (`scripts/perf3.mjs`, 1440x900, Edge, ANGLE / Direct3D 11 on Intel UHD Graphics, the integrated GPU; the RTX 4060 was not the renderer in use). V3 numbers come from an earlier session, so this is a comparison, not a controlled A/B. Table: `.evidence/v4/perf-table.md`. Median frame time: opening film 33.4 -> 20.9 ms, route playback 16.9 -> 11 ms, timeline at 4x 13.4 -> 7.2 ms; frames over 50 ms in the film 34 -> 3. JS heap after the run 50 MB (V3: 45 MB).

**Visual review**: before/after sheets in `.evidence/v4/comparisons/` (desktop 4 sheets, mobile 2 sheets, 20 screens each size). Diagram specimens: `.evidence/v4/diagrams/`. Console errors: none on the 40 sweep screens (V3 logged a hydration error #418 on Review and the assistance inquiry).


## V4.1 verification (2026-12-22)

Evidence: `.evidence/v41/` (`after/` full-resolution screens, `frames/` rehearsal frame sequences, `comparisons/` V4 vs V4.1 sheets, `mobile/`, test logs, `perf-table.md`). No human participants: none of this is usability testing.

**Same final production build** (`http://127.0.0.1:3200`, last rebuild after the final code change): desktop 111 passed, 0 failed, 2 skipped (the two phone-only sheet tests are `test.skip` on desktop, not counted as passed), 13.0 min (`e2e-desktop-last.txt`); mobile 113 passed, 0 failed, 0 skipped, 13.6 min (`e2e-mobile-last.txt`). One worker throughout. `tsc` clean, ESLint 0 errors (6 warnings), Vitest 28 files / 203 tests passed.

**Defects found and fixed during the pass** (each caught by a test, a scan or a screenshot):
- Katuwang heading said "One activity still needs someone" above five rows of four different kinds; it now counts everything listed and groups it.
- A mouse drag on the phone sheet grip was undone by the click the browser fires afterwards (touch does not do this). Found by a failing repeat test (2 of 5 passed); fixed, 5 of 5 pass.
- The tooltip text stayed in English after switching to Filipino (stale `title`). Syncing it with every `aria-label` change made the timeline stutter in one measurement, so the sync is batched.
- The pause and resume buttons the tests use were hidden when the phone sheet collapsed; they now live on the always-visible journey bar.
- A word-boundary escape in a template literal silently broke phrase translation; found by a unit test.
- Filipino leftovers found by `scripts/fil-scan.mjs`: demo activity titles, finding messages, the printable summary's limits, stage aria label, the default disclaimer, "cm cm" typo.

**Flaky runs, reported as they happened:** one full desktop run on this code had 4 failures, all "routes still Checking" 30 s timeouts, while the machine was at 77-100% load from other applications (29 min instead of 12); the next full run on the same build passed 111 of 111. I treat that as load, not a pass-by-retry: nothing was changed between the two runs.

**Accessibility (automated)**: `scripts/axe-v4.mjs`, 56 scans (English and Filipino, 1366 and 390 px, 14 screens including the obstruction state and Gaan) on the V4.1 build: 0 violations. Not covered: the open sheet states, screen readers, switch or voice control, real caregivers.

**Filipino**: `src/i18n/names.test.ts` checks that every room, furniture, door and window name in the three demonstration homes and the three templates has a Filipino form. An English-word scan of twelve Filipino screens left only user-entered or proper content (the demonstration diagnosis note, the Philippine office name "Persons with Disability Affairs", the word "wheelchair", which Filipino also uses). A native speaker has not reviewed the wording.

**Performance** (`scripts/perf3.mjs`, 1440x900, Edge, ANGLE / Direct3D 11 on Intel UHD Graphics, the integrated GPU; not the RTX 4060). Two earlier V4.1 runs were taken while other applications held the machine at 53-100% load and gave erratic numbers (one timeline segment 200 ms median); I did not use them. The run below was taken at 40-50% load: median frame time is equal to or better than V4 on every segment (opening film 20.9 -> 13.8 ms, route playback 11 -> 7 ms), and no segment has more than 2 frames over 50 ms. The breathing animation adds a 120 ms ambient redraw on the rehearsal screen only. JS heap 47.5 MB. See `.evidence/v41/perf-table.md`. Treat single-run numbers on this shared laptop as indicative.

**Visual review**: 17 requested full-resolution screens (`after/e01`-`e17`), phone collapsed / half-open / expanded at 390 and 360 px for Rehearse and Tahanan, frame sequences for Reyes (doorway), Santos (furniture gap), Dela Cruz (turning space) and one phone sequence, and 6 V4 vs V4.1 comparison sheets (40 screens, no overflow, no console errors). Inspected by me in this session.

**Not verified:** usability with real people; touch hardware (Pixel 7 emulation only); a native-speaker Filipino review; sound (unchanged, not listened to in this pass); the opening film's content (unchanged; frame times measured); the V4.1 text-length effect (deliberately not measured or targeted).

# V5 validation (2026-12-23 / 24)

All automated. No human participants, no real devices, no clinical review, no OS notification-delivery test.

| Check | Result | Evidence |
|---|---|---|
| TypeScript, ESLint | 0 errors (lint: 6 pre-existing-style warnings) | — |
| Unit tests (Vitest, 4 workers) | 211 / 211 (adds Alaga recurrence, local-midnight, de-duplication, snooze, explicit completion, correction history, edit-from-today; roadmap reminders step) | — |
| Full e2e, desktop (Edge, 1366x768) | 121 passed, 2 skipped (phone-only by design), 1 failed then fixed (my nav-label update in `quality.spec.ts`; re-run passed) | `.evidence/v5/e2e-desktop.txt` |
| Full e2e, mobile (Pixel 7 emulation) | 124 / 124 | `.evidence/v5/e2e-mobile.txt` |
| Final-build re-checks (after the last CSS/hydration fixes) | V5 + offline/Gaan/language: 46/46; V5 + overview: 40/40 | `e2e-final-targeted.txt`, `e2e-final-recheck.txt` |
| V5 e2e coverage | 4 destinations; create/record/correct/persist; weekdays; snooze ≠ done; simulated day leaves real records untouched; notification permission/denied; demo reset restores seeds, keeps custom household + preferences; header quick reset with confirm; preferences reset keeps households; presentation mode + Esc; Gaan without WebGL | `e2e/v5.spec.ts` |
| Service worker / dev isolation | prod worker → dev on same origin → worker and caches retired, data kept, `light.ts` HMR + refresh clean; per-build cache retirement | `OFFLINE.md`, `.evidence/v5/sw-dev-check.mjs` |
| Accessibility (axe, WCAG 2 A/AA) | 64 scans (EN/FIL × 1366/390 × 16 screens incl. Alaga and Alaga in Gaan): 0 violations. Open dialogs, the people card and presentation bar were not scanned. | `.evidence/v5/axe-v5.json` |
| Responsive | 8 widths (320, 360, 390, 768, 1024, 1366, 1440, 1920) × 8 screens: 0 px horizontal overflow, 0 console/page errors on the final build | `.evidence/v5/screens/`, `sheets/` |
| Performance (`scripts/perf3.mjs`, Edge, Intel UHD) | no segment with frames >50 ms; furniture nudge+replan median 7 ms; 4× timeline median 7.1 ms; heap 42.6 MB | `.evidence/v5/perf-v5.json` |

Defects found and fixed during V5 verification: hydration mismatch on `/alaga` (client-only now); clock-dependent text prerendered on `/day` and `/review` at build time (now rendered after hydration); six preparation steps colliding at 320–360 px and, after a first fix, covering the house on phones (now one compact row); "Hide steps" hidden on phones; day arrows used undo/redo glyphs.

Known cosmetic: at 320 px the "Reminders" and "Review" step labels nearly touch.
Not verified: real phones, screen readers, OS notification delivery, older-adult usability, clinical wording review, RTX 4060 render path.

## V5 Home visual regression (2026-12-24) — reproduced, root-caused, fixed

Reproduced on the production build (`.evidence/v5/regress/before/`, script `repro.mjs`): Home was correct only in 3D. Root causes, each confirmed by screenshots before changing code:

1. **Flat views ignored the narrative column.** On Home, only the 3D view keeps clear of the text (camera `viewShift`). Plan and Gaan drew across the full stage under the narrative. Home offers no 3D/Plan switch, so a Plan chosen on the Edit tab (now a tab of Home in V5, so far easier to reach) persisted into Home and survived refresh. Fix: `Hero` publishes its measured footprint (`--hero-r`, `--hero-h`) and the Plan/Gaan stages lay out beside it (desktop) or below it (phones); the Plan box also reserves the floating toolbar on phones; Gaan's plan gets a real height and scrolls together with the text.
2. **Theme leak in Plan.** `Plan2D` painted a hard-coded porcelain background, so the evening theme showed a light page under light text. It now uses `--paper`; plan labels on the (always light) floors keep the drawing's dark ink in the evening theme.
3. **Camera after navigation.** (a) Nothing reframed the house on returning Home; (b) the rig's command subscription omitted `shift` (stale closure, reset framed with zero shift); (c) a refit after the canvas resized was undone by a camera tween still flying to a target computed for the old size. Fixes in `Stage.tsx` (reframe on entering Home) and `CameraRig.tsx` (dependency + cancel the stale tween on refit).

Regression coverage (`e2e/v5.spec.ts`): "Home layout with flat views" (Plan, Gaan, Plan-evening; desktop + mobile; after navigation and after reload: rooms may not lie under the narrative; evening plan background must not be porcelain) and "returning Home frames the house the same way as a fresh load" (camera zoom/target within tolerance). 7/7 on the production build. Not proven by re-running against the broken build.

Manual inspection on the production build (`.evidence/v5/regress/after/`, 120 screenshots = 60 cases × after-navigation + after-reload): Reyes EN at 360, 390, 768, 1366, 1440, 1920 × light/evening × 3D/Plan/Gaan; Reyes FIL at 390/1366 × both themes × 3 modes; Santos and Dela Cruz at 390/1366 × 3 modes. 0 page errors, 0 horizontal overflow. Before/after: `.evidence/v5/regress/before-after-desktop.png`, `before-after-mobile.png`.

Remaining, accepted: on phones the Plan view on Home is small and its dimension labels are dense (the same drawing and scale as the Edit tab).

## V5 release verification (2026-12-24, final production build)

| Check | Result | Log |
|---|---|---|
| TypeScript / ESLint | 0 errors | `.evidence/v5/lint-final.txt` |
| Unit | 211 / 211 | `.evidence/v5/unit-final.txt` |
| E2E desktop | 126 passed, 2 skipped (phone-only), 0 failed | `.evidence/v5/e2e-desktop-release.txt` |
| E2E mobile | 127 passed, 1 skipped (desktop-only), 0 failed | `.evidence/v5/e2e-mobile-release.txt` |
| Offline start + persistence, Gaan without WebGL, WebGL-loss recovery | pass, both projects | same logs |
| Service worker | dev isolation + per-build cache retirement verified 2026-12-23 (`OFFLINE.md`); unchanged since | — |
| Walkthrough film → entry → Home → Lakbay → Ayos → Araw → Alaga → Review, EN + FIL, 1366 + 390, fresh browser | all steps pass, 0 console/page errors | `.evidence/v5/final/` |
| Screens at 8 widths + flows | 0 errors, 0 overflow | `.evidence/v5/screens/` |

Final-polish changes: phone plan labels (names by default; sizes and door widths for the selected room; no overlap), Alaga dates follow the app language, people chips limited to Daily Care (they covered the plan while editing). Limitations, classified by demo / pilot / public release: `TECHNICAL_LIMITATIONS.md` (last section).

# V5.1 validation (2026-12-24, final production build)

| Check | Result | Evidence |
|---|---|---|
| Unit | 211 / 211 | `.evidence/v51/unit.txt` |
| E2E desktop (all V2–V5 specs + new `e2e/v51.spec.ts`) | 135 passed, 2 skipped (phone-only), 0 failed | `.evidence/v51/e2e-desktop.txt` |
| E2E mobile | 136 passed, 1 skipped, 0 failed | `.evidence/v51/e2e-mobile.txt` |
| Re-check after the last two fixes (landing + opening specs, both projects) | 30 / 30 | `.evidence/v51/e2e-final-recheck.txt` |
| Accessibility (axe, WCAG 2 A/AA) on `/welcome`: EN/FIL × 1366/390 × 3D/Gaan | 8 scans, 0 violations | `.evidence/v51/axe-landing.json` |
| Landing at 320, 360, 390, 768, 1024, 1366, 1440, 1920 (+ FIL 390/1366) | 0 overflow, 0 console/page errors; full-page and per-chapter shots inspected | `.evidence/v51/landing/` |
| Film, desktop: full sequence, 1 frame/s, ends on household selection | coherent six-shot sequence, 0 errors | `.evidence/v51/film-1366/`, `film-1366-sheet.png` |
| Film, phone (still-frame version) | 0 errors, ends on household selection | `.evidence/v51/film-390-still/` |
| Performance (Edge, Intel UHD, 1440×900) | hero text 0.7 s; canvas 1.7 s; CLS 0.079; landing scroll median 13.9 ms; film median 20.9 ms (~48 fps), ≤3 frames > 50 ms; film ×3: always 1 canvas, heap 12 MB flat, 0 lingering audio nodes | `.evidence/v51/perf.json` |

Changed existing tests (entry steps only, assertions unchanged): `core.spec.ts` "the opening" tests now reach the film through the landing page's "Watch the introduction", because V5.1 deliberately stops auto-playing it; one test name changed from "about nineteen seconds" to "about twenty-four seconds". Not tested: real phones, screen readers, a listening test of the film's sound, the RTX 4060 path.

# V5.2 validation (2026-12-24, production build)

| Check | Result | Evidence |
|---|---|---|
| Unit | 211 / 211 | `.evidence/v52/unit.txt` |
| E2E desktop, full suite | 133 passed, 2 skipped, 1 failed → fixed (the setup wizard now ends at `/workspace`; URL assertion updated) and re-run passing | `.evidence/v52/e2e-desktop.txt` |
| E2E mobile, full suite | 129 passed, 5 skipped, 2 failed → fixed (same wizard URL; "Restart live presentation" now skipped on phones because the real-time opening is desktop-only) | `.evidence/v52/e2e-mobile.txt` |
| Re-check on the final build (opening, landing, routing, setup, restart, offline, Gaan; both projects) | 51 passed, 5 skipped (desktop-only opening tests on phones) | `.evidence/v52/e2e-final-recheck.txt` |
| Accessibility (axe) on `/`: EN/FIL × 1366/390 × 3D/Gaan, captured while the opening plays | 8 scans, 0 violations (one serious `aria-hidden-focus` found and fixed by making the hidden page `inert`) | `.evidence/v52/axe-landing.json` |
| Landing at 320–1920 px + FIL | 0 overflow, 0 console/page errors | `.evidence/v52/landing/` |
| Opening, fresh browser at `/` | starts by itself, silent (no audio context), Skip visible at 1.1 s, same route throughout, one canvas, landing revealed at 13.7 s; frame median 13.8 ms, p95 20.8 ms, 1 frame > 50 ms (Edge, Intel UHD) | `.evidence/v52/perf.json`, `opening-1366/`, `opening-1366-sheet.png` |
| Metadata | favicon SVG/PNG, Apple touch icon, PWA icons (192, 512, maskable), manifest, Open Graph and Twitter tags all served (HTTP 200) | — |

Changed tests (routes only, assertions kept): helpers map `/` to `/workspace` for the workspace Home; "the opening" tests rewritten for the automatic landing-page opening (no choice screen, silent, Skip, never replays by itself, replay from landing/Help/Settings). Research: Leones et al. (2021) figures checked against the full PDF.

# V6 validation (2026-12-25, final production build)

| Check | Result | Evidence |
|---|---|---|
| Unit | 211 / 211 | `.evidence/v6/unit.txt` |
| E2E desktop, full suite | 135 passed, 2 skipped, 0 failed | `.evidence/v6/e2e-desktop.txt` |
| E2E mobile, full suite | 130 passed, 7 skipped (desktop-only opening and pointer tests), 0 failed | `.evidence/v6/e2e-mobile.txt` |
| New V6 tests | Try a demo opens Reyes in one click; Get started opens setup; opening once per session (new tab replays, refresh and deep links do not, returning visitors included); no editing bar in Daily Care after selecting furniture in the editor; Home never shows editing tools | `e2e/v51.spec.ts` |
| Accessibility (axe) on `/`, EN/FIL × 1366/390 × 3D/Gaan | 8 scans, 0 violations | `.evidence/v6/axe-landing.json` |
| Opening, production, 1440×900 and 390×844 | desktop: wordmark → plan → walls → furniture → landing in ~7 s, one canvas, 0 errors, video + 0.5 s frames; phone: no canvas, still landing | `.evidence/v6/opening-1440/`, `opening-390/` (`*.webm`) |
| Recorded first-time demo (new tab → opening → Try a demo → Home → rehearsal → 8 cm → alternatives → Today's care → record → Review) | all 9 steps pass, 0 errors | `.evidence/v6/demo-recording/` (`*.webm` + step screenshots) |
| Click counts (scripted, same flows) | Reyes Home 3 → 1 · obstruction result 5 → 3 · reminder recorded 6 → 4 · home editor 4 → 2 | `.evidence/v6/clicks-before.txt` (live V5.2), `clicks-after.txt` |

Changed tests (behaviour changes, assertions kept): opening tests for per-session autoplay and no landing replay button; Get started now goes to `/start/new`; Daily Care tab names; Home sub-pages show "← Home" instead of tabs; *Edit my home* link replaces the Edit tab; snooze/show-in-house are under *More*; *Start rehearsal* label; wizard step-2 wording; overlap test targets the new task list. Not tested: real phones, screen readers, families. Fewer clicks is not evidence of better usability on its own.

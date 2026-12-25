# HabiTara progress log

Local prototype, separate from ANAMNESIS (which was only read, never modified). No git commits, pushes, deployments, backend or paid assets. All data is fictional.

## Phases

| Phase | Work | State |
|---|---|---|
| 1 | Read the project-scoped skills in `Anamnesis/.claude/skills` (design-taste-frontend, interface-design, threejs-fundamentals/geometry/materials/lighting/interaction/shaders/animation/performance/react-three-fiber) and the global `impeccable`; chose the art direction (`docs/DIRECTION.md`) and the architecture | done |
| 2 | Canonical house model (cm), procedural miniature house, camera rig, synchronized SVG plan | done |
| 3 | Route engine (heading-aware A*, ghost path, pinch measurement), wheelchair model and playback, furniture drag, validation, undo/redo | done |
| 4 | Before/after viewers with linked cameras, what-if simulator | done |
| 5 | Caregiver scheduling, First 24 Hours timeline with sun and interior light | done |
| 6 | Clinical workspace, teach-back, review items, printable summary | done |
| 7 | Opening film, 12-chapter tutorial, settings, demo/sandbox/tutorial isolation, reset | done |
| 8 | Visual review, tests, accessibility audit, performance measurement, documentation | done |

## Decisions worth knowing

- **One model.** `src/domain/house.ts` holds walls, openings, rooms and furniture in centimetres. The 3D scene, the 2D plan, the route planner and placement validation all read it. Wall pieces come from one function (`domain/walls.ts`).
- **Route engine.** 5 cm cells x 8 headings, forward/reverse/turn-in-place, 1.25 cm sub-cell refinement. When no route exists, a narrow "ghost" path shows the intended way, pinches along it are measured exactly (rectangle-to-rectangle distance), and the chair stops at the furthest state it can truly reach. Door and furniture findings are independent, so moving a table never resolves a doorway.
- **Bedroom relocation** means Tatay sleeps in Andrea's room (the route anchor moves). Furniture never teleports.
- **Workers.** Planning runs in a Web Worker, falling back to the main thread.
- **Labels** are plain DOM positioned from the camera. drei's `Html` triggered React 19 root-unmount errors.
- **No Tailwind.** Hand-written CSS with tokens; fewer dependencies for the same result.
- **Scheduling and teach-back** were written as independent pure modules and verified by their own tests.

## Defects found by the tests and fixed

- Quick navigation lost review notes (200 ms debounced save). Now flushed on `pagehide`, `visibilitychange` and `beforeunload`.
- Closing/opening the comparison fired a WebGL context-loss event on the unmounted canvas and wrongly showed "3D paused". Only a canvas still attached to the page counts now.
- Stage collapsed to zero width on phones; toolbar clipped on phones.
- Wardrobe hid the wheelchair's start position; moved. Contact shadows appeared before furniture settled in the film; now part of each furniture group.
- Contrast failures found by axe (faint text on the highlight colour; caregiver tag).

See `docs/VALIDATION.md` for results and `docs/DIRECTION.md` for the design rationale.


# Second pass: final creative direction (2026-12-20)

Resumable record. Phases from the second brief, all done.

| Phase | Work |
|---|---|
| 1 Audit | Baseline screenshots saved to `.evidence/baseline/`; issues recorded: overview text collision, narrow serif, measurement label over the chair, identical comparison, hidden links and collapsed stage on phones |
| 2 Visual foundation | Newsreader + Manrope; new palette tokens; protected narrative column; reduced Overview toolbar; bottom sheet on phones; full-bleed canvas with a camera shift (no resize on hand-off) |
| 3 Architecture | Brighter walls and light; fan, curtains, calendar, glass of water, utensils, folded blanket (decorative, never colliding); screen-space leader labels |
| 4 Opening film | Prelude (sound, silent, skip), then ~19 s directed camera path through the live house, captions, wordmark, hand-off to the Overview; reduced-motion still cards; pauses when hidden; WebGL fallback |
| 5 Sound | `AudioManager`: procedural felt-piano motif, wood, paper, rolling tied to movement, ambience that follows the clock; four volume buses, persistence, cooldowns, visibility and context recovery |
| 6 Rehearsal | Plain finding ("8 cm too narrow for the modeled chair."), one context action (Begin, Pause, Resume, Replay), following camera, progressive route reveal, flag to review, "No obstruction found in this model." |
| 7 Planning | Honest comparison (empty state, ghosts, linked or independent cameras, summary); requested vs confirmed vs declined; 24 h timeline with speed, previous, next, restart |
| 8 Guided story, Settings, Help | "Ernesto's first day" (eight chapters); Demo Mode with Restart live demonstration and targeted resets; Help with Show me |
| 9 Performance and accessibility | Graphics presets and shadows toggle; film pixel-ratio cap; measured per-moment frame costs; axe clean |
| 10 Regression | 71 unit, 66 desktop browser, 13 mobile tests, all passing; visual review of contact sheets |
| 11 Handoff | `PRODUCT`, `DESIGN_SYSTEM`, `NAVIGATION`, `DEMO` (three scripts), `VALIDATION`, `ASSET_CREDITS`, `TECHNICAL_LIMITATIONS`, `SUBMISSION` |

Changed on the way: the tagline is now "Rehearse the day before it happens." and the older "Before they come home." remains only in the first-pass history above.


# V3: personalised, accessible, inclusive (2026-12-20)

Nothing was committed, staged, pushed or deployed. Backup of the V2 source: `Desktop/HabiTara-backups/v2-<timestamp>` (verified readable).

| Phase | Work | State |
|---|---|---|
| 0 | Backup, baseline, reading V2 | done |
| 1 | `PlanSpec` and `compile()`, household model, per-household anchors and routes, persistence, V2 migration, recovery | done |
| 2 | Entry, setup wizard, Kalagayan, Tahanan (templates, quick route, editor) | built; covered by the 106-spec desktop and mobile suites (passing) and a six-viewport visual sweep |
| 3 | Planner generalised, six result states, swept re-check, what-if | built; covered by the 106-spec desktop and mobile suites (passing) and a six-viewport visual sweep |
| 4 | Ayos (budget, search, comparison), Alalay | built; covered by the 106-spec desktop and mobile suites (passing) and a six-viewport visual sweep |
| 5 | Araw, Katuwang, concerns, Homegoing review | built; covered by the 106-spec desktop and mobile suites (passing) and a six-viewport visual sweep |
| 6 | Gaan, service worker, English and Filipino | built; Gaan and one offline scenario verified in the browser suite; other offline paths untested |
| 7 | Three demonstration households | three households and three guided demonstrations done; tests pass |
| 8 to 10 | Visual polish, full regression, measurements, handoff | see `docs/VALIDATION.md` |

## Decisions

- Rooms are authoritative; walls are derived, so 2D, 3D and collision cannot disagree.
- Centimetres at 0.5 cm resolution instead of integer millimetres (see `HOUSEHOLD_MODEL.md`).
- The engine reads the active household through a live `HOUSE` projection; the worker receives the house with each job.
- The planner's turn check was tightened and a swept re-check added; two V2 tolerances were changed (path simplification 3.5 to 0.8 cm). A path that fails the sweep is shown as *Calculation requires review*, never as a success.
- Ayos uses a coarse planner only to screen candidates; every shown result is full resolution.
- Result labels were renamed to the six states in the V3 spec.
- Demonstration households are reset, never deleted; custom households are never touched by demo resets.


# V4: visual simplicity, interactive diagrams, human-centred UX (2026-12-22)

Spec record: `docs/V4_SPEC.md`. Nothing committed, staged, pushed or deployed. Backup of the V3 source: `Desktop/HabiTara-backups/v3-20261222-142824`. Baseline screenshots: `.evidence/v4/before/` (390x844 and 1366x768, 20 screens each).

| Phase | Work | State |
|---|---|---|
| 0 | Backup, V3 baseline screenshots, spec record | done |
| 1 | Five-destination navigation (Home, My Space, Rehearse, My Day, Review), section tabs carry the Filipino names, utilities menu on phones, 16 px body type | done (shell); microcopy per feature below |
| 2 | Diagram system `src/ui/diagrams/` (clearance, turning, wheelchair views, mobility/activity/period/step illustrations, avatars) with geometry tests | done; extended by feature work |
| 3 | Lakbay clearance visualisation and rehearsal panel (route menu, states A-D, doorway/furniture/turning/step diagrams, what-if with reset and compare) | done |
| 4 | Kalagayan guided profile (summary with per-value Edit, five-step flow, wheelchair dimension diagram), wizard mobility step | done |
| 5 | Tahanan contextual editor, View menu, label de-duplication; Ayos "What can we change?" with before/after/compare and passage diagram | done |
| 6 | Araw timeline (lanes, no overlaps), Katuwang availability matrix, uncovered-first list | done |
| 7 | Home roadmap, household chooser with pre-rendered previews, Review with numbered plan markers | done |
| 8 | Gaan 2D plan (glyphs, markers, "Gaan · 2D" chip), Filipino strings, phone layout fixes | done; Filipino screens reviewed in screenshots, not by a native speaker |
| 9 | Motion and sound: kept existing sound and camera; diagram draw/approach/fade, crossfades, View menu; reduced motion honoured | partly: motion added where listed; the opening film and its hand-off were kept as they were (frame times re-measured, not re-listened to), and no sound was listened to in this pass |
| 10 | Visual inspection, regression, documentation | done: see `VALIDATION.md` and `.evidence/v4/` |

## V4 decisions
- Navigation groups live in `Shell.tsx` (`GROUPS`); URLs are unchanged, so deep links, back/forward and the tutorial keep working. `/profile` sits under Home; `/plan` under My Space; `/care` under My Day.
- Dev iteration uses `NEXT_DIST=.next-dev next dev -p 3201`; production stays on 3200 with `.next`.
- Each feature writes its V4 copy to its own `src/i18n/v4-*.ts` dictionary (later spreads override older keys).


# V4.1: final visual and interaction refinement (2026-12-22)

Refinement pass over V4 (no new modules). One agent, one Playwright worker, sequential heavy tasks, memory checked before each. Backup of the V4 source: `Desktop/HabiTara-backups/v4-20261222-195744`. V4 screenshots used for comparison: `.evidence/v41/before/` (copied from `.evidence/v4/after/`); V4.1 evidence: `.evidence/v41/`.

| Item | What changed | State |
|---|---|---|
| 1 Visual hierarchy | Rail recedes on a tinted surface with a stronger active state; the panel is the lightest surface; primary buttons and the toolbar have a little physical depth; evening theme gets its own panel tone | done |
| 2 Kalagayan | New original illustrations (`diagrams/People.tsx`): filled figures with clothing, hair, equipment in natural tones, rendered at 128 px (104 px on phones); larger wheelchair front/side views with live dimension arrows | done |
| 3 Katuwang | The heading now counts everything listed ("5 things need attention"; it used to count only unassigned activities and said "One activity still needs someone" above five rows). Needs are grouped: Nobody confirmed, Waiting for a reply, Said no, Helper not available, Double-booked, Also check. One contextual verb per row instead of repeated "Change". Matrix gained a legend, taller cells and row highlight | done |
| 4 Phone | Three-state sheet (collapsed, half, expanded): drag with velocity settle, tap, Up/Down/Home/End keys, explicit collapse and expand buttons, reduced motion honoured. The screen's one primary action (Begin / Pause / Resume) stays in the collapsed bar. Demonstration households show just the surname on phones; header fits at 360 px | done |
| 5 Immersive rehearsal | While the chair travels the rail, tabs, household and role controls and the stage toolbar step back; a Pause / Resume, Stop and Exit bar appears; on phones the sheet collapses to its Pause bar; at the obstruction the chrome returns and the clearance diagram is shown with the doorway and chair in frame. Camera tracking is the existing follow camera (driven by the real path sample) | done; verified for all three households |
| 6 Characters | Three distinct looks (Ernesto: silver hair and sage shirt; Elena: dark hair in a bun and terracotta top; Ramon: white hair and ochre shirt), collar, ears, nose, lap blanket, calmer posture; casters now roll with the chair; breath and a small head settle only on the rehearsal screen, off for reduced motion | done |
| 7 Filipino | App-owned room, furniture, door and window names, demo activity titles, route names, engine and schedule sentences, printable summary limits, stage aria label, tooltips and sr-only states now follow the language (`src/i18n/names.ts`, tested); user-entered names are never translated | done; checked by an automated English-word scan plus screenshots, not by a native speaker |
| 8 Timeline | Readability at 360 and 390 px checked; the selected activity carries the label; the detailed activity list is the panel list under the timeline; stale sheet grip removed from My Day | done |
| 9 QA | See `VALIDATION.md` | done |

# V5: final development and experience overhaul (2026-12-23)

Spec record: `docs/V5_SPEC.md`. Backup of V4.1 source: `Desktop/HabiTara-backups/v41-20261223-225527` (taken after the service-worker fix). Evidence: `.evidence/v5/`. Nothing committed, staged, pushed or deployed. Dev server port 3201 (`npm run dev`), production 3200.

Done, in order:
1. Turbopack / service-worker isolation (see `OFFLINE.md`); vitest capped at 4 workers.
2. Navigation: four destinations (Home, Rehearse, Daily Care, Review) with plain-language tabs (`src/ui/Shell.tsx`, `src/i18n/v5.ts`).
3. Alaga: domain (`src/domain/alaga.ts`, tests), demo seeds (`alaga-seed.ts`), `Household.alaga` with migration, page `/alaga` (`src/ui/alaga/`), in-app alerts (`AlagaWatcher`), optional discreet browser notifications, read-only "today's real reminders" inside Araw, care records in Review and the printout.
4. Resets: restart guided experience, reset app preferences, reminders-only reset, header "Reset this demonstration…", honest wording on "Remove data".
5. Guided preparation steps extended with Reminders; skippable.
6. Presentation mode (`PresentBar`).
7. People in the house (`PeopleCard`): patient and family members from chips, the 3D wheelchair and family markers; also in Gaan.
8. Old e2e specs updated for the new navigation labels only (assertions unchanged); new `e2e/v5.spec.ts`.

Deferred (P2, not attempted): advanced character animation, more cinematic sequences, environmental effects, background notifications.

## V5 release freeze (2026-12-24)

Home visual regression fixed (flat views vs narrative column, Plan theme leak, camera reframe on return; see `VALIDATION.md`). Final polish: phone plan labels, Alaga date locale, people chips only in Daily Care. Release verification passed on the final build. V5 source backup: `Desktop/HabiTara-backups/v5-final-20261224-180218`. **Development frozen.** No V5.1/V6 started.

# V5.1 — The Homecoming Experience (2026-12-24)

Landing page at `/welcome` (first visits land there; returning visitors keep `/` = their household and get "Resume" on the landing page), film re-directed into six shots (~24 s), entry flow landing → optional film → household selection → app. Spec: `docs/V5.1_SPEC.md`. Verification: `VALIDATION.md` (V5.1). Backup: see the V5.1 backup line below. Development frozen again after verification.
Backup of the V5.1 source: `Desktop/HabiTara-backups/v51-final-20261224-195423`.

# V5.2 — Seamless entry, brand identity, research (2026-12-24)

`/` is the landing page with an automatic, silent ~12 s opening in the same canvas (Skip / Esc; never replays by itself; replay from the landing page, Help, Demo mode). Workspace Home moved to `/workspace`; `/welcome` is an alias; returning visitors get *Resume*. The old prelude/film overlay (`Intro.tsx`) was removed. New mark and brand assets (`docs/BRAND.md`, `public/brand/`), favicon, PWA icons, Open Graph. Literature review and problem-to-feature matrix in `docs/RESEARCH.md`. README redesigned with screenshots and diagrams (`docs/images/`).

# V6 — Simpler experience and the signature opening (2026-12-24/25)

Backup before V6: `Desktop/HabiTara-backups/v52-pre-v6-20261224-221137`. Not pushed or deployed (awaiting approval).

- **Opening:** the HabiTara wordmark (extruded block letters) tips over and slides stroke by stroke onto the real wall lines of the Reyes plan, the walls rise, furniture settles, Ernesto appears, and the landing page arrives (about 7 s, `src/ui/landing/WordToHouse.tsx`, `HouseScene` `build`/`held`/`extra`). Plays automatically once per browsing session (`sessionStorage`, no permanent flag): a new tab plays it, a refresh or internal navigation does not, deep links are never interrupted. Full-viewport during the opening, then the stage settles into its column. Skip/Esc, silent, reduced-motion/phone/Gaan/no-WebGL fallbacks. The landing page no longer has a replay button (Help and Settings keep replay).
- **Landing:** one headline and two actions: *Get started* (setup) and *Try a demo* (opens the Reyes household in one click); returning visitors get *Continue my home*. The duplicate header button is gone.
- **Navigation:** four destinations only. Home's four header tabs were removed; Home's sub-pages show "← Home · ‹page›". Daily Care keeps three local tabs, renamed *Today's care*, *Day plan*, *Family*.
- **Home:** headline, one recommended next action, and three plain links (Edit my home · Update ‹name›'s profile · Plan daily care). The six-step roadmap and duplicated links were removed.
- **Contextual controls (root cause fixed):** furniture/door editing bars now render only in the editor, and leaving the editor (or any spatial screen) clears the selection, door and any drag in shared state. This removed the stray "kitchen counter · Remove" bar that followed people into Daily Care.
- **Daily Care:** *Today's care* is an agenda without the 3D stage; each reminder shows one primary action, with Not done, Snooze and Show in house under *More*. *Show in house* opens Home with the room framed.
- **Rehearse:** *Start rehearsal* → result → *Explore alternatives* / *Save for review*.
- **Setup:** step 2 now asks "How do they usually move around?" (the steps already asked plain questions).

# V7 review build — story-first experience, continuous landing (2026-12-25)

Journey map: `docs/JOURNEY_V7.md`. Not pushed or deployed (awaiting review).

- **Default demo is a story** (`/story`, `src/ui/story/`): six stages, each one plain question and one action, told with the real 3D house on a practice copy of the Reyes household (nothing saved changes): meet Ernesto → tap his bedroom in the house → watch the modeled chair stop at the 60 cm door (diagram 60 / 68 / 8 cm) → try a hypothetical 75 cm doorway → his day hour by hour, ask Liza for the unassigned 10:00 help (a request, not a yes) → what to ask the care team → *Set up my home* or *Explore the Reyes home freely*. No toolbar, rail, View menu or editing tools in the story. "Explore freely" is always in the story header. The landing's primary action is **Try the story**; returning visitors keep **Continue my home**.
- **Opening**: the wordmark is set in Newsreader (italic *Tara*) and built from ~2,000 small architectural pieces (one instanced mesh); the pieces lift off the letters and lay themselves along the Reyes wall lines; walls rise; furniture settles; the camera lands on exactly the pose the scroll camera starts from.
- **Landing scroll**: one fixed full-viewport canvas that never resizes; a scroll-progress camera director interpolates authored poses every frame (damped, reversible, frame-rate independent); scroll position is read in a passive rAF-batched listener into a ref (React state changes only at chapter boundaries); no scroll hijacking or snapping; a paper fade keeps the text column readable; text enters and leaves with opacity/transform only.
- **Family**: a plain day schedule (time · activity · who · status) first; the availability grid and table moved behind "See everyone's hours".
- **Set up my home**: step 1 asks only the name; age, date, condition and household name are behind "Add more details (optional)". Steps 2 and 3 already used illustrated choices.
- Care team screens already had plain one-line introductions; unchanged.

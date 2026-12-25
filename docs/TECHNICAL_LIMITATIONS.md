# Technical limitations

See `docs/SIMULATION.md` for the planner and `docs/HOUSEHOLD_MODEL.md` for the data model.

## Simulation

- A rectangle on a 2D plan, 5 cm cells x 8 headings. Not a model of a person: no ability, balance, fatigue, caregiver help, door swings in use, ramps, slopes, soft floors or unlisted objects.
- Gaps within a few centimetres of the chair width are reported conservatively (grid, 1.25 cm pose refinement, 2.6 cm swept tolerance).
- 45 degree heading granularity can report a "turning" obstruction in tight spaces without a measured pinch.
- Only wheelchair footprints are simulated. Other equipment is disclosed as unsupported, never substituted.
- Quick-route households are partial: end-room sizes are illustrative and destination turning space is not evaluated.
- "No obstruction found in this model" is geometry, not safety or accessibility.

## Geometry editing

Rectilinear rooms only. No new rooms, new doors or drawn walls in the editor; no curved or diagonal walls. Furniture rotates in 90 degree steps. Units are centimetres at 0.5 cm resolution, not integer millimetres.

## Ayos search

Single-item moves on a fixed grid, 220 positions at most; combinations are not explored, so "no arrangement found" means "none in the changes explored". It takes seconds to tens of seconds (worker, with progress). Costs are the family's own estimates; labour, transport and unknown costs are never priced.

## Data and offline

`localStorage` only (about 5 MB browser limit), no sync between devices; cross-tab sync uses `storage` events. Role switching is not authentication. Offline support (service worker) was exercised in one browser-offline-plus-reload scenario (see `docs/VALIDATION.md` and `docs/OFFLINE.md`); only that scenario is verified. Browsers such as iOS Safari may evict storage for rarely used sites.

## Localisation

English and Filipino for essential journeys; some secondary strings are English only. Filipino text has not been reviewed by a native speaker. The teach-back checker is rule-based and unchanged from V2; the instruction seed content is Reyes-specific.

## Route planner heading granularity

The planner uses eight headings (45 degree steps) plus a swept turn check. In very tight spaces this can report a *turning* obstruction for a route that a person with a different approach angle might manage. The Santos household's entrance-to-bed route hit this, so it is not included in that demonstration; nothing is hidden for households you build yourself. Treat a turning obstruction in a tight space as a prompt to measure, not as a verdict.

## Not verified

Real-phone touch, screen readers, listening tests of the sound, the RTX 4060 render path, GPU memory. V2 performance numbers (integrated Intel UHD) are historical; see `docs/VALIDATION.md` for V3 measurements once taken. The opening film was the heaviest V2 sequence (about 26 fps on that GPU).


## V4 limitations

- The Santos duplicate "57.5 cm" label is fixed in the 3D labels and the 2D plan by de-duplicating equal measurements (`src/spatial/measureLabels.ts`); two pinch points still exist in the engine, they are just drawn once.
- Clearance diagrams centre the chair on the gap; real chairs rarely sit centred, so "N cm each side" is a drawing convention. A passing width never means a passing route (turning and approach space are checked separately by the engine).
- Wheelchair side and front views use fixed proportions for height (no height is recorded) and are labelled "not to scale".
- Household chooser previews are static images rendered from the real scene (`public/previews/`, script `scripts/previews.mjs`); regenerate them if the scene changes.
- The availability matrix has five columns (Morning, Midday, Afternoon, Evening, Overnight) to match the care schedule's own period boundaries, not four.
- Text reduction missed the 50-60% goal on Tahanan, Araw, Ayos and Katuwang (see `VALIDATION.md`).
- Not verified: usability with real families or professionals, screen readers, touch hardware other than Pixel 7 emulation, the RTX 4060 as renderer (Intel UHD was used), Reyes/Santos/Dela Cruz previews at every viewport.
- Known small gaps reported by the feature work: non-movable furniture outside the selected room is not keyboard-reachable in the Gaan plan; very long room names truncate on a 390 px plan (the full name is in the room list); in the 3D Plan view a step label can still sit close to the recorded width label; the door "How to measure" card covers much of the small stage on phones; the Ayos passage diagram uses the changed or remaining route rather than offering a route picker.


## V5 limitations (2026-12-23)

- **Reminders only alert while HabiTara is open in a tab.** No push service, no background sync, no service-worker notifications. The page says so. Browser notifications (optional) appear only when the tab is hidden, are discreet, and are never sent for demonstration households. Actual notification delivery to a desktop/phone notification centre was **not** verified (headless tests check permission handling and the setting only).
- Alerts are computed for the **active household** only. A second real household's reminders do not alert until it is selected.
- Alert de-duplication is stored in localStorage (`alaga-alerted`, per day). Two tabs open at the exact same 20-second tick could each show the in-app banner once; browser notifications use one `tag`, so the OS replaces rather than stacks them.
- "Due" lasts 60 minutes after the reminder time, then the occurrence is "Unconfirmed". This is a display rule, not clinical guidance.
- Records are what the family reported. They are not verified adherence, and the app never infers a dose was taken.
- Time zone: occurrences use the device's local time. Travelling across time zones or changing the device clock shifts which occurrences are due; recorded times keep their absolute timestamp.
- Deleting a reminder that started today removes it outright; records already made today stay in storage but no longer appear in history (they would be orphaned). Reminders that started earlier end yesterday and keep their history.
- Demonstration reminders are seeded relative to the day the demo is (re)seeded, so their fictional history moves with the date. Medicines in demonstrations are unnamed ("Medicine A (fictional)").
- Local storage is not encrypted. Reminders, medicine names and observations are stored in this browser's localStorage in plain JSON, like the rest of HabiTara. Exports and printouts state what they contain.
- People card: the patient and family members are opened from chips, from the 3D wheelchair, and (in the simulated day) from family markers. There are no separate 3D figures for each family member outside the simulated day.
- P2 items (advanced character animation, additional cinematic sequences, complex environmental effects, background notifications) were not attempted.
- Not verified: real phones, screen readers, older-adult usability, clinical review of the wording, actual OS notification delivery.


## V5 release: limitations classified (2026-12-24, release freeze)

Each item says what it blocks: **H** = the hackathon demonstration, **P** = a supervised pilot with real families, **R** = eventual public release.

| Limitation | H | P | R |
|---|---|---|---|
| None found that blocks the scripted demonstration on the verified laptop/Edge setup. | — | | |
| Reminders alert only while HabiTara is open in a tab, and only for the active household; no background/push delivery; OS notification delivery never tested. | no | **yes** (families must keep another reminder method; must be said in onboarding) | **yes** |
| Local storage is plain, unencrypted localStorage; no account, backup or multi-device sync; clearing the browser loses data. | no | **yes** (needs an informed-consent statement and an export routine) | **yes** |
| No usability testing with real families, older adults or professionals; no screen-reader or switch-control testing; no real-phone testing (Pixel 7 emulation only). | no | **yes** | **yes** |
| No clinical review of wording (medication, hydration, "do not take an extra dose", mobility). | no | **yes** | **yes** |
| Room sizes: the plan shows the clear interior (e.g. bathroom 170 × 307.5 cm), the room inspector shows wall-centre dimensions (180 × 320 cm); neither is labelled as such. | no | **yes** (label both before families measure against them) | yes |
| Phones: on the Home and Edit plan, room sizes and door widths appear only for the selected room (every value stays one tap away and in the room list); the full-detail plan needs zoom. | no | no | review |
| At 320 px the "Reminders" and "Review" step labels nearly touch. | no | no | yes |
| Two-tab edge case: an in-app reminder banner can appear in both tabs at the same tick. | no | minor | yes |
| Performance measured on integrated Intel UHD only (one run, shared laptop); the RTX 4060 path not measured. | no | no | measure |
| P2 not built: advanced character animation, more cinematic sequences, environmental effects, background notifications. | no | no | optional |
| Demo seeds move with the date (fictional history is relative to the day of reset). | no | n/a | n/a |


## V5.1 limitations

- **Sound:** no recorded audio assets exist in the project. The synthesized music bed and motifs were removed from the film; "Watch with sound" plays the existing procedural household ambience and wheelchair roll only (V2-era effects). Curtain, door and transition sounds were not added. A fully silent film is a one-line change if preferred.
- Not added: depth of field, new character or curtain/door animation (no assets; integrated-GPU performance first).
- The landing scene always shows the fictional Reyes house; the other households appear as still renders of their real scenes (`public/previews`).
- Phones, tablets under 900 px, Gaan and no-WebGL get still renders on the landing page and the still-frame film; the real-time film is desktop-only by design.
- Returning visitors at `/` go straight to their household; the landing page is at `/welcome` (linked from nowhere inside the app yet except bookmarks). The app's wordmark still links to Home.
- Film shot 4: the chair stops where the recorded route geometry stops it; in the Reyes model that is in the hallway approach, a little before the bathroom door frame.
- Layout shift on landing load is 0.079 (under 0.1) and comes from the 3D canvas mounting.
- Not verified: real phones, screen readers, listening tests, RTX 4060.


## V5.2 limitations

- The opening plays only on desktop-width screens with WebGL, outside Gaan and reduced motion. Phones and the fallbacks get the still landing page straight away (by design, to spare affordable phones).
- The opening is silent. The project has no recorded audio assets and the brief rules out code-generated sound, so no sound control is offered on the landing page. The workspace keeps its existing optional (procedural) interface sounds, off by default.
- `/` is now the landing page and the workspace Home is `/workspace`. Old bookmarks to `/` land on the landing page, where *Resume* is one click. All other deep links are unchanged; `/welcome` is an alias of `/`.
- The opening reuses the existing film director's camera path compressed to about 12 s; the wheelchair is shown resting at the doorway rather than rolling.
- The landing text is hidden for the instant before the page decides whether the opening plays (no flash). It depends on JavaScript, like the rest of the app.
- Brand PNGs embed Newsreader/Manrope rendered at export time; the SVG wordmarks fall back to Georgia/Arial where those fonts are not installed (e.g. some GitHub viewers).
- Research: the PSA 2024 internet-access figures were taken from the official release text but the PSA page could not be opened directly (HTTP 403); Philippine stroke incidence and caregiver-burden scale studies were not found in a verifiable form. See `docs/RESEARCH.md`.


## V6 limitations

- **Opening letters** are blocky extruded capitals ("HABITARA") built from rectangles, not the Newsreader wordmark: real type geometry would need a font-to-mesh pipeline (not installed). The final wordmark appears in the header in Newsreader.
- More letter strokes than walls: several strokes land on the same long walls; the floor plan outline still reads correctly. Furniture drops in by registry order, not by room.
- The opening is silent (no audio assets), desktop-only with WebGL; phones, Gaan, reduced motion and no-WebGL get the still landing page.
- Once per browsing session: storage-blocked browsers play it on every visit to `/`.
- Daily Care keeps three local tabs (Today's care / Day plan / Family); the household creation still has six steps (step titles are plain questions; illustrated choices were not added).
- Rehearse and the home editor were simplified through wording and contextual controls; their layouts are otherwise as in V5.
- One desktop browser test ("camera moves are interruptible") is intermittent on this machine: it failed in one full run and in isolated re-runs against **both** the V6 build and the live V5.2 site, then passed in the final full run. It is timing-sensitive, not caused by V6, and was not weakened.
- Pre-existing bug found and fixed: the printable summary's "generated on" date was prerendered at build time and mismatched after midnight (React hydration error on `/review` and `/clinical/summary`).

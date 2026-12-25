# Running the live demonstration

## V6 demonstration (current)

1. Open http://127.0.0.1:3200/ in a new tab (or the live site once deployed). The wordmark becomes the Reyes house (about 7 s); Skip or Esc to jump in.
2. **Try a demo** → Reyes Home: "Ernesto is coming home tomorrow." → **Check the first route**.
3. Rehearse: Bedroom → Bathroom, **Start rehearsal** → *8 cm too narrow* with the 60 / 68 / 8 cm diagram → **Explore alternatives** (a hypothetical, nothing recorded changes) or **Save for review**.
4. Daily Care → *Today's care*: **Record as taken** on Medicine A (fictional); *More* for snooze or not done; *Day plan* and *Family* tabs.
5. Review: what remains for the care team; printable summary.

## V5.2 opening (superseded)

1. Fresh browser or private window → http://127.0.0.1:3200/ (or the live site). The opening plays by itself, silently, on the landing page: entrance → living room → Ernesto → the wheelchair at the bathroom door → pull-out, wordmark, then the landing text (about 12 s). **Skip** (or Esc) reveals the page at once.
2. Scroll the chapters, then **Enter HabiTara** → household selection → workspace (`/workspace`).
3. Returning visitors: no opening; **Resume: ‹household›** goes straight to their saved workspace.
4. Replay: *Watch the opening again* on the landing page, Help → *Replay the opening*, or Settings → Demo mode.

## V5.1 opening for an audience (superseded)

1. Fresh browser (or a private window) → http://127.0.0.1:3200 → lands on **/welcome**.
2. Scroll the six chapters (about 40 seconds): whole house → *Will the wheelchair fit?* (60 / 68 / 8 cm, marked fictional) → *Make room* (press *Try moving the dining table*, then *Put it back*) → *Care, one day at a time* → the three homes → *Let's prepare for home*.
3. Scroll back up → **Watch the introduction** → *Continue silently* (or with sound) → ~24 s film → household selection. Esc skips at any time.
4. Continue with the V5 path below from household selection.
Replay later: Settings → Demo mode → *Play opening film*, or Help.

## V5 final demonstration (release freeze, 2026-12-24)

**Before the audience (2 minutes):** open http://127.0.0.1:3200 → Settings → Demo mode → *Reset all demonstration households* (confirm) → *Start presentation mode*. If the 3D view misbehaves, Settings → Gaan, or the Plan button; every step below works in both.

**Live path (about 2 minutes), presentation bar stops in order:**
1. **Home** — headline and preparation steps (what is recorded, not readiness). Tap *Ernesto*'s chip in Daily Care later for the person card.
2. **Lakbay** — Bedroom → Bathroom, *Begin journey*. Stops at the door: **60 cm doorway, 68 cm modeled wheelchair, 8 cm too narrow**. Point at the clearance diagram; open *What can we change?*.
3. **Ayos** — budget ₱0 → try a furniture-only arrangement → compare original and proposed.
4. **Araw** — *Play the day*; note the green "Today's real reminders" box: the simulation can't record anything there.
5. **Alaga** — Medicine A (fictional) → *Record as taken* → set time → save; show *Correct this record* and History; *Add reminder* → Selected days.
6. **Review** — findings, then *Daily care records*; the printable summary states what it contains.
7. Bar → *Restart demo* before the next audience.

Evidence for this path: `.evidence/v5/final/walkthrough-{en,fil}-{1366,390}/` and the contact sheets beside them.

## V5 quick start (presentation)

1. `npm run build && npm start` → http://127.0.0.1:3200 (dev server: `npm run dev` → 3201).
2. Settings → Demo mode → **Reset all demonstration households** (confirm). Custom households, their reminders and preferences are untouched.
3. Settings → Demo mode → **Start presentation mode**. The bar gives Reyes / Santos / Dela Cruz, Home · Lakbay · Ayos · Araw · Alaga · Review, Restart demo, Exit (or Esc).

### Two-minute walkthrough (Reyes)

1. **Home** — "Ernesto is coming home tomorrow." Point at the preparation steps (what is recorded, not readiness). Tap *Ernesto* chip: recorded movement and today's real reminders.
2. **Lakbay** — Bedroom → bathroom, Begin. The chair stops at the bathroom door: doorway 60 cm, modeled wheelchair 68 cm, difference 8 cm. Flag for the care team or open what-if.
3. **Ayos** — Budget ₱0/₱500/…; try a furniture-only arrangement; compare original and proposed; routes re-run.
4. **Araw** — Play the simulated day; the family markers and the "Today's real reminders" box show the difference between simulation and real care.
5. **Alaga** — Medicine A (fictional) at 08:00: *Record as taken*, set the time, note. Show *Correct this record* and History. Show alerts settings: only while open, discreet, demo never notifies.
6. **Review** — Findings plus Daily care records; printable summary says what it contains.
7. Restart demo from the bar before the next audience.

### Two-minute pitch script

> Bringing someone home from hospital is rehearsed nowhere — families find the 60 cm bathroom door on the first night. HabiTara lets a Filipino family rehearse that day before it happens. The house is the interface: tap the patient, a room, a family member. Lakbay rolls the modeled wheelchair through the real measurements and stops where it would stop — 68 cm chair, 60 cm door, 8 cm short — then lets the family try a free furniture change or flag it for the care team. Araw plays the first 24 hours so gaps in who-helps-when show up early. And after homecoming, Alaga keeps the family's own reminders — copied from the label, never suggested — and records what they report, never assuming a dose was taken. Everything stays on this device, works offline, in English and Filipino, and in a light 2D mode for older phones. HabiTara doesn't say a home is safe; it shows families what to ask, and helps them ask it.



```
npm run build
npm start            # http://127.0.0.1:3200
```

**Before presenting.** Settings, Demo mode, **Restart live presentation**: restores Reyes, resets the guided story and plays the opening. Appearance, accessibility and sound settings are kept; custom households are never touched. `Esc` skips the film. If graphics fail, turn on Gaan (Settings) or use the 2D plan. Settings also has: start demonstration, switch household, restart current demonstration, restore selected household, reset all demonstration households, replay introduction.

## Three guided demonstrations

Each runs on a separate practice copy of its household.

- **A. Ernesto's first day** (Reyes): bathroom doorway, the 8 cm difference, flagging a concern.
- **B. Making room for Elena** (Santos): P0 budget, a movable table blocks the way out, Ayos finds a furniture-only arrangement, before-and-after comparison, assistance information.
- **C. Who can help Ramon?** (Dela Cruz): overlapping family responsibilities, the unconfirmed 10:30 activity, request then simulated confirmation.

Status: the V2 story (A) is the one wired into the tour; the tour's own text for B and C is separate work. The Settings and entry pages already start the practice copy for the chosen household.

## 90-second path (Reyes)

1. Overview: "Ernesto is coming home tomorrow." *Begin the rehearsal*.
2. Lakbay, bedroom to bathroom, *Begin journey*: the chair stops at the door. Recorded 60 cm, modeled 68 cm, 8 cm, computed. Flag it.
3. What-if: change the door to 75 cm and the equipment to 78 cm; the comparison updates and other obstacles still count.
4. Switch to Santos (header). Ayos, *Explore what we already have*: a furniture-only proposal, compared with the original; nothing moves until applied.
5. Switch to Dela Cruz. Araw at 10:30: requested is not confirmed; confirm it; the conflict recalculates.
6. Review: Homegoing summary. It lists what was measured and what is open; it never says a home is safe.

## Scripts

Elevator pitch, five-minute presentation and judge questions are in `docs/SUBMISSION.md`.

Do not claim: user research, clinical outcomes, accessibility certification, commercial readiness, or that any route is safe.

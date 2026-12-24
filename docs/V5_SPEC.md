# HabiTara V5 — specification record

Condensed record of the V5 brief (2026-12-23) and what was built against it. The brief's priorities as given by the owner: P0 must complete, P1 polish, P2 optional. Development port 3201, production 3200. No commits, pushes, deployments or paid services.

## Product identity (unchanged)

HabiTara — *Rehearse the day before it happens.* A local-first preparation, visualization, reminder and coordination tool for Filipino families bringing a patient home. It never diagnoses, prescribes, changes doses, generates schedules, prescribes hydration, approves discharge, certifies a home as safe, or confirms caregivers on their behalf.

## Navigation (P0)

Four destinations: **Home** (House · Profile · Edit · Arrange), **Rehearse**, **Daily Care** (Reminders · Simulation · Family), **Review**. Settings, Help, the tour, presentation mode and household switching live in the header, the rail utilities and the phone "More" menu. The Filipino feature names (Kalagayan, Tahanan, Lakbay, Ayos, Araw, Katuwang, Alaga, Alalay, Gaan) remain as page titles; navigation uses plain words. See `NAVIGATION.md`.

## Alaga — daily care reminders (P0)

- Data: `Household.alaga = { reminders, records }` (`src/domain/alaga.ts`). Every reminder is typed by a person or copied from a recorded schedule. Medication fields (name, prescribed dose, how to take it, prescriber/reference) are copied from the label; nothing is suggested.
- Categories: prescribed medication, drinks (recorded plan; restriction / unknown supported, no amounts ever calculated), meal, rehabilitation, follow-up appointment, caregiver assistance, rest/routine, other.
- Recurrence: once, every day, selected weekdays; start and optional end date; pause/resume; delete (stops it; history stays). Editing a reminder that started before today ends the old version yesterday and starts a new one today, so earlier days keep what was scheduled then.
- Occurrence identity `reminderId@YYYY-MM-DD` (local date): one occurrence per reminder per day, which also deduplicates alerts.
- States: Upcoming, Due (for 60 minutes after its time), Completion recorded, Not completed (as reported), Snoozed, Unconfirmed. Dismissing or snoozing never records completion. Medication uses "Record as taken" and stores the reported time; a correction appends to the record's history. Missed or unconfirmed medication shows: do not take an extra dose; follow the label or ask the care team.
- History: last 7 days, as reported, including unconfirmed entries; also in Review and in the printed summary (with a disclosure of what the printout contains).
- Alerts: in-app banner while HabiTara is open (`AlagaWatcher`), optional soft sound, optional browser notification only when the tab is hidden, only after the person turns it on (permission asked at that moment), discreet text ("A care reminder is due", no medicine names), never for demonstration households. Nothing can alert while the app is closed; the UI says so.
- House integration: "Show in house" highlights the reminder's recorded room and frames it (3D) or selects it on the plan (Gaan). No storage location is implied unless one was recorded.

### Real care versus simulation (mandatory)

Alaga uses the device clock (`src/ui/alaga/clock.ts`). Araw's simulated `minute` is a different field and Araw code has no path to `alagaDo`. Inside Araw, today's real reminders are shown read-only and labelled as not part of the simulation. Verified by `e2e/v5.spec.ts` ("the simulated day never changes real care records").

## Demo mode and resets (P0)

Settings → Demo mode: start/switch demonstration, presentation mode, restart presentation, restore one demo, reset all demos, play opening film, **restart guided experience** (film + preparation steps, keeps changes), per-part resets (layout, journeys, caregivers, review, timeline, reminders), **reset app preferences** (separate scope). The header household selector has "Reset this demonstration…" for demo households. All destructive actions ask first. Demo resets only touch `reyes`, `santos`, `delacruz`; custom households and their reminders/history are never touched; preferences are kept. The older "Remove HabiTara data" action (which does remove everything, custom households included) now says so explicitly.

## P1 delivered

- Guided preparation steps: Profile · Home · Routes · Family · Reminders · Review, derived from recorded state; "Hide steps" / "Show preparation steps"; wording states that steps show what is recorded, not readiness or safety.
- Presentation mode: hides header and rail, one bar with Reyes/Santos/Dela Cruz, Home · Lakbay · Ayos · Araw · Alaga · Review, Restart demo (confirmed), Exit; Esc leaves.
- People in the house: chips (patient + up to four family members) and the 3D wheelchair / family markers open a card: patient = recorded movement, restrictions, today's real reminders; family member = recorded availability, confirmed and requested responsibilities, and "availability is not agreement".
- Reminder sound; navigation and interaction sounds from V4.1 retained.

## Not done / deferred

See `TECHNICAL_LIMITATIONS.md` (V5 section). P2 items were not attempted.

# Navigation (V6)

![User flow](images/userflow-v6.svg)

| Destination | URL | What you do there |
|---|---|---|
| Landing | `/` (alias `/welcome`) | opening (once per session), *Get started*, *Try a demo*, *Continue my home* |
| Home | `/workspace`; sub-pages `/profile`, `/home` (editor), `/plan` (rearrange) | see who is coming home, what needs attention, and the one next step; sub-pages show "← Home" |
| Rehearse | `/rehearse` | pick a route, *Start rehearsal*, read the result, explore alternatives |
| Daily Care | `/alaga` (Today's care), `/day` (Day plan), `/care` (Family) | today's agenda; the simulated day; who can help |
| Review | `/review` | concerns, care records, printable summary |

Settings and Help stay in the rail utilities and the phone "More" menu. Editing tools appear only in the editor (`/home`); leaving it clears selections.

## Previous: V5 navigation

Four primary destinations (rail on desktop, four-item bottom bar on phones). Tabs use plain words; the Filipino feature names stay as page titles.

| Destination | Tabs (URL) | Notes |
|---|---|---|
| Home | House (`/`), Profile (`/profile`), Edit (`/home`), Arrange (`/plan`, `/plan/assistance`) | Narrative, preparation steps, people in the house; Kalagayan; Tahanan editor; Ayos |
| Rehearse | (`/rehearse`) | Lakbay |
| Daily Care | Reminders (`/alaga`), Simulation (`/day`), Family (`/care`) | Alaga (real clock); Araw (simulated day); Katuwang |
| Review | (`/review`, `/instructions`) | Findings, daily care records, printable summary |
| Utilities | Settings, Help | Rail bottom; phone "More" menu (also tour and presentation mode) |

Header household selector: households, "+ New household", "All households", and for a demonstration household "↺ Reset this demonstration…" (confirmed). Presentation mode replaces the header and rail with one bar; Esc exits.

## Previous: V4 navigation

Five primary destinations in a compact rail (desktop) or a five-item bottom bar (phones). Pages keep their URLs, so deep links, browser back/forward and the guided tour keep working. The Filipino feature names are the section tabs and page identities; the rail uses plain English labels without subtitles.

| Destination | Tabs (URL) | Notes |
|---|---|---|
| Home | Overview (`/`), Kalagayan (`/profile`) | Cinematic hand-off, narrative, preparation roadmap; guided profile |
| My Space | Tahanan (`/home`), Ayos (`/plan`, `/plan/assistance`) | 3D/2D home editor; plan changes and comparison |
| Rehearse | Lakbay (`/rehearse`) | Route rehearsal, clearance diagrams, what-if |
| My Day | Araw (`/day`), Katuwang (`/care`) | 24-hour timeline; family availability matrix |
| Review | (`/review`, `/instructions`) | Findings in three groups, floor plan with markers, printable summary |
| Utilities | Settings (`/settings`), Help (`/help`) | Bottom of the rail; in the header "More" menu on phones (with the guided tour) |
| Entry | `/start`, `/start/new` | Chooser with household gallery; six-step setup |

Care team workspace (`/clinical/*`) keeps its own five-item rail (Cases, Assessment, Care plan, Questions, Summary).

Header: wordmark, section tabs (when the destination has more than one page), household selector, offline badge, Family / Care team switch (short "Team" label on phones, full accessible name kept), guided tour. The old breadcrumb was removed; the current page title is announced to screen readers.

Gaan (lightweight 2D) is a setting. Sound cues, camera transitions and keyboard shortcuts are unchanged (arrows move the camera or selected object; R rotates; Ctrl+Z / Ctrl+Y undo and redo; V switches 3D and plan; Esc skips the film).

Permissions (`domain/permissions.ts`) remain a simulation: family edits the home and plan and manages concerns; the care team inspects, notes and responds.

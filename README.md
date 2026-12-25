<p align="center"><img src="public/brand/habitara-logo-primary.png" alt="HabiTara" width="220"></p>

<p align="center"><strong>Rehearse the day before it happens.</strong><br>
A research-informed prototype that helps Filipino families prepare their home and plan everyday care for a loved one coming home from the hospital.</p>

<p align="center"><a href="https://habitara-ecru.vercel.app/">Live demonstration</a> · <a href="docs/RESEARCH.md">Research</a> · <a href="docs/DEMO.md">Demo script</a> · <a href="docs/TECHNICAL_LIMITATIONS.md">Limitations</a></p>

> **Prototype, not a medical device.** HabiTara has had no clinical validation and no usability testing with real families. It does not diagnose, prescribe, change doses, approve discharge, or certify that a home is safe. All demonstration households, people, measurements and medicines are fictional.

<p align="center"><img src="docs/images/landing.png" alt="HabiTara landing page: an architectural miniature of the fictional Reyes family home" width="900"></p>

## Overview

When someone leaves the hospital with new mobility limits, the house becomes the care setting overnight. Families find out on the first evening that the wheelchair does not fit through the bathroom door, that nobody is free at ten in the morning, or that the discharge instructions were never written down where everyone can see them.

HabiTara lets a family rehearse that first day before it happens. They describe their home and the patient's recorded needs, roll a modeled wheelchair through the real measurements, try free furniture changes, plan who helps when, keep the reminders their care team gave them, and bring a clear list of questions back to the professionals. It is built for family caregivers and patients in Philippine households, including compact rentals, shared rooms and multigenerational homes, and it works in English and Filipino.

## Why HabiTara exists

- In a 2017 survey of 142 patients and caregivers on the Internal Medicine wards of UP–Philippine General Hospital, preparedness was lowest for information on community services, arranging equipment, and seeking additional information; only 48% reported enough information on medication side effects (Leones et al., 2021).
- Filipino stroke survivors and household carers describe catastrophic out-of-pocket costs, little access to mobility aids, rehabilitation concentrated in cities, and exhausting care that falls mainly on women (Buckingham et al., 2025).
- Globally, only 5–35% of the estimated 80 million people who need a wheelchair have one, depending on the country (World Health Organization, 2024). This is a global figure, not a Philippine prevalence.
- For older people at higher risk of falls, including those recently in hospital, reducing home hazards lowered the rate of falls by about 38% (high-certainty evidence) (Clemson et al., 2023).
- Individualised discharge planning probably reduces readmission slightly (Gonçalves-Bradley et al., 2022). Medication-reminder apps show promising but low-quality evidence (Armitage et al., 2020).

This research describes the problem. It does not validate HabiTara; see [docs/RESEARCH.md](docs/RESEARCH.md).

## The experience

Opening the site plays a short, silent opening in which the HabiTara wordmark becomes the fictional Reyes house: the letters tip over, slide onto the wall lines of the floor plan, the walls rise and the furniture settles. Then one headline and two actions: **Get started** or **Try a demo**.

<p align="center"><img src="docs/images/userflow-v6.svg" alt="User flow: opening, landing, Home with one next step, then Rehearse, Daily Care and Review" width="900"></p>

<p align="center"><img src="docs/images/workflow.svg" alt="Workflow: Prepare, Rehearse, Adapt, Daily Care, Review" width="900"></p>

| Rehearse: will the wheelchair fit? | Daily Care: recorded reminders |
|---|---|
| <img src="docs/images/lakbay.png" alt="Lakbay stops the modeled 68 cm wheelchair at the 60 cm bathroom doorway: 8 cm too narrow" width="440"> | <img src="docs/images/alaga.png" alt="Alaga daily care reminders on the real clock" width="440"> |
| **Home** | **Review** |
| <img src="docs/images/home.png" alt="Workspace Home with preparation steps" width="440"> | <img src="docs/images/review.png" alt="Review with findings and the floor plan" width="440"> |

## Core features

| Feature | What it does |
|---|---|
| **Kalagayan** | Recovery profile: recorded mobility, equipment sizes (recorded, estimated or unknown) and instructions. The diagnosis is context only; nothing is inferred from it. |
| **Tahanan** | The interactive home: rooms, doors, furniture and people in 3D or as a 2D plan, built from one model. |
| **Lakbay** | Rolls a modeled wheelchair along a route and stops where the recorded geometry stops it, with a proportional clearance diagram. |
| **Ayos** | Furniture-only arrangements from ₱0 upward, with undo, restore and an original-vs-proposed comparison. Walls stay unresolved unless the geometry changes. |
| **Araw** | A simulated first 24 hours: activities, light and who is present. It never records real care. |
| **Katuwang** | Family availability, requested versus confirmed help, and scheduling conflicts. Availability is never taken as agreement. |
| **Alaga** | Reminders the family records (medication copied from the label, recorded hydration plans, meals, rehabilitation, appointments) with recurrence, explicit completion recording, corrections and history. |
| **Alalay** | Helps prepare questions to outside services; nothing is sent anywhere. |
| **Gaan** | A lightweight 2D mode for older phones and browsers without WebGL. |

## Demonstration scenarios

All three households are **fictional**.

- **Reyes:** a family bungalow. Ernesto comes home in a wheelchair; the bathroom doorway is 60 cm, the modeled chair 68 cm.
- **Santos:** a compact rental with ₱0 to spend; a movable table blocks the way out.
- **Dela Cruz:** three generations under one roof, with overlapping caregiving responsibilities.

You can also describe your own household.

## Research and evidence

| Feature | Problem | Evidence | Strength |
|---|---|---|---|
| Kalagayan | Gaps in discharge information | Leones et al. (2021); Gonçalves-Bradley et al. (2022) | Indirect |
| Tahanan, Lakbay | Home barriers after discharge | Clemson et al. (2023); WHO (2024) | Indirect |
| Ayos | Cost of aids and modifications | Buckingham et al. (2025); WHO (2024) | Indirect |
| Araw, Katuwang | Caregiver load and coordination | Buckingham et al. (2025) | Indirect |
| Alaga | Following recorded instructions at home | Armitage et al. (2020); Leones et al. (2021) | Indirect, low quality |
| Gaan | Device and connectivity limits | PSA (2025) | Indirect |
| Alalay | Missing community-service information | Leones et al. (2021) | Product hypothesis |

The complete matrix, with populations, dates, limitations and the validation still needed, is in [docs/RESEARCH.md](docs/RESEARCH.md).

## Technical architecture

<p align="center"><img src="docs/images/architecture.svg" alt="Architecture: Next.js and React UI, three.js scene and SVG plan, zustand state with Web Workers, a pure TypeScript domain engine, local storage and a service worker" width="900"></p>

- **Next.js 16** (App Router), **React 19**, **TypeScript**
- **three**, **@react-three/fiber**, **@react-three/drei** for the 3D house; an SVG floor plan for 2D and Gaan
- **zustand** for state; route and arrangement searches run in Web Workers
- A pure TypeScript **geometric engine** (`src/domain`): plan compiler, swept-wheelchair clearance and routing, arrangement search, schedule conflicts, Alaga recurrence
- **Local-first persistence** in versioned `localStorage` keys; no backend
- **Offline** service worker, cache versioned per build, never active in development
- **Vitest** unit tests and **Playwright** browser tests

## Getting started

Requires Node.js 20 or later.

```bash
npm install
npm run dev          # development: http://127.0.0.1:3201
npm run build
npm start            # production:  http://127.0.0.1:3200
npm test             # unit tests (Vitest)
npm run e2e          # browser tests (Playwright, installed Microsoft Edge, one worker, against npm start)
```

## Technical validation

All checks are automated; none involve human participants.

| Check | V5.1 (24 Dec 2026) | V6 (this release) |
|---|---|---|
| Unit tests | 211 / 211 | 211 / 211 |
| Browser tests, desktop / mobile emulation | 135 passed, 2 skipped / 136 passed, 1 skipped | 135 passed, 2 skipped / 130 passed, 7 skipped; 0 failed |
| Accessibility (axe, WCAG 2 A/AA) | 0 violations on the scanned screens | landing page: 8 scans, 0 violations |
| Rendering (Edge, integrated Intel GPU) | film median ~21 ms per frame | opening ~7 s, one canvas (see VALIDATION) |

Not yet verified: real phones, screen readers, older-adult usability, clinical review, and reminder delivery while the app is closed.

## Clinical and privacy limitations

- HabiTara does not diagnose illnesses or recommend treatment.
- Geometric route results are models. They do not establish that a home is clinically safe.
- Reminders follow what the family records; HabiTara never generates medication or hydration schedules.
- Reminders alert only while the app is open in a tab; delivery while it is closed is not verified.
- Data stays in the browser's local storage and is **not encrypted**.
- Usability testing with families and review by clinicians and rehabilitation professionals are still pending.

See [docs/TECHNICAL_LIMITATIONS.md](docs/TECHNICAL_LIMITATIONS.md) for the full list, classified by what each item blocks.

## Roadmap

1. Interviews with family caregivers in Philippine households
2. Review by rehabilitation professionals and discharge nurses
3. Testing on real, affordable phones
4. Screen-reader and accessible-interaction testing
5. Encrypted storage and export controls
6. A supervised pilot with an ethics-reviewed protocol

## References

Armitage, L. C., Kassavou, A., & Sutton, S. (2020). Do mobile device apps designed to support medication adherence demonstrate efficacy? A systematic review of randomised controlled trials, with meta-analysis. *BMJ Open, 10*(1), e032045. https://doi.org/10.1136/bmjopen-2019-032045

Buckingham, S. A., Anota, E., Barba, M. M., Boac, V., Estrada, M., Faeldon, L., Kent, B., Leggat, F., Navea, R. F., Ong, A. P. R., Santos, N. M., Teves, A., Valera, P. M., Jones, F., & the TULAY project team. (2025). 'Pagbangon at Pag-Asa' (Resurgence and hope): A qualitative study of the lived experiences of people with stroke and household carers in the Philippines. *Health Expectations, 29*(1), e70537. https://doi.org/10.1111/hex.70537

Clemson, L., Stark, S., Pighills, A. C., Fairhall, N. J., Lamb, S. E., Ali, J., & Sherrington, C. (2023). Environmental interventions for preventing falls in older people living in the community. *Cochrane Database of Systematic Reviews*, 2023(3), CD013258. https://doi.org/10.1002/14651858.CD013258.pub2

Gonçalves-Bradley, D. C., Lannin, N. A., Clemson, L., Cameron, I. D., & Shepperd, S. (2022). Discharge planning from hospital. *Cochrane Database of Systematic Reviews*, 2022(2), CD000313. https://doi.org/10.1002/14651858.CD000313.pub6

Leones, L. M. B., Catedral, L. I. G., Velasquez, J. R. H., & Palileo-Villanueva, L. A. (2021). Patient and caregiver preparedness for discharge from the Internal Medicine wards of the University of the Philippines – Philippine General Hospital. *Acta Medica Philippina, 55*(4). https://doi.org/10.47895/amp.vi0.2647

Philippine Statistics Authority. (2025). *Percentage of households with internet connection increased to 48.8 percent in 2024* [Press release]. https://psa.gov.ph/content/percentage-households-internet-connection-increased-488-percent-2024-two-every-three

World Health Organization. (2024, January 2). *Assistive technology* [Fact sheet]. https://www.who.int/news-room/fact-sheets/detail/assistive-technology

## License and credits

[MIT](LICENSE) © 2026 John Ray P. Cacananta. Bundled fonts (Newsreader, Manrope, Instrument Serif) are under the SIL Open Font License; see `public/licenses/` and [docs/ASSET_CREDITS.md](docs/ASSET_CREDITS.md). The HabiTara logo is original to this project (`public/brand/`, design notes in [docs/BRAND.md](docs/BRAND.md)).

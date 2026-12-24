# Hackathon submission summary

**HabiTara. Rehearse the day before it happens.**

A fictional, local prototype that helps families prepare a home, and coordinate help, for a loved one coming back from hospital with mobility limitations. It is not commercially ready and not clinically validated.

## Judging criteria

**Impact (40%).** Targets the gap between a discharge paper and the first day home, for Filipino families with small homes, tight budgets and shared caregiving. Answers three questions: can they move through our home in this model, what can we change with what we already have (a P0 plan is a normal case), and who will be there. Status: a hypothesis, no user testing yet (a protocol is in `docs/VALIDATION.md`).

**Creativity and innovation (30%).** The interface is a living architectural model of each family's own home; the planner explains where and why a route stops; furniture alternatives are found by the same geometry engine, not generated text; sound and light follow real state; unknown measurements are never guessed.

**Feasibility (30%).** Local-first, no backend, no keys, no paid services; one authoritative plan per household drives 2D, 3D and collision; deterministic, unit-tested engine; offline and a 2D lightweight mode (implemented, browser verification pending); honest limits in `docs/TECHNICAL_LIMITATIONS.md`.

## 30-second elevator pitch

"Tomorrow someone comes home from hospital in a wheelchair, and nobody has walked through their first day. HabiTara lets a family build a model of their own home, with their own measurements, and rehearse it. They see where the chair stops, try moving furniture they already own, and find out who is actually free to help. They bring those questions to the care team before the day, not after. Everything runs on an ordinary device, and it never says a home is safe."

## 90-second live demonstration

1. Reyes: bedroom to bathroom, the chair stops, 60 cm vs 68 cm, 8 cm. (15 s)
2. What-if: door to 75 cm, then chair to 78 cm; the comparison changes. (15 s)
3. Switch to Santos: P0 budget, rented. Ayos, *Explore what we already have*: a furniture-only proposal, compared with the original; "No additional purchases recorded." (25 s)
4. Switch to Dela Cruz: 10:30 activity requested but not confirmed; confirm it; conflicts recalculate. (20 s)
5. Review: the printable Homegoing summary with the limits stated. (15 s)

## Five-minute presentation (3 min talk, 2 min questions)

| Time | Content |
|---|---|
| 0:00 to 0:30 | The opening film; the problem as a hypothesis |
| 0:30 to 1:15 | Kalagayan and Tahanan: a household of your own, unknown stays unknown |
| 1:15 to 2:00 | Lakbay: results, the six honest states, what-if |
| 2:00 to 2:40 | Ayos and Alalay: resources first, comparison, nothing hidden |
| 2:40 to 3:00 | Araw and Katuwang: request versus confirmed; limits and next steps |
| 3:00 to 5:00 | Questions |

## Likely questions, honest answers

- **Different household layouts?** Every household has its own plan (rooms, doors, furniture). Three templates, a one-journey partial model and an editor exist. The editor is rectilinear only: no new rooms, doors or curved walls.
- **Lower-income families?** Ayos starts from what the family has. The search proposes furniture moves only, never purchases, and costs are the family's own estimates; unknown costs stay unknown. It does not claim moving heavy furniture is free or safe, and structural changes are shown as needing permission. We have not tested with such families.
- **Ordinary smartphones?** Layouts target 360 px and Gaan gives a 2D mode without WebGL. Real-device behaviour, including touch, has not been tested; this is stated, not assumed.
- **Measurement accuracy?** Results are only as good as the measurements. Each dimension carries a status (recorded, estimated, template, unknown); missing values block a check instead of defaulting. The planner is conservative within a few centimetres. A measuring guide helps non-experts.
- **Financial constraints?** See above; no prices are invented, no quotations, no equipment advice based on price. Alalay lists generic categories of help; contacts, programmes and eligibility are not invented and no request is sent.
- **Clinical limits?** No diagnosis, treatment, readiness score or approval. Condition is context only. Professional review is a conversation, not clearance.
- **Technical feasibility?** Next.js, React, three.js, local storage, a Web Worker planner. It runs offline after first load in design; that is to be verified. Search takes seconds to tens of seconds.
- **Scalability?** Today: browser-local, no sync, fictional data. Future would need real accounts, privacy review, clinician co-design, usability testing, and richer geometry. None is claimed.

## Tested versus untested

See `docs/VALIDATION.md`. Untested: benefit to real families, clinical use, real-device touch, screen readers, listening tests, the RTX GPU path.

## Safety statement

Fictional data only. No medical advice. Structural changes are hypotheticals needing professional review. Nothing was committed, staged, pushed or deployed.

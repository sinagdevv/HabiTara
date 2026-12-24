# Simulation

A geometric model of a rectangle (the recorded wheelchair footprint) moving on the household's floor plan. It says nothing about a person's ability or safety.

## Planner (`src/domain/route.ts`, `obstacles.ts`)

- Obstacles: wall pieces (a door is a real gap of the recorded width), colliding furniture, and the entrance step when it is higher than the recorded maximum threshold.
- Deterministic heading-aware A*: 5 cm cells x 8 headings (45 degrees); forward, reverse and turn-in-place; sub-cell pose refinement of up to 1.25 cm steps.
- A turn in place is checked about every 4 degrees (11 samples per 45 degree step).
- **Swept re-check.** After a path is found it is swept in small steps: rotations in place, then straight runs at 2 cm steps, with the footprint shrunk by a 2.6 cm lateral tolerance (the planner's pose resolution). Contact beyond that gives *Calculation requires review*. Path simplification only merges keys within 0.8 cm of a straight line, so the swept path stays close to validated poses.
- When no route exists, a narrow "ghost" footprint finds the intended path, pinches are measured exactly, and the chair stops at the furthest state it truly reaches.
- Planning runs in a Web Worker (`store/route.worker.ts`) with a main-thread fallback. Results are cached by a signature of the plan, layout, structural overlay, equipment and the two scenario flags.

## The six result states

| Label | When |
|---|---|
| No obstruction found in this model | A swept-valid path exists and the destination turn fits (or the model is partial). |
| Modeled obstruction | No route; a measured pinch (door, furniture gap, step), a blocked start or destination, or a turning limit. |
| Missing measurements | The wheelchair width or length is unknown (never treated as zero), or a route exists but a full turn at the destination does not fit. |
| Unsupported movement | The recorded equipment is not a wheelchair. Nothing is planned and no wheelchair geometry is substituted. |
| No modeled route found | No opening between start and destination is wide enough for any path. |
| Calculation requires review | A path was found but the swept check found contact; or a partial model failed for a reason that is not a recorded measurement. |

"Professional review needed" is a flag on an architectural (permanent) obstruction, not a result state.

## Equipment

Only wheelchair footprints have a movement model (`domain/equipment.ts`). A what-if width overrides the recorded width for the calculation without changing it. A nominal template chair is used only to draw a ghost glyph, never to plan.

## What-ifs

Door widths are overlays in `structural.openingWidth`; the wheelchair width/length overlay is `assumptions`. They recalculate immediately and are discarded or applied explicitly. The Reyes check: recorded door 60 cm vs chair 68 cm is an 8 cm shortfall; a 75 cm hypothetical door or a 78 cm hypothetical chair changes the comparison, and other obstacles still count.

## Partial models

A quick-route household has two end rooms of illustrative size (marked `illustrative`). Turning space at the destination is not evaluated and the result says so.

## Ayos search (`domain/proposals.ts`)

Deterministic, no randomness, no language model. For journeys obstructed by movable furniture it tries single-item moves on a fixed grid (within 140 cm for the same rotation, 80 cm for 90/180/270 degree rotations), smallest change first, validated by `checkPlacement`. Candidates are screened with a coarse planner (10 cm grid, `quick`) and confirmed at full resolution; a candidate that makes any other journey worse is discarded. It stops after 3 candidates or 220 positions.

Limits: single-item moves only (no combinations, so a second item blocking the spot, such as the Santos plant, is not moved); results are "the smallest changes found", never "all arrangements". Proposals are previews; the real layout changes only when the user applies one.

## Known limits

- 45 degree heading granularity can report a "turning" obstruction without a measured pinch in tight spaces, even where a real chair might manage a different manoeuvre. In the Santos home the entrance-to-bed journey showed this, so it is not included in that scenario.
- The swept tolerance (2.6 cm) and 5 cm grid mean gaps within a few centimetres of the chair width are reported conservatively.
- No door swings in use, slopes, ramps, soft floors, people or caregiver help.

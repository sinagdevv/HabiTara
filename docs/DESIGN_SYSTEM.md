# Design system

An interactive architectural publication with a living miniature home. Warm, quiet, human, trustworthy. V3 keeps the V2 identity; new screens follow it.

## Tokens (`src/app/globals.css`)

Paper `#F7F5EF`, ink `#182729`, forest/sage (`--euc-ink` `#29483E`, `--euc` `#819884`) for neutral positive, terracotta (`--terra`, `--terra-ink`) for modeled obstruction only, muted gold (`--honey`) for selection and attention, oak and walnut for wood. Evening theme and High contrast exist.

## Type

Newsreader (variable, optical size) for statements and titles; Manrope for controls, measurements and instructions. Both bundled locally (SIL OFL).

## Rules

- Hairline dividers instead of cards; 3 px radius; low natural shadows. No gradients, glass, pills, KPI tiles, stock imagery, decorative side borders, fake charts or generic healthcare illustration.
- One primary action per view; editorial composition and intentional whitespace; different tasks get different layouts.
- Icons: one hand-drawn line set.
- Terracotta only for modeled obstruction.

## V3 patterns

- **Entry**: one large architectural plan (`PlanMini`, drawn from the compiled house) beside a quiet list, not three cards.
- **Setup wizard**: one question per step, progress bar, always Back, Continue, Save and finish later; unknown options everywhere.
- **Panels**: Kalagayan, Tahanan, Ayos, Araw and Katuwang use sections, fieldsets and hairlines; each feature owns a small CSS file next to its components.
- **Rail**: feature name with a short subtitle (hidden on phones); bottom bar on phones.
- **Printing**: A4, strokes and text only so it reads in grayscale; navigation and controls hidden (`review.css`, `alalay.css`).
- **Layout resilience**: Filipino labels are longer; text wraps (`overflow-wrap`), grids collapse below about 640 to 880 px; 360 px is the minimum target.

## The scene

3D, the 2D plan and the comparison views share one compiled model. Labels are DOM on leader lines. Contact shadows belong to furniture groups. Motion: button feedback 80 to 150 ms, panels 250 to 400 ms, camera 650 to 1200 ms, always interruptible; reduced motion removes movement.


## V4: diagram and illustration system

`src/ui/diagrams/` is the shared visual language: drafting-style SVG, one 1.6 px line weight, soft natural fills from the app tokens, halo-stroked labels, hatch plus words for anything that goes wrong.

| Piece | Use |
|---|---|
| `ClearanceDiagram` | Top view of a chair meeting a doorway or a furniture gap; real widths in, real labels out; `clearance()` holds the geometry and is unit tested |
| `TurningSpaceDiagram` | Available turning area versus the engine's modeled turn footprint |
| `StepDiagram` | Side view of a threshold against the chair's modeled maximum |
| `WheelchairTop/Side/Front`, `WheelchairDimensions` | Footprint is exactly the recorded size; side/front height is conceptual |
| `HDim`, `VDim`, `Label`, `Figure` | Dimension arrows, haloed labels, accessible figure frame |
| `MobilityIllustration`, `ActivityIllustration`, `PeriodIcon`, `StepIllustration`, `Avatar` | Selectors, timeline periods, roadmap steps, initials avatars (no faces, no photographs) |

Navigation tokens: rail 92 px, section tabs in Newsreader, body 16 px. Feature copy for V4 lives in `src/i18n/v4-*.ts` and overrides older keys.

# Household model

Every household is independent: nothing is shared between households and switching never leaks geometry or state.

## One authoritative geometry: `PlanSpec`

`src/domain/plan.ts`. A household's home is a `PlanSpec`:

- `rooms`: rectangles measured over wall centre-lines (`x0,y0,x1,y1`, floor type, optional `illustrative`).
- `open`: pairs of rooms that share an open edge (no wall, e.g. living and dining).
- `openings`: doors, arches, windows. Each names its two sides (a room id or `outside`), an absolute position along the shared edge, width, height, sill, swing.
- `furniture`: footprint (w x d), height, `movable`, `collide`, room, home placement.
- `entrance` (optional step), `anchors`, `routes`, `scenarioOnly`, `partial`.

`compile(plan)` derives everything else: walls, wall pieces with door gaps, interior room rectangles, walkable floor plates, the entrance step and the bounds. The 3D scene, the 2D plan, collision geometry, route planning and the comparison views all read the compiled `House` (cached by plan identity in `domain/house.ts`), so they cannot disagree. The engine reads the active household through a live `HOUSE` projection (`setActiveHouse`); pure functions and the route worker also accept an explicit `house`.

**Walls are derived.** An edge shared by two rooms is an interior wall (10 cm) unless the pair is in `open`; an edge no room covers is an exterior wall (15 cm). Collinear segments merge.

## Units

Centimetres, with a 0.5 cm resolution (edits round to 0.5). The brief prefers integer millimetres "where practical". It was not practical: the V2 geometry, planner and tests are all in centimetres with fractional values (e.g. 7.5 cm half-walls), so converting would have rewritten every consumer for no change in behaviour. Displayed values use cm or m (and inches as a display option).

## Validation (`validate`)

Rooms at least 80 cm a side; no overlapping rooms; every opening sits on a shared edge, at least 20 cm wide, keeps a 5 cm wall margin and does not overlap another opening; every room is reachable through a door, arch or open edge; every anchor resolves; every piece of furniture stays inside a floor plate.

## Edit operations

All return a new plan or a plain-language reason; the caller keeps the previous valid plan on failure.

`renameRoom`, `setRoomSize` (the east or south edge moves; rooms and furniture beyond it slide), `setOpening` (width, position, swing), `openingRange`, `addFurniture`, `removeFurniture` (refused while a journey ends there), `setFurnitureSize`, `renameFurniture`, `addRoute`, `removeRoute`. `domain/furnitureCatalog.ts` adds the catalogue and a checked add. The store's `editPlan` applies an edit, re-validates furniture placement, pushes an undo snapshot (plan + layout + structural) and updates the live house.

Recorded geometry (the plan) and hypothetical overlays (`structural.openingWidth`, `assumptions`) are separate: a what-if never changes a recorded value.

## Anchors and routes

An anchor is a parking pose that follows the plan: `room` (fraction of the room interior), `furniture` (offset in the item's own frame, optional alternative for the Reyes "bedroom relocated" what-if) or `opening` (distance along the door's outward normal). Routes are pairs of anchors per household. Editing the plan therefore cannot orphan a route endpoint; removing something an anchor depends on is refused.

## Households and persistence

`Household` (`src/store/model.ts`, schema `v: 2`) holds meta, profile (Kalagayan), planning (Ayos), the plan, current layout, structural/assumption overlays, undo history, caregivers, tasks, assignments, requests, concerns, proposals and review data.

Kinds: `demo` (reyes, santos, delacruz: reset, never deleted), `custom`, `quick` (partial). The guided-tour practice copy has the id `tutorial` and is never persisted.

Storage is `localStorage` under the prefix `habitara:v1:`:

| Key | Content |
|---|---|
| `index` | `{ ids, active, entered }` |
| `hh:<id>` | one household, written debounced (200 ms) and flushed on page hide |
| `prefs`, `role` | preferences (language, Gaan, sound, accessibility) and workspace role |
| `migrated:v2` | marker |
| `corrupt:<id>` | raw copy of a household that failed validation |

**V2 migration** (`store/migrate.ts`): the old `ds:demo` becomes the Reyes household and `ds:sandbox` becomes a custom household "Reyes house: sandbox (from an earlier version)". The old keys are left in place; migration never deletes anything.

**Recovery**: on load each stored household is sanitised (current schema, valid geometry, missing fields filled from defaults). One that fails is set aside under `corrupt:<id>` (not deleted), listed in `recovered`, and the rest load normally.

**Resets**: `resetDemo`, `resetAllDemos` and `resetPart` only touch demonstration households; custom households and preferences are never reset by them.

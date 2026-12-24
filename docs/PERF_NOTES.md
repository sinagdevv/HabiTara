# Performance notes (Lakbay / spatial layer)

Not measured by this pass (no browser available to the agent). Findings below come from reading code; re-measure before claiming anything.

## Timeline hitch (V2: one 1.1 s hitch while playing at 4x)
Most likely cause, now fixed: `Lights` mounted six night point lights only when `L.night > 0.02`. Crossing dusk changed the light count, which makes three.js recompile every lit material's shader program in one frame. The lights are now always mounted with intensity 0 by day (`HouseScene.tsx`, `Lights`). Re-measure: play the day at 4x across ~18:00 and compare the p99 frame time.

Contributing, not fixed here (outside the spatial files):
- `store/app.ts` persistence debounce restarts on every `setMinute`, so during playback nothing is written, then one `JSON.stringify` of the whole household (including up to 60 undo snapshots that each carry a plan) runs when playback stops or the tab hides. Suggest: do not persist `minute` (or persist it outside the household record), and strip `past`/`future` from the stored copy.
- `useModel()` subscribes to the whole household, so every playback frame re-renders every consumer. Suggest selecting `minute` separately in Dock and keeping `useModel` off `minute`.

## Done in this pass
- Scene meshes are rebuilt inside the existing canvas when the plan changes (memo keys include the compiled house); the canvas is not remounted on household switch.
- Walls, decor, lights and camera framing derive from the active house, so no Reyes constants remain in the render path.
- Route planning screens candidates with a 10 cm grid (`planRoute(..., {quick:true})`) before full-resolution confirmation (Ayos).

## To measure
Median, p95, p99 frame time and long-frame count for: opening film, timeline at 4x across dusk, route playback, switching Reyes -> Santos -> Dela Cruz (GPU memory and geometry/texture counts via `renderer.info`, should not grow on repeated switches).

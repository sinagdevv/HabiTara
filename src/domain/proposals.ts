import type { Assumptions, FurnitureDef, House, Layout, Placement, RouteId, RouteResult, Structural, Wheelchair } from './types';
import { planRoute } from './route';
import { checkPlacement, type Scenario } from './obstacles';
import { setActiveHouse } from './house';

// Deterministic furniture-rearrangement search. No language model, no randomness: candidate positions are generated on a fixed
// pattern, validated with the same collision geometry as the editor, and evaluated with the same route planner as Lakbay.
// It explores single-item moves only, and says so. It never changes the real layout: it returns proposals to preview.

export interface SearchInput { house: House; layout: Layout; structural: Structural; assumptions: Assumptions; chair: Wheelchair }
export interface Move { id: string; label: string; from: Placement; to: Placement }
export interface Candidate {
  id: string; moves: Move[]; layout: Layout;
  fixed: RouteId[];          // journeys that were obstructed by furniture and are not any more
  introduced: RouteId[];     // journeys that were fine and now are not (candidates with these are never proposed by the search)
  remaining: RouteId[];      // journeys still obstructed
  displacement: number;      // cm, smallest-change-first ordering
}
export interface SearchResult { candidates: Candidate[]; explored: number; targets: RouteId[]; limit: 'budget' | 'complete' | 'nothing-to-fix'; note: string }

const scn = (i: SearchInput, layout: Layout): Scenario => ({ layout, structural: i.structural, assumptions: i.assumptions, chair: i.chair });
/** A journey counts as obstructed when the model says so. A missing measurement is not an obstruction, but a calculation needing review is never counted as a success. */
const blocked = (r: RouteResult | undefined) => !!r && (r.status === 'obstructed' || r.status === 'noroute');
const worse = (b: RouteResult | undefined, a: RouteResult | undefined) => !blocked(b) && (blocked(a) || a?.status === 'review');
export function planAllFor(i: SearchInput, layout: Layout, ids?: RouteId[], quick = false): Record<RouteId, RouteResult> {
  setActiveHouse(i.house);
  const out: Record<RouteId, RouteResult> = {};
  for (const r of i.house.routes) if (!ids || ids.includes(r.id)) out[r.id] = planRoute(r.id, scn(i, layout), i.house, { quick });
  return out;
}

export interface Comparison {
  before: Record<RouteId, RouteResult>; after: Record<RouteId, RouteResult>;
  fixed: RouteId[]; introduced: RouteId[]; remaining: RouteId[]; changed: RouteId[];
}
/** Original layout versus a proposed one, journey by journey. Used by the search and by the manual rearrangement workflow. */
export function compareLayouts(i: SearchInput, proposed: Layout, cache?: { before?: Record<RouteId, RouteResult> }): Comparison {
  const before = cache?.before ?? planAllFor(i, i.layout), after = planAllFor(i, proposed);
  const ids = i.house.routes.map((r) => r.id);
  return {
    before, after,
    fixed: ids.filter((id) => blocked(before[id]) && !blocked(after[id])),
    introduced: ids.filter((id) => worse(before[id], after[id])),
    remaining: ids.filter((id) => blocked(after[id])),
    changed: ids.filter((id) => before[id].label !== after[id].label || JSON.stringify(before[id].obstructions.map((o) => o.clearCm)) !== JSON.stringify(after[id].obstructions.map((o) => o.clearCm))),
  };
}

const cost = (p: Placement, from: Placement) => Math.hypot(p.x - from.x, p.y - from.y) + (p.rot !== from.rot ? 25 : 0);

/** Positions to try for one item, smallest change first. A fixed grid, so the same input always gives the same output. */
export function candidatePlacements(_def: FurnitureDef, from: Placement): Placement[] {
  const out: Placement[] = [];
  for (const rot of [from.rot, (from.rot + 90) % 360, (from.rot + 180) % 360, (from.rot + 270) % 360]) {
    const reach = rot === from.rot ? 140 : 80, step = rot === from.rot ? 10 : 20;
    for (let dx = -reach; dx <= reach; dx += step) for (let dy = -reach; dy <= reach; dy += step) {
      if (rot === from.rot && !dx && !dy) continue;
      out.push({ x: Math.round((from.x + dx) * 2) / 2, y: Math.round((from.y + dy) * 2) / 2, rot });
    }
  }
  return out.sort((a, b) => cost(a, from) - cost(b, from) || a.x - b.x || a.y - b.y || a.rot - b.rot);
}

export function searchArrangements(i: SearchInput, o: { maxCandidates?: number; budget?: number; onlyMovable?: string[]; trace?: (m: string) => void } = {}): SearchResult {
  const maxCandidates = o.maxCandidates ?? 3, budget = o.budget ?? 220;
  const before = planAllFor(i, i.layout);
  const targets = i.house.routes.map((r) => r.id).filter((id) => before[id].status === 'obstructed' && before[id].obstructions.some((ob) => ob.furnitureIds.length > 0));
  if (!targets.length) return { candidates: [], explored: 0, targets: [], limit: 'nothing-to-fix', note: 'No journey is obstructed by movable furniture in this model.' };
  const involved = [...new Set(targets.flatMap((t) => before[t].obstructions.flatMap((ob) => ob.furnitureIds)))].sort()
    .filter((id) => !o.onlyMovable || o.onlyMovable.includes(id));
  const items = involved.map((id) => i.house.furniture.find((f) => f.id === id)!).filter((f) => f && f.movable);
  const found: Candidate[] = []; let explored = 0, spent = false;
  const ids = i.house.routes.map((r) => r.id);
  outer: for (const def of items) {
    const from = i.layout[def.id] ?? def.home;
    for (const p of candidatePlacements(def, from)) {
      if (!checkPlacement(def.id, p, i.layout, scn(i, i.layout), i.house).ok) continue;
      if (explored >= budget) { spent = true; break outer; }
      explored++;
      const layout = { ...i.layout, [def.id]: p };
      const screen = planAllFor(i, layout, targets, true);                       // coarse screen of the journeys we are trying to fix
      o.trace?.(`${def.id} ${p.x},${p.y},${p.rot}: ${targets.map((t) => screen[t].label).join(' | ')}`);
      if (targets.some((t) => blocked(screen[t]))) continue;
      const after = planAllFor(i, layout);                                       // confirmed at full resolution, every journey
      const introduced = ids.filter((id) => worse(before[id], after[id]));
      if (introduced.length) continue;                                           // never trade one obstruction for another
      found.push({ id: `${def.id}@${p.x},${p.y},${p.rot}`, moves: [{ id: def.id, label: def.label, from, to: p }], layout, fixed: targets, introduced, remaining: ids.filter((id) => blocked(after[id])), displacement: Math.round(cost(p, from)) });
      if (found.length >= maxCandidates) break outer;
    }
  }
  found.sort((a, b) => a.displacement - b.displacement || a.id.localeCompare(b.id));
  const note = found.length
    ? `Explored ${explored} single-item positions. These are the smallest changes found, not the only ones.`
    : spent ? `Explored ${explored} single-item positions and stopped there. Other arrangements may exist.` : `Explored ${explored} single-item positions. Combinations of several moved items were not explored.`;
  return { candidates: found, explored, targets, limit: spent ? 'budget' : 'complete', note };
}

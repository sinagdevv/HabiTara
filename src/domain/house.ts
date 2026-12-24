import type { Assumptions, House, Layout, Opening, Pose, Structural, AnchorDef, FurnitureDef, RouteDef } from './types';
import { compile, type PlanSpec } from './plan';
import { reyesPlan } from './demos';
import { rad } from './geometry';

// The engine reads geometry through HOUSE, a live projection of the ACTIVE household's compiled plan. `setActiveHouse` swaps its
// contents when the active household (or its geometry) changes. Pure functions also accept an explicit `house` so tests and the
// route worker can run against any household without touching global state.
const cache = new WeakMap<PlanSpec, House>();
export const compileCached = (plan: PlanSpec): House => { let h = cache.get(plan); if (!h) { h = compile(plan); cache.set(plan, h); } return h; };

export const HOUSE: House = { ...compileCached(reyesPlan()) };
export const ROUTES_LIVE: RouteDef[] = [...HOUSE.routes];
let activeSrc: House | null = null;
export function setActiveHouse(h: House) {
  if (h === activeSrc) return;
  activeSrc = h; Object.assign(HOUSE, h); ROUTES_LIVE.length = 0; ROUTES_LIVE.push(...h.routes);
}

export const baselineLayout = (house: House = HOUSE): Layout => Object.fromEntries(house.furniture.map((d) => [d.id, { ...d.home }]));
export const defaultStructural = (): Structural => ({ openingWidth: {}, stepHeight: null });
export const defaultAssumptions = (): Assumptions => ({ andreaUnavailable: false, transportUnavailable: false, bedroomRelocated: false, hallwayObstructed: false, wheelchairWidth: null });

export const furnitureById = (id: string, house: House = HOUSE): FurnitureDef | undefined => house.furniture.find((x) => x.id === id);
export const roomById = (id: string, house: House = HOUSE) => house.rooms.find((r) => r.id === id) ?? house.rooms[0];
export const openingById = (id: string, house: House = HOUSE) => house.openings.find((o) => o.id === id);
export const wallById = (id: string, house: House = HOUSE) => house.walls.find((w) => w.id === id)!;

export function isVisible(id: string, a: Assumptions, house: House = HOUSE): boolean {
  const flag = house.scenarioOnly[id];
  return !flag || Boolean(a[flag]);
}

/** Layout seen by the simulation. What-ifs never teleport furniture; the relocated bedroom moves where the route ends instead. */
export const effectiveLayout = (layout: Layout, _a: Assumptions): Layout => layout;

export function effectiveOpeningWidth(o: Opening, s: Structural): number { return s.openingWidth[o.id] ?? o.width; }

const place = (def: FurnitureDef | undefined, layout: Layout) => (def ? layout[def.id] ?? def.home : null);
const inFrame = (p: { x: number; y: number; rot: number }, lx: number, ly: number, lh: number): Pose => {
  const r = rad(p.rot);
  return { x: p.x + Math.cos(r) * lx - Math.sin(r) * ly, y: p.y + Math.sin(r) * lx + Math.cos(r) * ly, h: r + lh };
};

/** Parking pose for an anchor. Derived from rooms, furniture and doors, so it follows every edit. Null when the anchor cannot be resolved. */
export function resolveAnchor(a: AnchorDef, layout: Layout, as: Assumptions, house: House = HOUSE): Pose | null {
  if (a.kind === 'room') {
    const r = house.rooms.find((x) => x.id === a.roomId); if (!r) return null;
    return { x: r.x + a.fx * r.w, y: r.y + a.fy * r.h, h: a.h };
  }
  if (a.kind === 'furniture') {
    const alt = a.alt && as[a.alt.when] ? a.alt : a;
    const id = 'furnitureId' in alt ? alt.furnitureId : a.furnitureId;
    const p = place(furnitureById(id, house), layout); if (!p) return null;
    return inFrame(p, alt.lx, alt.ly, alt.lh);
  }
  const o = house.openings.find((x) => x.id === a.openingId), w = o && house.walls.find((x) => x.id === o.wallId);
  if (!o || !w || !o.out) return null;
  const vert = w.a.x === w.b.x, cx = vert ? w.a.x : w.a.x + o.at, cy = vert ? w.a.y + o.at : w.a.y;
  const outside = a.dist >= 0;
  return { x: cx + o.out.x * a.dist, y: cy + o.out.y * a.dist, h: Math.atan2(outside ? -o.out.y : o.out.y, outside ? -o.out.x : o.out.x) };
}

export function anchorPose(id: string, layout: Layout, a: Assumptions, house: House = HOUSE): Pose {
  const def = house.anchors.find((x) => x.id === id);
  const p = def && resolveAnchor(def, layout, a, house);
  if (p) return p;
  const r = house.rooms[0];
  return { x: r.x + r.w / 2, y: r.y + r.h / 2, h: 0 };
}

export const hasAnchor = (id: string, house: House = HOUSE) => house.anchors.some((a) => a.id === id);
/** True when some anchor of this household has a relocation alternative (the Reyes "bedroom relocated" what-if). */
export const supportsRelocation = (house: House = HOUSE) => house.anchors.some((a) => a.kind === 'furniture' && a.alt);

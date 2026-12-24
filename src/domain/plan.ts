import type { AnchorDef, FurnitureDef, House, Opening, OpeningKind, Room, RouteDef, Step, Wall } from './types';

// THE authoritative geometry of a household. Everything else (walls, wall pieces, floor plates, the 2D plan, the 3D scene,
// collision geometry, route planning) is derived from a PlanSpec by `compile`. Units: centimetres, 0.5 cm resolution
// (see docs/HOUSEHOLD_MODEL.md). Plan axes: x east, y south.
//
// Rooms are rectangles measured over wall centre-lines. Walls are derived from room edges: an edge shared by two rooms is an
// interior wall (unless the pair is listed in `open`), an edge no other room covers is an exterior wall.

export interface RoomSpec { id: string; name: string; x0: number; y0: number; x1: number; y1: number; floor: Room['floor']; illustrative?: boolean }
export interface OpeningSpec {
  id: string; kind: OpeningKind; label: string;
  a: string; b: string;                      // the two sides: a room id, or 'outside'
  side?: 'n' | 's' | 'e' | 'w';              // required when b is 'outside': which side of room a the opening is on
  at: number;                                // centre, absolute plan coordinate along the edge (x for horizontal edges, y for vertical)
  width: number; height: number; sill: number;
  swing?: { hinge: 'a' | 'b'; into: 1 | -1 };
}
export interface PlanSpec {
  rooms: RoomSpec[];
  open: [string, string][];                  // pairs of rooms that share an open edge (no wall)
  openings: OpeningSpec[];
  furniture: FurnitureDef[];
  entrance: { openingId: string; stepHeight: number; stepDepth: number } | null;
  anchors: AnchorDef[];
  routes: RouteDef[];
  scenarioOnly?: Record<string, 'hallwayObstructed'>;
  partial?: boolean;
  ext?: number; int?: number; wallH?: number;
}

type Seg = { axis: 'h' | 'v'; coord: number; from: number; to: number };
const OUT = { n: { x: 0, y: -1 }, s: { x: 0, y: 1 }, e: { x: 1, y: 0 }, w: { x: -1, y: 0 } } as const;
const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const EPS = 0.01;
export const MIN_EDGE_MARGIN = 5;           // cm of solid wall kept beside a door
export const MIN_ROOM = 80;                 // cm, smallest allowed room side

/** Edges: every side of every room as a segment, classified by who is on the other side. */
function edgesOf(plan: PlanSpec) {
  const open = new Set(plan.open.map(([a, b]) => key(a, b)));
  const interior: (Seg & { a: string; b: string; open: boolean })[] = [];
  const exterior: (Seg & { room: string; side: 'n' | 's' | 'e' | 'w' })[] = [];
  const R = plan.rooms;
  for (const r of R) {
    // vertical sides: east side (x1) and west side (x0) ; horizontal: south (y1), north (y0)
    const sides: { axis: 'h' | 'v'; coord: number; from: number; to: number; side: 'n' | 's' | 'e' | 'w'; other: (o: RoomSpec) => { coord: number; from: number; to: number } }[] = [
      { axis: 'v', coord: r.x1, from: r.y0, to: r.y1, side: 'e', other: (o) => ({ coord: o.x0, from: o.y0, to: o.y1 }) },
      { axis: 'v', coord: r.x0, from: r.y0, to: r.y1, side: 'w', other: (o) => ({ coord: o.x1, from: o.y0, to: o.y1 }) },
      { axis: 'h', coord: r.y1, from: r.x0, to: r.x1, side: 's', other: (o) => ({ coord: o.y0, from: o.x0, to: o.x1 }) },
      { axis: 'h', coord: r.y0, from: r.x0, to: r.x1, side: 'n', other: (o) => ({ coord: o.y1, from: o.x0, to: o.x1 }) },
    ];
    for (const s of sides) {
      const covered: [number, number][] = [];
      for (const o of R) {
        if (o.id === r.id) continue;
        const oe = s.other(o);
        if (Math.abs(oe.coord - s.coord) > EPS) continue;
        const f = Math.max(s.from, oe.from), t = Math.min(s.to, oe.to);
        if (t - f > EPS) {
          covered.push([f, t]);
          // record each shared edge once (from the 'e' or 's' side)
          if (s.side === 'e' || s.side === 's') interior.push({ axis: s.axis, coord: s.coord, from: f, to: t, a: r.id, b: o.id, open: open.has(key(r.id, o.id)) });
        }
      }
      covered.sort((p, q) => p[0] - q[0]);
      let cur = s.from;
      for (const [f, t] of covered) { if (f - cur > EPS) exterior.push({ axis: s.axis, coord: s.coord, from: cur, to: f, room: r.id, side: s.side }); cur = Math.max(cur, t); }
      if (s.to - cur > EPS) exterior.push({ axis: s.axis, coord: s.coord, from: cur, to: s.to, room: r.id, side: s.side });
    }
  }
  return { interior, exterior };
}

function mergeSegs<T extends Seg>(list: T[]): Seg[] {
  const by = new Map<string, Seg[]>();
  for (const s of list) { const k = `${s.axis}${s.coord}`; (by.get(k) ?? by.set(k, []).get(k)!).push({ axis: s.axis, coord: s.coord, from: s.from, to: s.to }); }
  const out: Seg[] = [];
  for (const segs of by.values()) {
    segs.sort((p, q) => p.from - q.from);
    let cur = { ...segs[0] };
    for (const s of segs.slice(1)) { if (s.from <= cur.to + EPS) cur.to = Math.max(cur.to, s.to); else { out.push(cur); cur = { ...s }; } }
    out.push(cur);
  }
  return out;
}

const wallId = (s: Seg, ext: boolean) => `w-${ext ? 'x' : 'i'}${s.axis}${s.coord}-${s.from}`;

export function compile(plan: PlanSpec): House {
  const EXT = plan.ext ?? 15, INT = plan.int ?? 10, H = plan.wallH ?? 270;
  const { interior, exterior } = edgesOf(plan);
  const ext = mergeSegs(exterior), inn = mergeSegs(interior.filter((e) => !e.open));
  const walls: Wall[] = [];
  const mk = (s: Seg, exteriorWall: boolean) => walls.push({
    id: wallId(s, exteriorWall), a: s.axis === 'h' ? { x: s.from, y: s.coord } : { x: s.coord, y: s.from }, b: s.axis === 'h' ? { x: s.to, y: s.coord } : { x: s.coord, y: s.to },
    t: exteriorWall ? EXT : INT, h: H, exterior: exteriorWall,
  });
  ext.forEach((s) => mk(s, true)); inn.forEach((s) => mk(s, false));

  // openings
  const rooms = new Map(plan.rooms.map((r) => [r.id, r]));
  const openings: Opening[] = [];
  for (const o of plan.openings) {
    const loc = locate(plan, o, walls);
    if (!loc) continue;
    openings.push({ id: o.id, wallId: loc.wall.id, kind: o.kind, label: o.label, at: loc.local, width: o.width, height: o.height, sill: o.sill, swing: o.swing, out: o.b === 'outside' && o.side ? OUT[o.side] : undefined });
  }

  // interior rectangles: inset each side by half the wall thickness (0 on open edges)
  const roomsOut: Room[] = plan.rooms.map((r) => {
    const inset = (axis: 'h' | 'v', coord: number, from: number, to: number) => {
      const mid = (from + to) / 2;
      const w = walls.find((x) => (axis === 'h' ? x.a.y === coord && x.b.y === coord && Math.min(x.a.x, x.b.x) <= mid && Math.max(x.a.x, x.b.x) >= mid : x.a.x === coord && x.b.x === coord && Math.min(x.a.y, x.b.y) <= mid && Math.max(x.a.y, x.b.y) >= mid));
      return w ? w.t / 2 : 0;
    };
    const l = inset('v', r.x0, r.y0, r.y1), rt = inset('v', r.x1, r.y0, r.y1), t = inset('h', r.y0, r.x0, r.x1), b = inset('h', r.y1, r.x0, r.x1);
    const x = r.x0 + l, y = r.y0 + t, w = r.x1 - rt - x, h = r.y1 - b - y;
    return { id: r.id, name: r.name, x, y, w, h, floor: r.floor, anchor: { x: x + w / 2, y: y + h / 2, h: 0 }, illustrative: r.illustrative };
  });
  void rooms;

  // floor plates: open pairs merge into one walkable plate
  const plates: { x: number; y: number; w: number; h: number }[] = [];
  const byId = new Map(roomsOut.map((r) => [r.id, r]));
  const used = new Set<string>();
  for (const [a, b] of plan.open) {
    const ra = byId.get(a), rb = byId.get(b); if (!ra || !rb) continue;
    const x = Math.min(ra.x, rb.x), y = Math.min(ra.y, rb.y);
    plates.push({ x, y, w: Math.max(ra.x + ra.w, rb.x + rb.w) - x, h: Math.max(ra.y + ra.h, rb.y + rb.h) - y }); used.add(a); used.add(b);
  }
  roomsOut.filter((r) => !used.has(r.id)).forEach((r) => plates.push({ x: r.x, y: r.y, w: r.w, h: r.h }));

  // entrance step and extents
  let step: Step | null = null;
  let left = 30, right = 30, top = 30, bottom = 30;
  const minX = Math.min(...plan.rooms.map((r) => r.x0)), maxX = Math.max(...plan.rooms.map((r) => r.x1));
  const minY = Math.min(...plan.rooms.map((r) => r.y0)), maxY = Math.max(...plan.rooms.map((r) => r.y1));
  const ent = plan.entrance && plan.openings.find((o) => o.id === plan.entrance!.openingId);
  const entLoc = ent && locate(plan, ent, walls);
  if (ent && entLoc && plan.entrance) {
    const wall = entLoc.wall, vert = wall.a.x === wall.b.x;
    const n = outward(plan, ent, vert); const depth = plan.entrance.stepDepth, wd = Math.max(ent.width, 90);
    const c = vert ? { x: wall.a.x, y: ent.at } : { x: ent.at, y: wall.a.y };
    step = vert
      ? { id: 'front-step', x: n > 0 ? c.x : c.x - depth, y: c.y - wd / 2, w: depth, d: wd, height: plan.entrance.stepHeight, label: 'Front entrance step' }
      : { id: 'front-step', x: c.x - wd / 2, y: n > 0 ? c.y : c.y - depth, w: wd, d: depth, height: plan.entrance.stepHeight, label: 'Front entrance step' };
    if (vert) { if (n > 0) right = 170; else left = 170; } else if (n > 0) bottom = 170; else top = 170;
  }
  const bounds = { x0: minX - left, y0: minY - top, x1: maxX + right, y1: maxY + bottom };
  return {
    walls, openings, rooms: roomsOut, furniture: plan.furniture, step, anchors: plan.anchors, routes: plan.routes,
    scenarioOnly: plan.scenarioOnly ?? {}, partial: !!plan.partial, bounds, plates,
  } as House;
}

/** +1 when the outside lies in the positive axis direction of the wall's normal. */
function outward(plan: PlanSpec, o: OpeningSpec, vertical: boolean): number {
  const side = o.b === 'outside' ? o.side : undefined;
  if (side) return side === 'e' || side === 's' ? 1 : -1;
  void plan; void vertical;
  return 1;
}

/** Find the wall carrying an opening and its position along that wall. */
function locate(plan: PlanSpec, o: OpeningSpec, walls: Wall[]): { wall: Wall; local: number } | null {
  const A = plan.rooms.find((r) => r.id === o.a); if (!A) return null;
  let axis: 'h' | 'v', coord: number;
  if (o.b === 'outside') {
    if (!o.side) return null;
    axis = o.side === 'n' || o.side === 's' ? 'h' : 'v';
    coord = o.side === 'n' ? A.y0 : o.side === 's' ? A.y1 : o.side === 'w' ? A.x0 : A.x1;
  } else {
    const B = plan.rooms.find((r) => r.id === o.b); if (!B) return null;
    if (Math.abs(A.x1 - B.x0) < EPS) { axis = 'v'; coord = A.x1; } else if (Math.abs(B.x1 - A.x0) < EPS) { axis = 'v'; coord = A.x0; }
    else if (Math.abs(A.y1 - B.y0) < EPS) { axis = 'h'; coord = A.y1; } else if (Math.abs(B.y1 - A.y0) < EPS) { axis = 'h'; coord = A.y0; }
    else return null;
  }
  const wall = walls.find((w) => (axis === 'h' ? w.a.y === coord && w.b.y === coord && Math.min(w.a.x, w.b.x) - EPS <= o.at && Math.max(w.a.x, w.b.x) + EPS >= o.at : w.a.x === coord && w.b.x === coord && Math.min(w.a.y, w.b.y) - EPS <= o.at && Math.max(w.a.y, w.b.y) + EPS >= o.at));
  if (!wall) return null;
  return { wall, local: o.at - (axis === 'h' ? wall.a.x : wall.a.y) };
}

// ---------------------------------------------------------------------------------------------------------------------
// Validation

export type PlanCheck = { ok: true } | { ok: false; reason: string };
const fail = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });

/** Span (min, max) of the edge an opening sits on, in absolute coordinates, excluding wall-end margins. */
function edgeSpan(plan: PlanSpec, o: OpeningSpec): [number, number] | null {
  const A = plan.rooms.find((r) => r.id === o.a); if (!A) return null;
  if (o.b === 'outside') {
    if (!o.side) return null;
    return o.side === 'n' || o.side === 's' ? [A.x0, A.x1] : [A.y0, A.y1];
  }
  const B = plan.rooms.find((r) => r.id === o.b); if (!B) return null;
  if (Math.abs(A.x1 - B.x0) < EPS || Math.abs(B.x1 - A.x0) < EPS) { const f = Math.max(A.y0, B.y0), t = Math.min(A.y1, B.y1); return t - f > EPS ? [f, t] : null; }
  if (Math.abs(A.y1 - B.y0) < EPS || Math.abs(B.y1 - A.y0) < EPS) { const f = Math.max(A.x0, B.x0), t = Math.min(A.x1, B.x1); return t - f > EPS ? [f, t] : null; }
  return null;
}

export function validate(plan: PlanSpec): PlanCheck {
  const R = plan.rooms;
  if (!R.length) return fail('A home needs at least one room.');
  for (const r of R) {
    if (!(r.x1 - r.x0 >= MIN_ROOM) || !(r.y1 - r.y0 >= MIN_ROOM)) return fail(`${r.name} cannot be smaller than ${MIN_ROOM} cm on a side.`);
  }
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const a = R[i], b = R[j];
    if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > EPS && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > EPS) return fail(`${a.name} would overlap ${b.name}.`);
  }
  // openings must sit on a shared wall, keep a solid margin, and not collide with each other
  const spans = new Map<string, [number, number][]>();
  for (const o of plan.openings) {
    const sp = edgeSpan(plan, o);
    if (!sp) return fail(`${o.label} would no longer sit on a wall.`);
    if (!(o.width >= 20)) return fail(`${o.label} must be at least 20 cm wide.`);
    if (o.at - o.width / 2 < sp[0] + MIN_EDGE_MARGIN - EPS || o.at + o.width / 2 > sp[1] - MIN_EDGE_MARGIN + EPS) return fail(`${o.label} (${o.width} cm) does not fit on its wall.`);
    const A = R.find((r) => r.id === o.a)!;
    const k = o.b === 'outside' ? `out:${o.a}:${o.side}` : `${key(o.a, o.b)}`;
    void A;
    const list = spans.get(k) ?? []; spans.set(k, list);
    for (const [f, t] of list) if (o.at - o.width / 2 < t && o.at + o.width / 2 > f) return fail(`${o.label} would overlap another opening.`);
    list.push([o.at - o.width / 2, o.at + o.width / 2]);
  }
  // every room reachable from the first through doors, arches or open edges
  const adj = new Map<string, Set<string>>(R.map((r) => [r.id, new Set<string>()]));
  const link = (a: string, b: string) => { adj.get(a)?.add(b); adj.get(b)?.add(a); };
  plan.open.forEach(([a, b]) => link(a, b));
  plan.openings.filter((o) => o.kind !== 'window' && o.b !== 'outside').forEach((o) => link(o.a, o.b));
  const seen = new Set([R[0].id]), q = [R[0].id];
  while (q.length) for (const n of adj.get(q.shift()!) ?? []) if (!seen.has(n)) { seen.add(n); q.push(n); }
  const lost = R.find((r) => !seen.has(r.id));
  if (lost) return fail(`${lost.name} would be cut off from the rest of the home (no door or opening connects it).`);
  // anchors must resolve
  const ids = new Set(plan.furniture.map((f) => f.id)), oids = new Set(plan.openings.map((o) => o.id)), rids = new Set(R.map((r) => r.id));
  for (const a of plan.anchors) {
    if (a.kind === 'room' && !rids.has(a.roomId)) return fail(`A journey endpoint refers to a room that no longer exists.`);
    if (a.kind === 'furniture' && !ids.has(a.furnitureId)) return fail(`A journey endpoint refers to furniture that was removed.`);
    if (a.kind === 'opening' && !oids.has(a.openingId)) return fail(`A journey endpoint refers to a door that no longer exists.`);
  }
  // furniture must stay inside the walkable plates
  const house = compile(plan);
  for (const f of plan.furniture) {
    const p = f.home, rot = (p.rot * Math.PI) / 180, c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
    const ex = (f.w / 2) * c + (f.d / 2) * s, ey = (f.w / 2) * s + (f.d / 2) * c;
    const inside = house.plates.some((pl) => p.x - ex >= pl.x - 0.51 && p.y - ey >= pl.y - 0.51 && p.x + ex <= pl.x + pl.w + 0.51 && p.y + ey <= pl.y + pl.h + 0.51);
    if (!inside) return fail(`${f.label} would no longer fit inside the room.`);
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------------------------------------------------
// Edits. Every edit returns a new plan or a plain-language reason. The caller keeps the previous valid plan on failure.

export type PlanEdit = { ok: true; plan: PlanSpec } | { ok: false; reason: string };
const done = (plan: PlanSpec): PlanEdit => { const v = validate(plan); if (!v.ok) return v; return { ok: true, plan }; };
const round5 = (n: number) => Math.round(n * 2) / 2;

export const roomSize = (r: RoomSpec) => ({ w: r.x1 - r.x0, d: r.y1 - r.y0 });

export function renameRoom(plan: PlanSpec, id: string, name: string): PlanEdit {
  const n = name.trim();
  if (!n) return fail('A room needs a name.');
  return done({ ...plan, rooms: plan.rooms.map((r) => (r.id === id ? { ...r, name: n.slice(0, 40) } : r)) });
}

/** Change a room's width (east-west) or depth (north-south). The east / south edge moves, and rooms beyond that edge slide with it. */
export function setRoomSize(plan: PlanSpec, id: string, dim: { w?: number; d?: number }): PlanEdit {
  const room = plan.rooms.find((r) => r.id === id); if (!room) return fail('Unknown room.');
  for (const [k, v] of Object.entries(dim)) if (!Number.isFinite(v) || (v as number) <= 0) return fail(k === 'w' ? 'Width must be a positive number.' : 'Depth must be a positive number.');
  let rooms = plan.rooms.map((r) => ({ ...r })), furniture = plan.furniture.map((f) => ({ ...f, home: { ...f.home } })), openings = plan.openings.map((o) => ({ ...o }));
  const shiftFrom = (axis: 'x' | 'y', oldEdge: number, delta: number, rangeLo: number, rangeHi: number) => {
    // slide every room whose near edge starts at oldEdge (within the same band), then the rooms beyond them
    const moved = new Set<string>(); const queue: { edge: number; lo: number; hi: number }[] = [{ edge: oldEdge, lo: rangeLo, hi: rangeHi }];
    while (queue.length) {
      const { edge, lo, hi } = queue.shift()!;
      for (const r of rooms) {
        if (moved.has(r.id) || r.id === id) continue;
        const near = axis === 'x' ? r.x0 : r.y0, rl = axis === 'x' ? r.y0 : r.x0, rh = axis === 'x' ? r.y1 : r.x1;
        if (Math.abs(near - edge) < EPS && Math.min(hi, rh) - Math.max(lo, rl) > EPS) { moved.add(r.id); queue.push({ edge: axis === 'x' ? r.x1 : r.y1, lo: rl, hi: rh }); }
      }
    }
    const inMoved = (x: number, y: number) => rooms.some((r) => moved.has(r.id) && x >= r.x0 - EPS && x <= r.x1 + EPS && y >= r.y0 - EPS && y <= r.y1 + EPS);
    rooms = rooms.map((r) => (moved.has(r.id) ? (axis === 'x' ? { ...r, x0: r.x0 + delta, x1: r.x1 + delta } : { ...r, y0: r.y0 + delta, y1: r.y1 + delta }) : r));
    furniture = furniture.map((f) => (inMoved(f.home.x, f.home.y) ? { ...f, home: axis === 'x' ? { ...f.home, x: f.home.x + delta } : { ...f.home, y: f.home.y + delta } } : f));
    openings = openings.map((o) => {
      const A = plan.rooms.find((r) => r.id === o.a)!; const B = o.b === 'outside' ? null : plan.rooms.find((r) => r.id === o.b)!;
      const along = o.b === 'outside' ? (o.side === 'n' || o.side === 's' ? 'x' : 'y') : (Math.abs(A.x1 - B!.x0) < EPS || Math.abs(B!.x1 - A.x0) < EPS ? 'y' : 'x');
      // an opening follows its walls only when both of its rooms moved, or it sits on the side of a moved room facing outside
      const aMoved = moved.has(o.a), bMoved = o.b === 'outside' ? aMoved : moved.has(o.b);
      return aMoved && bMoved && along === axis ? { ...o, at: o.at + delta } : o;
    });
    return moved;
  };
  if (dim.w != null) {
    const nw = round5(dim.w), delta = room.x0 + nw - room.x1;
    if (Math.abs(delta) > EPS) {
      const idx = rooms.findIndex((r) => r.id === id);
      shiftFrom('x', room.x1, delta, room.y0, room.y1);
      rooms[idx] = { ...rooms[idx], x1: rooms[idx].x0 + nw };
    }
  }
  if (dim.d != null) {
    const cur = rooms.find((r) => r.id === id)!;
    const nd = round5(dim.d), delta = cur.y0 + nd - cur.y1;
    if (Math.abs(delta) > EPS) {
      const idx = rooms.findIndex((r) => r.id === id);
      shiftFrom('y', cur.y1, delta, cur.x0, cur.x1);
      rooms[idx] = { ...rooms[idx], y1: rooms[idx].y0 + nd };
    }
  }
  return done({ ...plan, rooms, furniture, openings });
}

export function setOpening(plan: PlanSpec, id: string, patch: { width?: number; at?: number; swing?: OpeningSpec['swing'] }): PlanEdit {
  const o = plan.openings.find((x) => x.id === id); if (!o) return fail('Unknown door.');
  if (patch.width != null && !(patch.width > 0)) return fail('A door width must be a positive number.');
  if (patch.at != null && !Number.isFinite(patch.at)) return fail('Door position must be a number.');
  const next = { ...o, ...(patch.width != null ? { width: round5(patch.width) } : {}), ...(patch.at != null ? { at: round5(patch.at) } : {}), ...(patch.swing ? { swing: patch.swing } : {}) };
  return done({ ...plan, openings: plan.openings.map((x) => (x.id === id ? next : x)) });
}

/** Where along its wall an opening may sit: [min, max] centre positions for its current width. */
export function openingRange(plan: PlanSpec, o: OpeningSpec): [number, number] | null {
  const sp = edgeSpan(plan, o); if (!sp) return null;
  return [sp[0] + MIN_EDGE_MARGIN + o.width / 2, sp[1] - MIN_EDGE_MARGIN - o.width / 2];
}

export function addFurniture(plan: PlanSpec, def: FurnitureDef): PlanEdit {
  if (plan.furniture.some((f) => f.id === def.id)) return fail('That item already exists.');
  return done({ ...plan, furniture: [...plan.furniture, def] });
}
export function removeFurniture(plan: PlanSpec, id: string): PlanEdit {
  const used = plan.anchors.some((a) => a.kind === 'furniture' && (a.furnitureId === id || a.alt?.furnitureId === id));
  if (used) return fail('A journey starts or ends at this item. Choose another endpoint for that journey first.');
  return done({ ...plan, furniture: plan.furniture.filter((f) => f.id !== id) });
}
export function setFurnitureSize(plan: PlanSpec, id: string, size: { w?: number; d?: number }): PlanEdit {
  const f = plan.furniture.find((x) => x.id === id); if (!f) return fail('Unknown item.');
  if ((size.w != null && !(size.w >= 10)) || (size.d != null && !(size.d >= 10))) return fail('Furniture must be at least 10 cm in each direction.');
  return done({ ...plan, furniture: plan.furniture.map((x) => (x.id === id ? { ...x, w: size.w ?? x.w, d: size.d ?? x.d } : x)) });
}
export function renameFurniture(plan: PlanSpec, id: string, label: string): PlanEdit {
  const l = label.trim(); if (!l) return fail('An item needs a name.');
  return { ok: true, plan: { ...plan, furniture: plan.furniture.map((x) => (x.id === id ? { ...x, label: l.slice(0, 40) } : x)) } };
}

export function addRoute(plan: PlanSpec, r: RouteDef): PlanEdit {
  if (plan.routes.some((x) => x.id === r.id)) return fail('That journey already exists.');
  return done({ ...plan, routes: [...plan.routes, r] });
}
export function removeRoute(plan: PlanSpec, id: string): PlanEdit { return { ok: true, plan: { ...plan, routes: plan.routes.filter((r) => r.id !== id) } }; }

/** Total interior floor area in square metres (rooms only; walls excluded). */
export function floorAreaM2(house: House): number { return Math.round(house.rooms.reduce((s, r) => s + (r.w * r.h) / 10000, 0) * 10) / 10; }

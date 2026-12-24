import type { House, Obstruction, ObstructionKind, PathKey, Pose, Pt, RouteDef, RouteId, RouteResult } from './types';
import { HOUSE, ROUTES_LIVE, setActiveHouse, anchorPose, effectiveOpeningWidth, furnitureById, openingById, roomById } from './house';
import { buildWorld, chairObb, stepHeightOf, type Obstacle, type Scenario, type World } from './obstacles';
import { dist, pointRectDist, rectGap, round1, wrapPi } from './geometry';

// Deterministic geometric planner. 5 cm cells x 8 headings (45 degrees), plus 1.25 cm sub-cell pose refinement so
// gaps within about 1 cm of the chair width are reported conservatively. Forward, reverse and turn-in-place moves.
// This is a geometric model of a rectangle moving on a floor plan. It says nothing about a person's ability or safety.

let CELL = 5, SUB = 1.25;                       // 'quick' planning (used to screen candidates) temporarily coarsens both
const NH = 8;
const TURN_SAMPLES = Array.from({ length: 11 }, (_, i) => (i + 1) / 12);     // a turn in place is checked every ~4 degrees
const STEP_PI = Math.PI / 4;
const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];

/** The active household's journeys (live array, kept in step with HOUSE). */
export const ROUTES: RouteDef[] = ROUTES_LIVE;
export const routeDef = (id: RouteId): RouteDef | undefined => ROUTES.find((r) => r.id === id);

interface Grid { x0: number; y0: number; nx: number; ny: number }
const gridOf = (): Grid => {
  const b = HOUSE.bounds;
  return { x0: b.x0, y0: b.y0, nx: Math.ceil((b.x1 - b.x0) / CELL) + 1, ny: Math.ceil((b.y1 - b.y0) / CELL) + 1 };
};

class Heap {
  private ids: number[] = []; private keys: number[] = [];
  get size() { return this.ids.length; }
  push(id: number, k: number) {
    let i = this.ids.length; this.ids.push(id); this.keys.push(k);
    while (i > 0) { const p = (i - 1) >> 1; if (this.keys[p] <= k) break; this.ids[i] = this.ids[p]; this.keys[i] = this.keys[p]; i = p; }
    this.ids[i] = id; this.keys[i] = k;
  }
  pop(): number {
    const top = this.ids[0], lastId = this.ids.pop()!, lastK = this.keys.pop()!;
    if (this.ids.length) {
      let i = 0; const n = this.ids.length;
      for (;;) {
        let c = 2 * i + 1; if (c >= n) break;
        if (c + 1 < n && this.keys[c + 1] < this.keys[c]) c++;
        if (this.keys[c] >= lastK) break;
        this.ids[i] = this.ids[c]; this.keys[i] = this.keys[c]; i = c;
      }
      this.ids[i] = lastId; this.keys[i] = lastK;
    }
    return top;
  }
}

interface Plan { found: boolean; keys: PathKey[]; length: number; reach: { ix: number; iy: number; idx: number }[]; world: World; grid: Grid; parent: Int32Array; move: Int8Array; ox: Float32Array; oy: Float32Array; goalIdx: number }

function astar(s: Scenario, world: World, start: Pose, goal: Pose, grid: Grid): Plan {
  const { x0, y0, nx, ny } = grid;
  const N = nx * ny * NH;
  const g = new Float32Array(N).fill(Infinity), parent = new Int32Array(N).fill(-1), move = new Int8Array(N);
  const free = new Int8Array(N), ox = new Float32Array(N), oy = new Float32Array(N), closed = new Uint8Array(N);
  const cx = (ix: number) => x0 + ix * CELL, cy = (iy: number) => y0 + iy * CELL;
  const hk = (h: number) => ((Math.round(wrapPi(h) / STEP_PI) % NH) + NH) % NH;

  const isFree = (idx: number, ix: number, iy: number, k: number): boolean => {
    const c = free[idx];
    if (c) return c === 1;
    const h = k * STEP_PI;
    if (!world.hits(chairObb(s.chair, cx(ix), cy(iy), h), true).length) { free[idx] = 1; return true; }
    for (let r = 1; r <= 2; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
      if (!world.hits(chairObb(s.chair, cx(ix) + a * SUB, cy(iy) + b * SUB, h), true).length) { free[idx] = 1; ox[idx] = a * SUB; oy[idx] = b * SUB; return true; }
    }
    free[idx] = 2; return false;
  };

  const six = Math.round((start.x - x0) / CELL), siy = Math.round((start.y - y0) / CELL), sk = hk(start.h);
  const gix = Math.round((goal.x - x0) / CELL), giy = Math.round((goal.y - y0) / CELL), gk = hk(goal.h);
  const sIdx = (six + siy * nx) * NH + sk;
  const heap = new Heap();
  const reach: Plan['reach'] = [];
  let goalIdx = -1;
  if (isFree(sIdx, six, siy, sk)) { g[sIdx] = 0; heap.push(sIdx, 0); }

  const h = (ix: number, iy: number) => Math.hypot(ix - gix, iy - giy) * CELL;
  while (heap.size) {
    const cur = heap.pop();
    if (closed[cur]) continue;
    closed[cur] = 1;
    const k = cur % NH, cell = (cur - k) / NH, ix = cell % nx, iy = (cell - ix) / nx;
    reach.push({ ix, iy, idx: cur });
    if (ix === gix && iy === giy) {
      const dk = Math.min((k - gk + NH) % NH, (gk - k + NH) % NH);
      if (dk <= 1) { goalIdx = cur; break; }
    }
    const relax = (nIdx: number, nix: number, niy: number, nk: number, cost: number, mv: number) => {
      if (nix < 0 || niy < 0 || nix >= nx || niy >= ny || closed[nIdx]) return;
      const ng = g[cur] + cost;
      if (ng >= g[nIdx]) return;
      if (!isFree(nIdx, nix, niy, nk)) return;
      g[nIdx] = ng; parent[nIdx] = cur; move[nIdx] = mv;
      heap.push(nIdx, ng + h(nix, niy));
    };
    const len = DX[k] !== 0 && DY[k] !== 0 ? CELL * Math.SQRT2 : CELL;
    // forward / reverse along the heading
    relax(((ix + DX[k]) + (iy + DY[k]) * nx) * NH + k, ix + DX[k], iy + DY[k], k, len, 0);
    relax(((ix - DX[k]) + (iy - DY[k]) * nx) * NH + k, ix - DX[k], iy - DY[k], k, len * 2.5, 1);
    // turn in place (the half-way pose must also be free)
    for (const d of [1, -1]) {
      const nk = (k + d + NH) % NH, nIdx = cell * NH + nk;
      if (closed[nIdx]) continue;
      const px = cx(ix) + ox[cur], py = cy(iy) + oy[cur];
      if (TURN_SAMPLES.some((f) => world.hits(chairObb(s.chair, px, py, k * STEP_PI + d * STEP_PI * f), true).length)) continue;
      relax(nIdx, ix, iy, nk, 18, 2);
    }
  }

  return { found: goalIdx >= 0, keys: [], length: 0, reach, world, grid, parent, move, ox, oy, goalIdx };
}

/** Reconstruct the key path ending at any reached state. */
function pathTo(p: Plan, end: number): { keys: PathKey[]; length: number } {
  const { nx } = p.grid;
  const chain: number[] = [];
  for (let i = end; i >= 0; i = p.parent[i]) chain.push(i);
  chain.reverse();
  const keys: PathKey[] = [];
  let acc = 0, prev: PathKey | null = null;
  for (const idx of chain) {
    const k = idx % NH, cell = (idx - k) / NH, ix = cell % nx, iy = (cell - ix) / nx;
    const x = p.grid.x0 + ix * CELL + p.ox[idx], y = p.grid.y0 + iy * CELL + p.oy[idx];
    if (prev) acc += Math.hypot(x - prev.x, y - prev.y);
    prev = { x, y, h: k * STEP_PI, s: acc, move: p.move[idx] === 1 ? 'rev' : p.move[idx] === 2 ? 'turn' : 'fwd' };
    keys.push(prev);
  }
  return { keys: compress(keys), length: acc };
}

/** Drop keys that lie on a straight run of the same move + heading (jitter from sub-cell refinement included). */
function compress(keys: PathKey[]): PathKey[] {
  if (keys.length < 3) return keys;
  const out: PathKey[] = [keys[0]];
  for (let i = 1; i < keys.length - 1; i++) {
    const a = out[out.length - 1], b = keys[i], c = keys[i + 1];
    const same = b.move === c.move && b.h === c.h && a.h === b.h;
    if (same && b.move !== 'turn') {
      const d = Math.abs((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / (Math.hypot(c.x - a.x, c.y - a.y) || 1);
      if (d < 0.8) continue;            // only genuinely collinear keys merge: the swept check relies on keys staying close to validated poses
    }
    out.push(b);
  }
  out.push(keys[keys.length - 1]);
  return out;
}

// ---------- ghost planner (intended path): narrow footprint, prefers the middle of openings ----------
function ghostPath(s: Scenario, world: World, start: Pt, goal: Pt, grid: Grid): Pt[] | null {
  const { x0, y0, nx, ny } = grid, R = 14;
  const clear = new Float32Array(nx * ny).fill(-1);
  const cx = (ix: number) => x0 + ix * CELL, cy = (iy: number) => y0 + iy * CELL;
  const clearance = (ix: number, iy: number) => {
    const i = ix + iy * nx;
    if (clear[i] >= 0) return clear[i];
    const x = cx(ix), y = cy(iy);
    let d = 60;
    for (const o of world.near(x - 60, y - 60, x + 60, y + 60)) if (o.kind !== 'step') d = Math.min(d, pointRectDist({ x, y }, o.rect));   // the step is a vertical feature, judged on the chair itself
    return (clear[i] = Math.max(d, 0));
  };
  const six = Math.round((start.x - x0) / CELL), siy = Math.round((start.y - y0) / CELL);
  const gix = Math.round((goal.x - x0) / CELL), giy = Math.round((goal.y - y0) / CELL);
  const g = new Float32Array(nx * ny).fill(Infinity), par = new Int32Array(nx * ny).fill(-1), done = new Uint8Array(nx * ny);
  const heap = new Heap();
  const sI = six + siy * nx;
  g[sI] = 0; heap.push(sI, 0);
  const blocked = (ix: number, iy: number) => ix < 0 || iy < 0 || ix >= nx || iy >= ny || clearance(ix, iy) < R;
  while (heap.size) {
    const cur = heap.pop();
    if (done[cur]) continue;
    done[cur] = 1;
    const ix = cur % nx, iy = (cur - ix) / nx;
    if (ix === gix && iy === giy) {
      const out: Pt[] = [];
      for (let i = cur; i >= 0; i = par[i]) out.push({ x: cx(i % nx), y: cy(Math.floor(i / nx)) });
      return out.reverse();
    }
    for (let k = 0; k < 8; k++) {
      const nix = ix + DX[k], niy = iy + DY[k];
      if (blocked(nix, niy)) continue;
      if (DX[k] !== 0 && DY[k] !== 0 && (blocked(ix + DX[k], iy) || blocked(ix, iy + DY[k]))) continue;
      const nI = nix + niy * nx;
      const c = clearance(nix, niy);
      const ng = g[cur] + (DX[k] && DY[k] ? CELL * Math.SQRT2 : CELL) * (1 + (c < 70 ? (70 - c) / 28 : 0));
      if (ng < g[nI]) { g[nI] = ng; par[nI] = cur; heap.push(nI, ng + Math.hypot(nix - gix, niy - giy) * CELL); }
    }
  }
  return null;
}

function resample(poly: Pt[], step: number): { p: Pt; t: number; s: number }[] {
  const out: { p: Pt; t: number; s: number }[] = [];
  let acc = 0, next = 0;
  for (let i = 0; i + 1 < poly.length; i++) {
    const a = poly[i], b = poly[i + 1], l = dist(a, b);
    while (next <= acc + l) { const f = l ? (next - acc) / l : 0; out.push({ p: { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }, t: 0, s: next }); next += step; }
    acc += l;
  }
  out.push({ p: poly[poly.length - 1], t: 0, s: acc });
  // heading from a window of +-12 cm
  const W = Math.ceil(12 / step);
  out.forEach((o, i) => {
    const a = out[Math.max(0, i - W)].p, b = out[Math.min(out.length - 1, i + W)].p;
    o.t = Math.atan2(b.y - a.y, b.x - a.x);
  });
  return out;
}

const requiredWidth = (s: Scenario) => round1(s.chair.width + 2 * s.chair.margin);

function describe(kind: ObstructionKind, clear: number, req: number, ids: Obstacle[], openingId?: string): string {
  const diff = round1(Math.abs(req - clear));
  if (kind === 'doorway') {
    const o = openingId ? openingById(openingId) : undefined;
    return `Modeled wheelchair width exceeds the recorded door opening by ${diff} cm.${o ? ` (${o.label}: ${round1(clear)} cm recorded, ${req} cm modeled.)` : ''}`;
  }
  const names = ids.filter((o) => o.furnitureId).map((o) => furnitureById(o.furnitureId!)?.label.toLowerCase()).filter(Boolean);
  return `Modeled wheelchair width exceeds the available gap by ${diff} cm${names.length ? ` (${[...new Set(names)].join(' and ')})` : ''}.`;
}

function findPinches(s: Scenario, world: World, ghost: { p: Pt; t: number; s: number }[]): { obs: Obstruction; first: number }[] {
  const req = requiredWidth(s);
  const hit: boolean[] = ghost.map((g) => world.hits(chairObb(s.chair, g.p.x, g.p.y, g.t), true).length > 0);
  const clusters: { a: number; b: number }[] = [];
  const merge = Math.ceil(30 / 2.5);
  for (let i = 0; i < hit.length; i++) {
    if (!hit[i]) continue;
    const last = clusters[clusters.length - 1];
    if (last && i - last.b <= merge) last.b = i; else clusters.push({ a: i, b: i });
  }
  const out: { obs: Obstruction; first: number }[] = [];
  const stepH = stepHeightOf(s);
  clusters.forEach((c, ci) => {
    // every obstacle the chair touches anywhere inside the cluster
    const touched = new Map<string, Obstacle>();
    for (let i = c.a; i <= c.b; i++) for (const o of world.hits(chairObb(s.chair, ghost[i].p.x, ghost[i].p.y, ghost[i].t))) touched.set(o.id, o);
    const mid = ghost[Math.floor((c.a + c.b) / 2)];
    const step = [...touched.values()].find((o) => o.kind === 'step');
    if (step) {
      const r = step.rect;
      const a = { x: r.cx - r.hw, y: mid.p.y - 25 }, b = { x: r.cx - r.hw, y: mid.p.y + 25 };
      out.push({ first: c.a, obs: { id: `ob-step-${ci}`, kind: 'step', at: { x: r.cx - r.hw, y: mid.p.y }, a, b, clearCm: s.chair.maxThreshold, requiredCm: stepH, shortfallCm: round1(stepH - s.chair.maxThreshold), obstacleIds: [step.id], furnitureIds: [], openingId: undefined, permanent: true,
        message: `The front step is ${stepH} cm high. The recorded maximum threshold for this scenario is ${s.chair.maxThreshold} cm.` } });
      return;
    }
    // pinch pair: two nearby obstacles whose facing gap crosses the path and is narrower than the chair needs
    const near = world.near(mid.p.x - 110, mid.p.y - 110, mid.p.x + 110, mid.p.y + 110);
    const tx = Math.cos(mid.t), ty = Math.sin(mid.t);
    let best: { d: number; a: Pt; b: Pt; o1: Obstacle; o2: Obstacle } | null = null;
    for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
      const g = rectGap(near[i].rect, near[j].rect);
      if (g.d <= 0 || g.d >= req) continue;
      const sx = g.b.x - g.a.x, sy = g.b.y - g.a.y, sl = Math.hypot(sx, sy) || 1;
      if (Math.abs((sx * tx + sy * ty) / sl) > 0.55) continue;            // gap must cut across the direction of travel
      const m = { x: (g.a.x + g.b.x) / 2, y: (g.a.y + g.b.y) / 2 };
      if (dist(m, mid.p) > 70) continue;
      if (!touched.has(near[i].id) && !touched.has(near[j].id)) continue;
      if (!best || g.d < best.d) best = { d: g.d, a: g.a, b: g.b, o1: near[i], o2: near[j] };
    }
    if (!best) return;                                                     // curve clipping, not a width pinch
    const wallPair = best.o1.kind === 'wall' && best.o2.kind === 'wall';
    const openingId = best.o1.openingId && best.o1.openingId === best.o2.openingId ? best.o1.openingId : (wallPair ? best.o1.openingId ?? best.o2.openingId : undefined);
    const kind: ObstructionKind = wallPair && openingId ? 'doorway' : 'furniture-gap';
    const furnitureIds = [best.o1, best.o2].map((o) => o.furnitureId).filter((x): x is string => Boolean(x));
    out.push({ first: c.a, obs: {
      id: `ob-${kind}-${openingId ?? furnitureIds.join('+')}-${ci}`, kind, at: { x: (best.a.x + best.b.x) / 2, y: (best.a.y + best.b.y) / 2 }, a: best.a, b: best.b,
      clearCm: round1(best.d), requiredCm: req, shortfallCm: round1(req - best.d), obstacleIds: [best.o1.id, best.o2.id], furnitureIds, openingId, permanent: kind === 'doorway',
      message: describe(kind, best.d, req, [best.o1, best.o2], openingId),
    } });
  });
  return out;
}

function turnCheck(s: Scenario, world: World, p: Pt): { dia: number; ok: boolean; need: number } {
  const need = round1(2 * Math.hypot(s.chair.length / 2 + s.chair.margin, s.chair.width / 2 + s.chair.margin));
  let ok = true;
  for (let i = 0; i < 16 && ok; i++) if (world.hits(chairObb(s.chair, p.x, p.y, (i * Math.PI) / 8), true).length) ok = false;
  let d = 150;
  for (const o of world.near(p.x - 150, p.y - 150, p.x + 150, p.y + 150)) d = Math.min(d, pointRectDist(p, o.rect));
  return { dia: round1(2 * Math.max(d, 0)), ok, need };
}

/** Poses for a route in a layout. Shared by the planner and by results that cannot be planned (missing or unsupported equipment). */
export function routeEnds(id: RouteId, layout: Scenario['layout'], assumptions: Scenario['assumptions'], house: House = HOUSE): { from: Pose; to: Pose } {
  const def = house.routes.find((r) => r.id === id) ?? house.routes[0];
  return { from: anchorPose(def.from, layout, assumptions, house), to: anchorPose(def.to, layout, assumptions, house) };
}

/** A result for a journey that cannot be calculated, stated plainly. Never a success, never a guess. */
export function blockedRoute(id: RouteId, layout: Scenario['layout'], assumptions: Scenario['assumptions'], why: 'missing' | 'unsupported', message: string, house: House = HOUSE): RouteResult {
  const { from, to } = routeEnds(id, layout, assumptions, house);
  return { routeId: id, from, to, status: why === 'missing' ? 'measurement' : 'unsupported', label: why === 'missing' ? 'Missing measurements' : 'Unsupported movement', reviewNeeded: false,
    path: [], stopIndex: 0, obstructions: [], turnAtGoalCm: null, turnNeededCm: 0, notes: [message], lengthCm: 0 };
}

/** Re-check a found path by sweeping the chair footprint: a change of heading is a rotation in place, then a straight run (<= 2 cm / <= 4 degree steps). */
function sweepClear(s: Scenario, world: World, keys: PathKey[]): boolean {
  // Straight runs are checked with the footprint shrunk by the planner's lateral pose resolution (2.6 cm): keys are only validated at their poses.
  const free = (x: number, y: number, h: number, tol = 0) => { const o = chairObb(s.chair, x, y, h); return world.hits({ ...o, hw: o.hw - tol, hh: o.hh - tol }, true).length === 0; };
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1], b = keys[i];
    const dh = wrapPi(b.h - a.h);
    if (Math.abs(dh) > 1e-6) { const n = Math.ceil(Math.abs(dh) / (Math.PI / 45)); for (let k = 1; k < n; k++) if (!free(a.x, a.y, a.h + (dh * k) / n)) { return false; } }
    const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / 2));
    for (let k = 1; k < n; k++) { const t = k / n; if (!free(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, b.h, 2 * SUB + 0.1)) { return false; } }
  }
  return true;
}

/** Plan one journey. `quick` uses a 10 cm grid: a faster, coarser screen that is never shown to the user as a result. */
export function planRoute(id: RouteId, s: Scenario, house?: House, opts?: { quick?: boolean }): RouteResult {
  const [c0, s0] = [CELL, SUB];
  if (opts?.quick) { CELL = 10; SUB = 2.5; }
  try { return planRouteImpl(id, s, house); } finally { CELL = c0; SUB = s0; }
}

function planRouteImpl(id: RouteId, s: Scenario, house?: House): RouteResult {
  if (house) setActiveHouse(house);
  const { from, to } = routeEnds(id, s.layout, s.assumptions);
  const world = buildWorld(s), grid = gridOf();
  const base = { routeId: id, from, to, turnAtGoalCm: null as number | null, turnNeededCm: round1(2 * Math.hypot(s.chair.length / 2 + s.chair.margin, s.chair.width / 2 + s.chair.margin)) };

  const plan = astar(s, world, from, to, grid);
  if (plan.found) {
    const { keys, length } = pathTo(plan, plan.goalIdx);
    const end = keys[keys.length - 1];
    const notes = ['A modeled route exists for the recorded dimensions. This is a geometric result, not a statement about safety or ability.'];
    if (!sweepClear(s, world, keys))
      return { ...base, status: 'review', label: 'Calculation requires review', reviewNeeded: true, path: keys, stopIndex: keys.length - 1, obstructions: [], turnAtGoalCm: null, notes: ['A route was found, but a finer check of the chair sweeping between steps found contact. This calculation needs review before it is relied on.'], lengthCm: round1(length) };
    if (HOUSE.partial) {
      return { ...base, status: 'available', label: 'No obstruction found in this model', reviewNeeded: false, path: keys, stopIndex: keys.length - 1, obstructions: [], turnAtGoalCm: null, notes: [...notes, 'This is a partial model. Room sizes were not recorded, so turning space at the destination was not evaluated.'], lengthCm: round1(length) };
    }
    const t = turnCheck(s, world, end);
    if (!t.ok) {
      notes.push(`A full turn at the destination did not fit: ${t.dia} cm free, ${t.need} cm modeled. Please measure this space.`);
      return { ...base, status: 'measurement', label: 'Missing measurements', reviewNeeded: false, path: keys, stopIndex: keys.length - 1, obstructions: [], turnAtGoalCm: t.dia, notes, lengthCm: round1(length) };
    }
    return { ...base, status: 'available', label: 'No obstruction found in this model', reviewNeeded: false, path: keys, stopIndex: keys.length - 1, obstructions: [], turnAtGoalCm: t.dia, notes, lengthCm: round1(length) };
  }

  // No modeled route. Find the intended path and where the chair stops on it.
  const startFree = plan.reach.length > 0;
  const fail = (kind: ObstructionKind, message: string): RouteResult => ({
    ...base, status: 'obstructed', label: 'Modeled obstruction', reviewNeeded: false, path: [{ x: from.x, y: from.y, h: from.h, s: 0, move: 'fwd' }], stopIndex: 0,
    obstructions: [{ id: `ob-${kind}`, kind, at: { x: from.x, y: from.y }, a: from, b: from, clearCm: 0, requiredCm: requiredWidth(s), shortfallCm: requiredWidth(s), obstacleIds: [], furnitureIds: [], permanent: false, message }],
    notes: [message], lengthCm: 0,
  });
  if (!startFree) {
    const hits = world.hits(chairObb(s.chair, from.x, from.y, from.h));
    return fail('start', `The starting position overlaps ${hits.map((h) => furnitureById(h.furnitureId ?? '')?.label.toLowerCase() ?? 'a wall').join(' and ') || 'an obstacle'}.`);
  }
  const gp = ghostPath(s, world, from, to, grid);
  if (!gp) return { ...fail('unreachable', 'No opening between the start and the destination is modeled as wide enough for any path.'), status: 'noroute', label: 'No modeled route found', obstructions: [] };
  const ghost = resample(gp, 2.5);
  const pinches = findPinches(s, world, ghost);

  // furthest reachable state along the intended path
  const prog = new Int32Array(grid.nx * grid.ny).fill(-1);
  ghost.forEach((g, i) => {
    const ix0 = Math.round((g.p.x - grid.x0) / CELL), iy0 = Math.round((g.p.y - grid.y0) / CELL);
    for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) {
      const ix = ix0 + a, iy = iy0 + b;
      if (ix < 0 || iy < 0 || ix >= grid.nx || iy >= grid.ny || Math.hypot(a, b) > 5) continue;
      if (prog[ix + iy * grid.nx] < i) prog[ix + iy * grid.nx] = i;
    }
  });
  const limit = pinches.length ? pinches[0].first : ghost.length;
  let bestIdx = plan.reach[0].idx, bestP = -1, bestD = Infinity;
  for (const r of plan.reach) {
    const p = prog[r.ix + r.iy * grid.nx];
    if (p < 0 || p >= limit) continue;
    const gx = ghost[p].p, d = dist({ x: grid.x0 + r.ix * CELL, y: grid.y0 + r.iy * CELL }, gx);
    if (p > bestP || (p === bestP && d < bestD)) { bestP = p; bestD = d; bestIdx = r.idx; }
  }
  const { keys, length } = pathTo(plan, bestIdx);

  let obstructions = pinches.map((p) => p.obs);
  const notes: string[] = [];
  if (!obstructions.length) {
    const end = keys[keys.length - 1];
    const t = turnCheck(s, world, end);
    if (HOUSE.partial) return { ...base, status: 'review', label: 'Calculation requires review', reviewNeeded: true, path: keys, stopIndex: keys.length - 1, obstructions: [], turnAtGoalCm: null, notes: ['No clear route was found, but the cause is not a recorded measurement. This partial model needs review.'], lengthCm: round1(length) };
    obstructions = [{ id: 'ob-turning', kind: 'turning', at: { x: end.x, y: end.y }, a: end, b: end, clearCm: t.dia, requiredCm: t.need, shortfallCm: round1(Math.max(0, t.need - t.dia)), obstacleIds: [], furnitureIds: [], permanent: false,
      message: `The modeled chair cannot make the manoeuvre needed near here: ${t.dia} cm free, ${t.need} cm modeled for a full turn.` }];
  }
  // destination collision, when the pinch did not already explain it
  const goalHits = world.hits(chairObb(s.chair, to.x, to.y, to.h));
  if (goalHits.length && !obstructions.some((o) => o.furnitureIds.some((f) => goalHits.some((h) => h.furnitureId === f)))) {
    const names = goalHits.map((h) => (h.furnitureId ? furnitureById(h.furnitureId)?.label.toLowerCase() : 'a wall')).join(' and ');
    obstructions.push({ id: 'ob-destination', kind: 'destination', at: { x: to.x, y: to.y }, a: to, b: to, clearCm: 0, requiredCm: requiredWidth(s), shortfallCm: requiredWidth(s), obstacleIds: goalHits.map((h) => h.id), furnitureIds: goalHits.map((h) => h.furnitureId).filter((x): x is string => Boolean(x)), permanent: false, message: `The destination position overlaps ${names}.` });
  }
  const permanent = obstructions.some((o) => o.permanent);
  notes.push('The modeled chair stops before the first obstruction. Moving the chair through it is not shown.');
  if (permanent) notes.push('An architectural measurement is involved. It stays until the measured geometry changes, and any change is a hypothetical scenario for professional review.');
  return { ...base, status: 'obstructed', label: 'Modeled obstruction', reviewNeeded: permanent, path: keys, stopIndex: keys.length - 1, obstructions, notes, lengthCm: round1(length) };
}

export function planAll(s: Scenario, house?: House): Record<RouteId, RouteResult> {
  if (house) setActiveHouse(house);
  return Object.fromEntries(ROUTES.map((r) => [r.id, planRoute(r.id, s)])) as Record<RouteId, RouteResult>;
}

export { roomById, effectiveOpeningWidth };

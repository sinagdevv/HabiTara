import type { Assumptions, Layout, Rect, Structural, Wheelchair, House } from './types';
import { aabb, footprint, rectGap, rad, type AABB } from './geometry';
import { HOUSE, effectiveLayout, effectiveOpeningWidth, isVisible } from './house';

export type ObstacleKind = 'wall' | 'furniture' | 'step';
export interface Obstacle { id: string; kind: ObstacleKind; rect: Rect; box: AABB; openingId?: string; furnitureId?: string; stamp: number; ux: number; uy: number }

export interface Obb { cx: number; cy: number; hw: number; hh: number; ux: number; uy: number }

/** Fast oriented-box overlap (separating axes). Touching is not overlap. */
export function obbOverlap(a: Obb, b: { cx: number; cy: number; hw: number; hh: number; ux: number; uy: number }): boolean {
  const dx = b.cx - a.cx, dy = b.cy - a.cy;
  const avx = -a.uy, avy = a.ux, bvx = -b.uy, bvy = b.ux;
  const axes: [number, number][] = [[a.ux, a.uy], [avx, avy], [b.ux, b.uy], [bvx, bvy]];
  for (const [lx, ly] of axes) {
    const ra = a.hw * Math.abs(a.ux * lx + a.uy * ly) + a.hh * Math.abs(avx * lx + avy * ly);
    const rb = b.hw * Math.abs(b.ux * lx + b.uy * ly) + b.hh * Math.abs(bvx * lx + bvy * ly);
    if (Math.abs(dx * lx + dy * ly) >= ra + rb - 1e-4) return false;
  }
  return true;
}

const CELL = 40;
const key = (ix: number, iy: number) => (ix + 200) * 1000 + (iy + 200);

export class World {
  obstacles: Obstacle[] = [];
  private grid = new Map<number, Obstacle[]>();
  private stamp = 0;

  add(o: Omit<Obstacle, 'box' | 'stamp' | 'ux' | 'uy'>) {
    const ob: Obstacle = { ...o, box: aabb(o.rect), stamp: 0, ux: Math.cos(o.rect.rot), uy: Math.sin(o.rect.rot) };
    this.obstacles.push(ob);
    for (let ix = Math.floor(ob.box.x0 / CELL); ix <= Math.floor(ob.box.x1 / CELL); ix++)
      for (let iy = Math.floor(ob.box.y0 / CELL); iy <= Math.floor(ob.box.y1 / CELL); iy++) {
        const k = key(ix, iy);
        const list = this.grid.get(k);
        if (list) list.push(ob); else this.grid.set(k, [ob]);
      }
  }

  near(x0: number, y0: number, x1: number, y1: number): Obstacle[] {
    const out: Obstacle[] = [];
    const s = ++this.stamp;
    for (let ix = Math.floor(x0 / CELL); ix <= Math.floor(x1 / CELL); ix++)
      for (let iy = Math.floor(y0 / CELL); iy <= Math.floor(y1 / CELL); iy++) {
        const list = this.grid.get(key(ix, iy));
        if (!list) continue;
        for (const o of list) if (o.stamp !== s && o.box.x1 > x0 && o.box.x0 < x1 && o.box.y1 > y0 && o.box.y0 < y1) { o.stamp = s; out.push(o); }
      }
    return out;
  }

  /** Chair obstacles overlapping an oriented box (empty array = free). */
  hits(b: Obb, firstOnly = false): Obstacle[] {
    const ex = Math.abs(b.ux) * b.hw + Math.abs(b.uy) * b.hh, ey = Math.abs(b.uy) * b.hw + Math.abs(b.ux) * b.hh;
    const out: Obstacle[] = [];
    for (const o of this.near(b.cx - ex, b.cy - ey, b.cx + ex, b.cy + ey)) {
      if (obbOverlap(b, { cx: o.rect.cx, cy: o.rect.cy, hw: o.rect.hw, hh: o.rect.hh, ux: o.ux, uy: o.uy })) { out.push(o); if (firstOnly) break; }
    }
    return out;
  }

  byId(id: string) { return this.obstacles.find((o) => o.id === id); }
}

export interface Scenario { layout: Layout; structural: Structural; assumptions: Assumptions; chair: Wheelchair }

export function chairObb(chair: Wheelchair, x: number, y: number, h: number): Obb {
  return { cx: x, cy: y, hw: chair.length / 2 + chair.margin, hh: chair.width / 2 + chair.margin, ux: Math.cos(h), uy: Math.sin(h) };
}

export function stepHeightOf(s: Scenario, house: House = HOUSE): number { return s.structural.stepHeight ?? house.step?.height ?? 0; }

/** Everything the wheelchair can collide with, built from the one canonical model + the current scenario. */
export function buildWorld(s: Scenario, house: House = HOUSE): World {
  const w = new World();
  for (const wall of house.walls) {
    const dx = wall.b.x - wall.a.x, dy = wall.b.y - wall.a.y, len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len, rot = Math.atan2(dy, dx);
    const gaps = house.openings
      .filter((o) => o.wallId === wall.id && o.kind !== 'window')
      .map((o) => ({ o, from: o.at - effectiveOpeningWidth(o, s.structural) / 2, to: o.at + effectiveOpeningWidth(o, s.structural) / 2 }))
      .sort((p, q) => p.from - q.from);
    let cursor = -wall.t / 2;                                   // extend ends by half thickness so corners close
    const pieces: { from: number; to: number; open?: string }[] = [];
    gaps.forEach((g, i) => {
      pieces.push({ from: cursor, to: g.from, open: i > 0 ? gaps[i - 1].o.id : undefined });
      cursor = g.to;
    });
    pieces.push({ from: cursor, to: len + wall.t / 2, open: gaps.length ? gaps[gaps.length - 1].o.id : undefined });
    pieces.forEach((p, i) => {
      if (p.to - p.from < 0.5) return;
      const mid = (p.from + p.to) / 2;
      const prevGap = i > 0 ? gaps[i - 1].o.id : undefined, nextGap = i < gaps.length ? gaps[i].o.id : undefined;
      w.add({
        id: `${wall.id}#${i}`, kind: 'wall', openingId: nextGap ?? prevGap,
        rect: { cx: wall.a.x + ux * mid, cy: wall.a.y + uy * mid, hw: (p.to - p.from) / 2, hh: wall.t / 2, rot },
      });
    });
  }
  const layout = effectiveLayout(s.layout, s.assumptions);
  for (const d of house.furniture) {
    if (!d.collide || !isVisible(d.id, s.assumptions, house)) continue;
    const p = layout[d.id] ?? d.home;
    w.add({ id: d.id, kind: 'furniture', furnitureId: d.id, rect: footprint(d.w, d.d, p) });
  }
  if (house.step && stepHeightOf(s, house) > s.chair.maxThreshold) {
    const st = house.step;
    w.add({ id: st.id, kind: 'step', rect: { cx: st.x + st.w / 2, cy: st.y + st.d / 2, hw: st.w / 2, hh: st.d / 2, rot: 0 } });
  }
  return w;
}

/** Placement validation for hypothetical furniture moves (walls, other furniture, outside the house). */
export type PlacementCheck = { ok: true } | { ok: false; reason: string; with?: string };
export function checkPlacement(id: string, p: { x: number; y: number; rot: number }, layout: Layout, s: Scenario, house: House = HOUSE): PlacementCheck {
  const def = house.furniture.find((f) => f.id === id);
  if (!def) return { ok: false, reason: 'Unknown object' };
  if (!def.movable) return { ok: false, reason: `${def.label} is fixed in this home` };
  const r = footprint(def.w, def.d, p);
  const world = buildWorld({ ...s, layout: { ...layout, [id]: p } }, house);
  const rect = { cx: r.cx, cy: r.cy, hw: r.hw, hh: r.hh, ux: Math.cos(r.rot), uy: Math.sin(r.rot) };
  const box = aabb(r);
  if (!house.plates.some((f) => box.x0 >= f.x - 0.01 && box.y0 >= f.y - 0.01 && box.x1 <= f.x + f.w + 0.01 && box.y1 <= f.y + f.h + 0.01))
    return { ok: false, reason: 'That position is outside the room' };
  for (const o of world.obstacles) {
    if (o.id === id) continue;
    if (obbOverlap(rect, { cx: o.rect.cx, cy: o.rect.cy, hw: o.rect.hw, hh: o.rect.hh, ux: o.ux, uy: o.uy }))
      return o.kind === 'wall' ? { ok: false, reason: 'That position passes through a wall', with: o.id } : { ok: false, reason: `That position overlaps ${labelOf(o.furnitureId ?? o.id, house)}`, with: o.id };
  }
  return { ok: true };
}
const labelOf = (id: string, house: House) => house.furniture.find((f) => f.id === id)?.label.toLowerCase() ?? id;

export { rectGap, rad };

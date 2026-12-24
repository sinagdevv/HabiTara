import type { FurnitureDef, FurnitureKind } from './types';
import { compile, addFurniture, type PlanSpec, type PlanEdit } from './plan';
import { footprint, aabb, rectsOverlap } from './geometry';

// Furniture the editor can add, with default footprints in cm (width x depth x height). These are common sizes to start from,
// not measurements of the family's own furniture: every dimension can be edited afterwards.
export const CATALOG: { kind: FurnitureKind; label: string; w: number; d: number; h: number }[] = [
  { kind: 'bed', label: 'Bed', w: 90, d: 190, h: 55 }, { kind: 'bedside', label: 'Bedside table', w: 40, d: 40, h: 55 },
  { kind: 'wardrobe', label: 'Wardrobe', w: 100, d: 50, h: 190 }, { kind: 'cabinet', label: 'Storage cabinet', w: 80, d: 45, h: 150 },
  { kind: 'table', label: 'Table', w: 120, d: 75, h: 76 }, { kind: 'dining-set', label: 'Dining table and chairs', w: 140, d: 90, h: 76 },
  { kind: 'chair', label: 'Chair', w: 45, d: 45, h: 85 }, { kind: 'sofa', label: 'Sofa', w: 170, d: 80, h: 80 },
  { kind: 'tv-unit', label: 'TV cabinet', w: 100, d: 40, h: 52 }, { kind: 'desk', label: 'Desk', w: 110, d: 55, h: 75 },
  { kind: 'console', label: 'Console table', w: 80, d: 30, h: 78 }, { kind: 'basket', label: 'Laundry basket', w: 45, d: 35, h: 45 },
  { kind: 'plant', label: 'Potted plant', w: 35, d: 35, h: 90 }, { kind: 'fan', label: 'Electric fan', w: 40, d: 40, h: 120 },
];
export const catalogEntry = (k: FurnitureKind) => CATALOG.find((c) => c.kind === k);

/** First free spot for a new item inside a room, scanning a 10 cm grid from the room's top-left. Null when nothing fits. */
export function findSpot(plan: PlanSpec, roomId: string, w: number, d: number): { x: number; y: number; rot: 0 | 90 } | null {
  const house = compile(plan), room = house.rooms.find((r) => r.id === roomId);
  if (!room) return null;
  const walls = house.walls.map((wl) => { const dx = wl.b.x - wl.a.x, dy = wl.b.y - wl.a.y, len = Math.hypot(dx, dy); return { cx: wl.a.x + dx / 2, cy: wl.a.y + dy / 2, hw: len / 2 + wl.t / 2, hh: wl.t / 2, rot: Math.atan2(dy, dx) }; });
  for (const rot of [0, 90] as const) {
    const [fw, fd] = rot ? [d, w] : [w, d];
    for (let y = room.y + fd / 2; y <= room.y + room.h - fd / 2 + 0.01; y += 10) for (let x = room.x + fw / 2; x <= room.x + room.w - fw / 2 + 0.01; x += 10) {
      const r = footprint(w, d, { x, y, rot }), b = aabb(r);
      if (!house.plates.some((p) => b.x0 >= p.x - 0.01 && b.y0 >= p.y - 0.01 && b.x1 <= p.x + p.w + 0.01 && b.y1 <= p.y + p.h + 0.01)) continue;
      if (walls.some((wl) => rectsOverlap(r, wl))) continue;
      if (plan.furniture.some((f) => f.collide && rectsOverlap(r, footprint(f.w, f.d, f.home)))) continue;
      return { x, y, rot };
    }
  }
  return null;
}

export function newFurniture(plan: PlanSpec, kind: FurnitureKind, roomId: string): { ok: true; def: FurnitureDef } | { ok: false; reason: string } {
  const c = catalogEntry(kind); if (!c) return { ok: false, reason: 'That item is not in the list.' };
  const spot = findSpot(plan, roomId, c.w, c.d);
  if (!spot) return { ok: false, reason: `There is no free space for ${c.label.toLowerCase()} in this room.` };
  let n = 1; while (plan.furniture.some((f) => f.id === `${kind}-${n}`)) n++;
  return { ok: true, def: { id: `${kind}-${n}`, kind, label: c.label, w: c.w, d: c.d, h: c.h, movable: true, collide: true, room: roomId, home: spot } };
}

/** addFurniture plus a check that the new item does not sit on top of existing furniture or walls. */
export function addChecked(plan: PlanSpec, def: FurnitureDef): PlanEdit {
  const r = footprint(def.w, def.d, def.home), house = compile(plan);
  if (def.collide) {
    const hit = plan.furniture.find((f) => f.collide && rectsOverlap(r, footprint(f.w, f.d, f.home)));
    if (hit) return { ok: false, reason: `${def.label} would overlap ${hit.label.toLowerCase()}.` };
    if (house.walls.some((wl) => { const dx = wl.b.x - wl.a.x, dy = wl.b.y - wl.a.y; return rectsOverlap(r, { cx: wl.a.x + dx / 2, cy: wl.a.y + dy / 2, hw: Math.hypot(dx, dy) / 2 + wl.t / 2, hh: wl.t / 2, rot: Math.atan2(dy, dx) }); }))
      return { ok: false, reason: `${def.label} would pass through a wall.` };
  }
  return addFurniture(plan, def);
}

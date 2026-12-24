import { describe, it, expect } from 'vitest';
import { santosPlan, reyesPlan } from './demos';
import { compile, setRoomSize, setOpening, renameRoom, removeFurniture, addFurniture, validate, openingRange } from './plan';
import { newFurniture, addChecked, CATALOG } from './furnitureCatalog';
import { parseLength, showLength } from './measureGuide';

const ok = <T extends { ok: boolean }>(r: T) => { expect(r.ok).toBe(true); return r as Extract<T, { ok: true }>; };

describe('plan edits keep the plan valid', () => {
  it('rejects negative, zero and tiny rooms', () => {
    expect(setRoomSize(santosPlan(), 'sleeping', { w: -5 }).ok).toBe(false);
    expect(setRoomSize(santosPlan(), 'sleeping', { w: 0 }).ok).toBe(false);
    expect(setRoomSize(santosPlan(), 'bathroom', { w: 30 }).ok).toBe(false);
  });
  it('rejects a shrink that leaves furniture outside and says why', () => {
    const r = setRoomSize(santosPlan(), 'sleeping', { d: 120 });
    expect(r.ok).toBe(false); if (!r.ok) expect(r.reason).toMatch(/fit|cut off|wall|overlap/);
  });
  it('rejects shrinking a room so its door detaches', () => {
    const r = setRoomSize(reyesPlan(), 'bathroom', { w: 60 });
    expect(r.ok).toBe(false);
  });
  it('rejects a door wider than its wall and one that would overlap', () => {
    expect(setOpening(santosPlan(), 'bathroom-door', { width: 400 }).ok).toBe(false);
    expect(setOpening(santosPlan(), 'bathroom-door', { at: 500 }).ok).toBe(false);
  });
  it('widening a door changes the compiled opening width and position consistently', () => {
    const p = ok(setOpening(santosPlan(), 'bathroom-door', { width: 80 })).plan;
    expect(compile(p).openings.find((o) => o.id === 'bathroom-door')!.width).toBe(80);
    const [lo, hi] = openingRange(p, p.openings.find((o) => o.id === 'bathroom-door')!)!;
    const moved = ok(setOpening(p, 'bathroom-door', { at: lo })).plan;
    expect(compile(moved).openings.find((o) => o.id === 'bathroom-door')!.at).toBeCloseTo(lo, 1);
    expect(setOpening(p, 'bathroom-door', { at: hi + 10 }).ok).toBe(false);
  });
  it('growing a room slides its neighbours and furniture with it; original plan object is untouched', () => {
    const before = santosPlan(), after = ok(setRoomSize(before, 'sleeping', { w: 260 })).plan;
    expect(after.rooms.find((r) => r.id === 'living')!.x0).toBe(260);
    expect(before.rooms.find((r) => r.id === 'living')!.x0).toBe(240);
    expect(after.furniture.find((f) => f.id === 'sofa')!.home.x).toBe(485);
    expect(validate(after)).toEqual({ ok: true });
  });
  it('rename and remove behave; an item a journey depends on cannot be removed', () => {
    expect(ok(renameRoom(santosPlan(), 'sleeping', 'Bedroom')).plan.rooms[0].name).toBe('Bedroom');
    expect(renameRoom(santosPlan(), 'sleeping', '  ').ok).toBe(false);
    expect(removeFurniture(santosPlan(), 'bed').ok).toBe(false);
    expect(ok(removeFurniture(santosPlan(), 'plant-living')).plan.furniture.some((f) => f.id === 'plant-living')).toBe(false);
  });
  it('undo is just the previous plan object: it compiles to the earlier geometry', () => {
    const a = santosPlan(), b = ok(setOpening(a, 'bathroom-door', { width: 80 })).plan;
    expect(compile(a).openings.find((o) => o.id === 'bathroom-door')!.width).toBe(70);
    expect(compile(b).openings.find((o) => o.id === 'bathroom-door')!.width).toBe(80);
  });
});

describe('furniture catalogue', () => {
  it('adds an item at a free spot, and rejects an overlapping hand-placed one', () => {
    const p = santosPlan(), n = newFurniture(p, 'chair', 'living'); expect(n.ok).toBe(true);
    if (!n.ok) return;
    const q = ok(addFurniture(p, n.def)).plan;
    expect(q.furniture).toHaveLength(p.furniture.length + 1);
    expect(addChecked(p, { ...n.def, id: 'x', home: { x: 335, y: 180, rot: 0 } }).ok).toBe(false);
  });
  it('reports no space instead of overlapping', () => {
    let p = santosPlan(), failed = false;
    for (let i = 0; i < 40 && !failed; i++) { const n = newFurniture(p, 'bed', 'bathroom'); if (!n.ok) failed = true; else p = ok(addChecked(p, n.def)).plan; }
    expect(failed).toBe(true);
  });
  it('has sane defaults', () => { for (const c of CATALOG) expect(c.w * c.d).toBeGreaterThan(0); });
});

describe('length input', () => {
  it('parses cm and m, comma decimals, and refuses junk', () => {
    expect(parseLength('75', 'cm')).toBe(75); expect(parseLength('0,75', 'm')).toBe(75); expect(parseLength('1.2', 'm')).toBe(120);
    expect(parseLength('', 'cm')).toBeNull(); expect(parseLength('-3', 'cm')).toBeNull(); expect(parseLength('abc', 'm')).toBeNull();
    expect(showLength(75, 'm')).toBe('0.75');
  });
});

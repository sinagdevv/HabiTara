import { describe, expect, it } from 'vitest';
import { layoutLanes, type LaneItem } from './lanes';

const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
type P = ReturnType<typeof layoutLanes>['placed'][number];
const ext = (p: P, it: LaneItem): [number, number] => p.labelled ? [Math.min(p.bar[0], p.labelAt), Math.max(p.bar[1], p.labelAt + it.labelMin)] : p.bar;
const overlap = (x: [number, number], y: [number, number]) => x[0] < y[1] && y[0] < x[1];

describe('layoutLanes', () => {
  it('puts overlapping events in separate lanes', () => {
    const r = layoutLanes([{ id: 'a', a: 600, b: 660, labelMin: 100 }, { id: 'b', a: 630, b: 700, labelMin: 100 }], 3);
    expect(new Set(r.placed.map((p) => p.lane)).size).toBe(2);
  });
  it('reuses a lane when nothing overlaps, label included', () => {
    const r = layoutLanes([{ id: 'a', a: 0, b: 30, labelMin: 100 }, { id: 'b', a: 200, b: 230, labelMin: 100 }], 3);
    expect(r.placed.map((p) => p.lane)).toEqual([0, 0]);
  });
  it('drops the label before it would collide, then groups', () => {
    const items: LaneItem[] = [0, 1, 2, 3, 4].map((i) => ({ id: `x${i}`, a: 600 + i, b: 660, labelMin: 150 }));
    const r = layoutLanes(items, 2, { groupMin: 100 });
    expect(r.placed.length + r.groups.reduce((n, g) => n + g.ids.length, 0)).toBe(5);
    expect(r.groups.length).toBe(1);
    expect(r.groups[0].lane).toBe(2);
  });
  it('random schedules: no overlap in a lane (bars or labels), every item appears once, groups are disjoint', () => {
    const rand = rng(7);
    for (let n = 0; n < 300; n++) {
      const items: LaneItem[] = Array.from({ length: 1 + Math.floor(rand() * 14) }, (_, i) => { const a = Math.floor(rand() * 1380), len = 15 + Math.floor(rand() * 300); return { id: `i${i}`, a, b: Math.min(1440, a + len), labelMin: 40 + Math.floor(rand() * 260) }; });
      const maxLanes = 1 + Math.floor(rand() * 3), r = layoutLanes(items, maxLanes, { minBar: 12, groupMin: 90 });
      const byId = new Map(items.map((i) => [i.id, i]));
      for (let x = 0; x < r.placed.length; x++) for (let y = x + 1; y < r.placed.length; y++) {
        const p = r.placed[x], q = r.placed[y];
        if (p.lane === q.lane) expect(overlap(ext(p, byId.get(p.id)!), ext(q, byId.get(q.id)!))).toBe(false);
      }
      for (const p of r.placed) { expect(p.lane).toBeLessThan(maxLanes); if (p.labelled) { expect(p.labelAt).toBeGreaterThanOrEqual(0); expect(p.labelAt + byId.get(p.id)!.labelMin).toBeLessThanOrEqual(1440); } }
      const ids = [...r.placed.map((p) => p.id), ...r.groups.flatMap((g) => g.ids)];
      expect(new Set(ids).size).toBe(items.length); expect(ids.length).toBe(items.length);
      for (let x = 0; x < r.groups.length; x++) for (let y = x + 1; y < r.groups.length; y++) expect(overlap([r.groups[x].a, Math.max(r.groups[x].b, r.groups[x].a + 90)], [r.groups[y].a, Math.max(r.groups[y].b, r.groups[y].a + 90)])).toBe(false);
    }
  });
});

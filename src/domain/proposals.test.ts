import { describe, it, expect } from 'vitest';
import { searchArrangements, compareLayouts } from './proposals';
import { freshDemo, houseOf } from '@/store/model';
import { chairOf } from './equipment';

const input = (k: 'santos' | 'reyes') => { const h = freshDemo(k); return { house: houseOf(h), layout: h.layout, structural: h.structural, assumptions: h.assumptions, chair: chairOf(h.profile.equipment)! }; };

describe('Ayos search (Santos, budget 0)', () => {
  const i = input('santos');
  const r = searchArrangements(i);
  it('finds a furniture-only arrangement through the real engine', () => {
    console.log(r.note, r.candidates.map((c) => `${c.id} disp=${c.displacement} fixed=${c.fixed} remaining=${c.remaining}`));
    expect(r.candidates.length).toBeGreaterThan(0);
  });
  it('the proposal really improves the journey and introduces nothing', () => {
    const c = r.candidates[0], cmp = compareLayouts(i, c.layout);
    expect(cmp.introduced).toEqual([]);
    for (const t of r.targets) { expect(cmp.before[t].status).toBe('obstructed'); expect(cmp.after[t].status).not.toBe('obstructed'); }
  });
  it('does not change the original layout', () => { expect(i.layout['dining-set'].x).toBe(335); });
  it("is deterministic", { timeout: 120000 }, () => { expect(searchArrangements(i).candidates.map((c) => c.id)).toEqual(r.candidates.map((c) => c.id)); });
  it("a permanent doorway obstruction (Reyes) is not claimed to be fixable by moving furniture", { timeout: 120000 }, () => {
    const rr = searchArrangements(input('reyes'));
    console.log('reyes', rr.note, rr.candidates.length);
    for (const c of rr.candidates) expect(c.fixed).not.toContain('bedroom-bathroom');
  });

  it('detects a newly introduced obstruction (Reyes: sofa dragged into the living-room route)', { timeout: 120000 }, () => {
    const ri = input('reyes');
    const bad = { ...ri.layout, sofa: { x: 150, y: 150, rot: 0 } };
    const cmp = compareLayouts(ri, bad);
    console.log('introduced', cmp.introduced);
    expect(cmp.introduced.length).toBeGreaterThan(0);
  });
  it('reports no suitable arrangement honestly and never claims exhaustion', { timeout: 120000 }, () => {
    const none = searchArrangements(i, { onlyMovable: ['plant-living'], budget: 12 });
    expect(none.candidates).toEqual([]);
    expect(none.note).not.toMatch(/all possible|exhaust|every/i);
  });
});

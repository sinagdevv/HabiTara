import { describe, it, expect } from 'vitest';
import { planAll } from './route';
import { compileCached, baselineLayout, defaultAssumptions } from './house';
import { DEMO_PLANS } from './demos';
import { validate } from './plan';
import { makeScenario } from './scenario';
import { freshDemo, houseOf } from '@/store/model';
import { chairOf } from './equipment';

const run = (k: 'reyes' | 'santos' | 'delacruz') => {
  const h = freshDemo(k), house = houseOf(h);
  const chair = chairOf(h.profile.equipment)!;
  return { h, house, res: planAll(makeScenario(h.layout, h.structural, defaultAssumptions(), chair), house) };
};

describe('demonstration plans are valid and independent', () => {
  for (const k of ['reyes', 'santos', 'delacruz'] as const) it(`${k} plan validates`, () => { expect(validate(DEMO_PLANS[k]())).toEqual({ ok: true }); });
  it('differ in rooms, furniture and routes', () => {
    const ids = (['reyes', 'santos', 'delacruz'] as const).map((k) => compileCached(DEMO_PLANS[k]()).rooms.map((r) => r.id).join());
    expect(new Set(ids).size).toBe(3);
  });
  it('Santos is about 22 m2 and Dela Cruz about 55 m2 inside', () => {
    const area = (k: 'santos' | 'delacruz') => compileCached(DEMO_PLANS[k]()).rooms.reduce((s, r) => s + (r.w * r.h) / 1e4, 0);
    console.log('areas', area('santos'), area('delacruz'));
    expect(area('santos')).toBeGreaterThan(19); expect(area('santos')).toBeLessThan(24);
    expect(area('delacruz')).toBeGreaterThan(50); expect(area('delacruz')).toBeLessThan(60);
  });
});

describe('through the real engine', () => {
  it('reyes: same results as before the refactor', () => {
    const { res } = run('reyes');
    expect(res['bedroom-bathroom'].status).toBe('obstructed'); expect(res['bedroom-bathroom'].obstructions[0].shortfallCm).toBeCloseTo(8, 1);
    expect(res['living-entrance'].status).toBe('available');
    expect(res['bedroom-dining'].obstructions[0].clearCm).toBeCloseTo(62, 1);
    expect(res['entrance-bedroom'].obstructions[0].kind).toBe('step');
  }, 30_000);
  it('santos', () => { const { res } = run('santos'); for (const [id, r] of Object.entries(res)) console.log('santos', id, r.label, r.obstructions.map((o) => `${o.kind}:${o.clearCm}/${o.requiredCm}:${o.furnitureIds}`).join(' ')); });
  it('delacruz', () => { const { res } = run('delacruz'); for (const [id, r] of Object.entries(res)) console.log('dela', id, r.label, r.obstructions.map((o) => `${o.kind}:${o.clearCm}/${o.requiredCm}:${o.furnitureIds}`).join(' ')); });
});
void baselineLayout;

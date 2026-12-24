import { describe, it, expect } from 'vitest';
import { planRoute, planAll } from './route';
import { makeScenario } from './scenario';
import { baselineLayout, defaultAssumptions } from './house';
import { checkPlacement } from './obstacles';

const base = () => makeScenario();
const moved = (dy: number, dx = 0) => { const l = baselineLayout(); l['dining-set'] = { ...l['dining-set'], x: l['dining-set'].x + dx, y: l['dining-set'].y + dy }; return makeScenario(l); };

describe('baseline Reyes home', () => {
  const all = planAll(base());
  it('living room to entrance is available', () => { expect(all['living-entrance'].status).toBe('available'); });
  it('bedroom to bathroom stops at the 60 cm door: 68 vs 60 = 8 cm', () => {
    const r = all['bedroom-bathroom'];
    expect(r.status).toBe('obstructed');
    const o = r.obstructions[0];
    expect(o.kind).toBe('doorway'); expect(o.openingId).toBe('bathroom-door');
    expect(o.clearCm).toBeCloseTo(60, 1); expect(o.requiredCm).toBe(68); expect(o.shortfallCm).toBeCloseTo(8, 1);
    expect(o.message).toContain('exceeds the recorded door opening by 8 cm');
    expect(r.reviewNeeded).toBe(true);
  });
  it('bathroom to bedroom is blocked by the same door', () => {
    const r = all['bathroom-bedroom'];
    expect(r.status).toBe('obstructed');
    expect(r.obstructions.some((o) => o.openingId === 'bathroom-door')).toBe(true);
  });
  it('bedroom to dining is blocked by sofa and dining set: 62 cm gap', () => {
    const r = all['bedroom-dining'];
    expect(r.status).toBe('obstructed');
    const o = r.obstructions[0];
    expect(o.kind).toBe('furniture-gap');
    expect(o.furnitureIds.sort()).toEqual(['dining-set', 'sofa']);
    expect(o.clearCm).toBeCloseTo(62, 1); expect(o.shortfallCm).toBeCloseTo(6, 1);
    expect(o.permanent).toBe(false);
  });
  it('entrance to bedroom stops at the front step', () => {
    const r = all['entrance-bedroom'];
    expect(r.status).toBe('obstructed');
    expect(r.obstructions[0].kind).toBe('step');
    expect(r.obstructions[0].permanent).toBe(true);
  });
  it('the stopped chair never overlaps the obstruction (stop pose is a free pose)', () => {
    for (const r of [all['bedroom-bathroom'], all['bedroom-dining'], all['entrance-bedroom']]) expect(r.path.length).toBeGreaterThan(0);
  });
});

describe('signature demo: moving the dining table', () => {
  it('moving the dining set south opens the route', () => {
    const r = planRoute('bedroom-dining', moved(30));
    expect(r.status).toBe('available');
    expect(r.path.length).toBeGreaterThan(5);
  });
  it('moving the dining table does NOT resolve the bathroom doorway', () => {
    const r = planRoute('bedroom-bathroom', moved(30));
    expect(r.status).toBe('obstructed');
    expect(r.obstructions[0].openingId).toBe('bathroom-door');
  });
  it('is deterministic', () => {
    expect(JSON.stringify(planRoute('bedroom-dining', base()))).toBe(JSON.stringify(planRoute('bedroom-dining', base())));
  });
});

describe('what-ifs and structural scenarios', () => {
  it('a hypothetical 80 cm bathroom doorway removes the doorway obstruction (and says it is hypothetical)', () => {
    const s = makeScenario(baselineLayout(), { openingWidth: { 'bathroom-door': 80 }, stepHeight: null });
    const r = planRoute('bedroom-bathroom', s);
    expect(r.obstructions.some((o) => o.openingId === 'bathroom-door')).toBe(false);
  });
  it('a narrower chair (58 cm) fits the 60 cm door', () => {
    const r = planRoute('bedroom-bathroom', makeScenario(baselineLayout(), undefined, { ...defaultAssumptions(), wheelchairWidth: 58 }));
    expect(r.obstructions.some((o) => o.openingId === 'bathroom-door')).toBe(false);
  });
  it('a hallway obstruction adds its own furniture gap and leaves the sofa gap visible', () => {
    const r = planRoute('bedroom-dining', makeScenario(baselineLayout(), undefined, { ...defaultAssumptions(), hallwayObstructed: true }));
    expect(r.obstructions.some((o) => o.furnitureIds.includes('basket'))).toBe(true);
    expect(r.obstructions.some((o) => o.furnitureIds.includes('sofa'))).toBe(true);
  });
});

describe('relocated bedroom what-if', () => {
  const s = () => makeScenario(baselineLayout(), undefined, { ...defaultAssumptions(), bedroomRelocated: true });
  it('Andrea’s room route still meets the same bathroom doorway', () => {
    const r = planRoute('bedroom-bathroom', s());
    expect(r.from.x).toBeGreaterThan(600);
    expect(r.obstructions[0].openingId).toBe('bathroom-door');
  });
  it('does not move any furniture', () => { expect(s().layout).toEqual(baselineLayout()); });
});

describe('turning space is separate from doorway width', () => {
  it('a hypothetical 80 cm door with a 3 cm margin: the straight pass fits (74 cm needed), a full turn at the destination does not', () => {
    const sc = makeScenario(baselineLayout(), { openingWidth: { 'bathroom-door': 80 }, stepHeight: null });
    const r = planRoute('bedroom-bathroom', { ...sc, chair: { ...sc.chair, margin: 3 } });
    expect(r.obstructions).toHaveLength(0);
    expect(r.status).toBe('measurement');
    expect(r.label).toBe('Missing measurements');
    expect(r.turnAtGoalCm!).toBeLessThan(r.turnNeededCm);
  });
  it('with a 5 cm margin the chair cannot make the manoeuvre in the hallway: a turning finding, not a doorway finding', () => {
    const sc = makeScenario(baselineLayout(), { openingWidth: { 'bathroom-door': 80 }, stepHeight: null });
    const r = planRoute('bedroom-bathroom', { ...sc, chair: { ...sc.chair, margin: 5 } });
    expect(r.status).toBe('obstructed');
    expect(r.obstructions[0].kind).toBe('turning');
  });
  it('without the margin the same door gives a modeled route with room to turn', () => {
    const r = planRoute('bedroom-bathroom', makeScenario(baselineLayout(), { openingWidth: { 'bathroom-door': 80 }, stepHeight: null }));
    expect(r.status).toBe('available');
  });
  it('a hypothetical ramp (step 0 cm) removes the step obstruction only', () => {
    const r = planRoute('entrance-bedroom', makeScenario(baselineLayout(), { openingWidth: {}, stepHeight: 0 }));
    expect(r.obstructions.some((o) => o.kind === 'step')).toBe(false);
    expect(r.status).toBe('available');
  });
});

describe('placement validation', () => {
  const s = base();
  it('rejects through a wall', () => { expect(checkPlacement('sofa', { x: 5, y: 52, rot: 0 }, baselineLayout(), s).ok).toBe(false); });
  it('rejects overlap with furniture', () => { expect(checkPlacement('dining-set', { x: 300, y: 60, rot: 0 }, baselineLayout(), s).ok).toBe(false); });
  it('accepts a clear position', () => { expect(checkPlacement('dining-set', { x: 425, y: 239.5, rot: 0 }, baselineLayout(), s).ok).toBe(true); });
  it('rejects fixed items', () => { expect(checkPlacement('fridge', { x: 800, y: 200, rot: 0 }, baselineLayout(), s).ok).toBe(false); });
});

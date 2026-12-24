import { describe, it, expect } from 'vitest';
import { TEMPLATES, templatePlan, quickRoutePlan, type QuickRouteInput } from './templates';
import { validate } from './plan';
import { compileCached } from './house';
import { planRoute } from './route';
import { makeScenario } from './scenario';
import { baselineLayout } from './house';

const q = (o: Partial<QuickRouteInput> = {}): QuickRouteInput => ({ journey: 'bedroom-bathroom', startName: 'Bedroom', endName: 'Bathroom', passageLength: 300, passageWidth: 100, startDoorWidth: 80, endDoorWidth: 70, turn: false, furniture: [], ...o });
const run = (plan: ReturnType<typeof templatePlan>, width: number) => { const h = compileCached(plan); return planRoute('journey', makeScenario(baselineLayout(h), undefined, undefined, { width, length: 100, margin: 0, maxThreshold: 2 }), h); };

describe('templates', () => {
  for (const t of TEMPLATES) it(`${t.id} validates and uses neutral names`, () => {
    const p = templatePlan(t.id);
    expect(validate(p)).toEqual({ ok: true });
    expect(JSON.stringify(p)).not.toMatch(/Tatay|Elena|Andrea|Ramon/);
  });
});

describe('quick route', () => {
  it('refuses missing measurements instead of assuming zero or a default', () => {
    const r = quickRoutePlan(q({ passageWidth: null }));
    expect(r.ok).toBe(false); if (!r.ok) expect(r.missing).toEqual(['passageWidth']);
  });
  it('refuses a doorway wider than its passage', () => { expect(quickRoutePlan(q({ passageWidth: 70, startDoorWidth: 80 })).ok).toBe(false); });
  it('builds a partial model with illustrative end rooms and runs through the real engine', () => {
    const r = quickRoutePlan(q()); expect(r.ok).toBe(true); if (!r.ok) return;
    const h = compileCached(r.plan); expect(h.partial).toBe(true); expect(h.rooms.filter((x) => x.illustrative).length).toBe(2);
    expect(run(r.plan, 62).status).toBe('available');
    expect(run(r.plan, 78).status).toBe('obstructed');
  });
  it('supports a turn', () => { const r = quickRoutePlan(q({ turn: true, passageWidth: 150, startDoorWidth: 80 })); expect(r.ok).toBe(true); if (r.ok) expect(run(r.plan, 62).status).toBe('available'); });
  it('a movable item in the passage can block', () => {
    const r = quickRoutePlan(q({ furniture: [{ label: 'Cabinet', w: 80, d: 50, where: 'passage', movable: true }] })); expect(r.ok).toBe(true);
    if (r.ok) expect(run(r.plan, 62).status).toBe('obstructed');
  });
});

import { describe, it, expect } from 'vitest';
import { planRoute } from './route';
import { makeScenario } from './scenario';
import { compileCached, baselineLayout, defaultAssumptions } from './house';
import { reyesPlan } from './demos';
import { hypotheticalRows, summarizeWhatIf } from './whatif';

const house = compileCached(reyesPlan());
const run = (id: string, door?: number, chairW = 68) =>
  planRoute(id, makeScenario(baselineLayout(house), { openingWidth: door ? { 'bathroom-door': door } : {}, stepHeight: null }, defaultAssumptions(), { width: chairW, length: 105, margin: 0, maxThreshold: 2 }), house);

describe('what-if (Reyes signature)', () => {
  const rec = run('bedroom-bathroom');
  it('recorded: 68 cm chair vs 60 cm opening = 8 cm', () => {
    expect(rec.status).toBe('obstructed');
    expect(rec.obstructions[0].shortfallCm).toBeCloseTo(8, 1);
  });
  it('hypothetical 75 cm door updates the width comparison and removes the doorway finding', () => {
    const hyp = run('bedroom-bathroom', 75);
    expect(hyp.obstructions.some((o) => o.kind === 'doorway')).toBe(false);
    const rows = hypotheticalRows(house, { openingWidth: { 'bathroom-door': 75 }, stepHeight: null }, defaultAssumptions(), 68);
    expect(rows).toEqual([{ label: 'Bathroom door', recorded: 60, hypothetical: 75 }]);
    expect(summarizeWhatIf(rows, rec, hyp).outcome).not.toBe('same');
  });
  it('hypothetical 78 cm chair on a 75 cm door gives a new mismatch (3 cm)', () => {
    const hyp = run('bedroom-bathroom', 75, 78);
    const o = hyp.obstructions.find((x) => x.kind === 'doorway')!;
    expect(o.shortfallCm).toBeCloseTo(3, 1);
  });
  it('the result is never forced by the door alone: other journeys keep their own obstructions', () => {
    expect(run('bedroom-dining', 75).status).toBe('obstructed');
    expect(run('entrance-bedroom', 75).obstructions.some((o) => o.kind === 'step')).toBe(true);
  });
  it('recorded values are untouched by a what-if', () => { expect(house.openings.find((o) => o.id === 'bathroom-door')!.width).toBe(60); });
});

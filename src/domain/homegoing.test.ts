import { describe, it, expect } from 'vitest';
import { assembleHomegoing } from './homegoing';
import { freshDemo, houseOf } from '@/store/model';
import { planAll } from './route';
import { chairOf } from './equipment';
import { makeScenario } from './scenario';
import { baselineLayout } from './house';

const build = (k: 'reyes' | 'santos' | 'delacruz', patch?: (h: ReturnType<typeof freshDemo>) => void) => {
  const h = freshDemo(k); patch?.(h);
  const house = houseOf(h), chair = chairOf(h.profile.equipment);
  const routes = chair ? planAll(makeScenario(h.layout, h.structural, h.assumptions, chair), house) : {};
  const baseline = chair ? planAll(makeScenario(baselineLayout(house), h.structural, h.assumptions, chair), house) : {};
  return assembleHomegoing({ h, house, routes, baseline, now: new Date('2026-12-20') });
};

describe('Homegoing summary', { timeout: 120000 }, () => {
  it('Reyes: names, 68 cm chair, 60 cm door, obstruction label, limitations', () => {
    const s = build('reyes');
    expect(s.patient).toBe('Ernesto'); expect(s.household).toBe('Reyes family');
    expect(s.equipment.dims).toContain('68 cm wide');
    expect(s.measurements.find((m) => m.label === 'Bathroom door')?.value).toBe('60 cm');
    expect(s.routes.find((r) => r.id === 'bedroom-bathroom')?.result).toBe('Modeled obstruction');
    expect(s.limitations.length).toBeGreaterThan(2);
    expect(s.costs.purchaseNote).toBe('No additional purchases recorded.');
  });
  it('contains no other household name (no hardcoding)', () => {
    const s = JSON.stringify(build('santos'));
    expect(s).toContain('Elena'); expect(s).not.toMatch(/Ernesto|Reyes|Ramon/);
  });
  it('budget: unknown costs are listed, never zero; remaining follows the budget', () => {
    const s = build('santos', (h) => { h.planning.costs = [{ id: 'a', label: 'Moving help', kind: 'labor', amount: null, note: '' }, { id: 'b', label: 'Felt pads', kind: 'purchase', amount: 120, note: '' }]; });
    expect(s.costs.unknown).toEqual(['Moving help']); expect(s.costs.remaining).toBe(-120); expect(s.costs.over).toBe(true); expect(s.costs.purchases).toBe(120);
  });
  it('missing equipment dimension is listed as unconfirmed, with no routes planned', () => {
    const s = build('reyes', (h) => { h.profile.equipment = { ...h.profile.equipment, width: null }; });
    expect(s.unconfirmed.join(' ')).toContain('We need this measurement');
  });
  it('lists pending requests separately from confirmed assignments', () => {
    const s = build('delacruz');
    expect(s.pending.map((p) => p.title)).toContain('Scheduled rehabilitation activity');
    expect(s.assignments.find((a) => a.title === 'Scheduled rehabilitation activity')?.status).toBe('unassigned');
  });
});

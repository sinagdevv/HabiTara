import { describe, it, expect } from 'vitest';
import { planAll } from './route';
import { makeScenario } from './scenario';
import { baselineLayout, defaultStructural } from './house';
import { routeItems, scheduleItems, instructionItems } from './findings';
import { CAREGIVERS, CARE_TASKS, DEFAULT_ASSIGNMENTS } from './care-seed';
import { INSTRUCTIONS } from './instructions-seed';
import { compareResponse } from './teachback';
import { can, whyNot } from './permissions';

describe('review items', () => {
  const routes = planAll(makeScenario());
  const items = routeItems(routes, defaultStructural());
  it('has one item per distinct obstruction, shared across routes (the bathroom door appears once)', () => {
    const door = items.filter((i) => i.id === 'obs:doorway:bathroom-door');
    expect(door).toHaveLength(1);
    expect(door[0].routeIds.sort()).toEqual(['bathroom-bedroom', 'bedroom-bathroom']);
    expect(door[0].label).toBe('Professional review needed');
    expect(door[0].permanent).toBe(true);
  });
  it('sofa and dining set is movable furniture, not professional review', () => {
    const g = items.find((i) => i.id === 'obs:gap:dining-set+sofa')!;
    expect(g.permanent).toBe(false); expect(g.label).toBe('Modeled obstruction'); expect(g.objectIds.sort()).toEqual(['dining-set', 'sofa']);
  });
  it('moving the table removes only the furniture item; the door and step remain', () => {
    const l = baselineLayout(); l['dining-set'].y += 30;
    const after = routeItems(planAll(makeScenario(l)), defaultStructural());
    expect(after.some((i) => i.id === 'obs:gap:dining-set+sofa')).toBe(false);
    expect(after.some((i) => i.id === 'obs:doorway:bathroom-door')).toBe(true);
    expect(after.some((i) => i.id === 'obs:step:front-step')).toBe(true);
  });
  it('hypothetical changes are listed as proposals needing professional review, never as fixes', () => {
    const it2 = routeItems(planAll(makeScenario(baselineLayout(), { openingWidth: { 'bathroom-door': 80 }, stepHeight: null })), { openingWidth: { 'bathroom-door': 80 }, stepHeight: null });
    const p = it2.find((i) => i.id === 'prop:bathroom-door')!;
    expect(p.kind).toBe('proposal'); expect(p.label).toBe('Professional review needed'); expect(p.detail).toMatch(/not a recommendation/);
  });
  it('schedule and instruction items carry their own ids', () => {
    const s = scheduleItems(CARE_TASKS, CAREGIVERS, { assignments: DEFAULT_ASSIGNMENTS, transportArranged: true, unavailableAllDay: [] });
    expect(s.map((i) => i.id)).toEqual(['task:rehab:unassigned']);
    const f = INSTRUCTIONS[0], r = compareResponse(f, 'Babalik po kami sa December 30 ng 9 PM.');
    const ii = instructionItems([r], { followup: f.title });
    expect(ii[0].id).toBe('instr:followup'); expect(ii[0].label).toBe('Please confirm');
  });
  it('there is no score or percentage anywhere in an item', () => {
    for (const i of items) expect(JSON.stringify(i)).not.toMatch(/readiness|score|%/i);
  });
});

describe('role permissions', () => {
  it('families change the home and the plan; the care team reviews', () => {
    expect(can('family', 'move-furniture')).toBe(true); expect(can('clinician', 'move-furniture')).toBe(false);
    expect(can('family', 'assign-caregiver')).toBe(true); expect(can('clinician', 'assign-caregiver')).toBe(false);
    expect(can('clinician', 'add-note')).toBe(true); expect(can('family', 'add-note')).toBe(false);
    expect(can('clinician', 'mark-reviewed')).toBe(true); expect(can('family', 'mark-reviewed')).toBe(false);
    expect(can('clinician', 'request-clarification')).toBe(true); expect(can('family', 'request-clarification')).toBe(false);
    expect(whyNot('family', 'add-note')).toBeTruthy(); expect(whyNot('family', 'move-furniture')).toBeNull();
  });
});

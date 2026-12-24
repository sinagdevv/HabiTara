import { describe, expect, it } from 'vitest';
import { matrixCells, periodAvailability } from './periods';
import { findConflicts } from '@/domain/schedule';
import { CAREGIVERS, CARE_TASKS, DEFAULT_ASSIGNMENTS, type Caregiver } from '@/domain/care-seed';

const state = { assignments: {}, transportArranged: true, unavailableAllDay: [] as string[] };
const person = (windows: [number, number][], blocked: [number, number][] = []): Caregiver => ({ id: 'p', name: 'P', relation: 'x', age: 0, maxAssist: 'hands-on', note: '', color: '#000', windows: windows.map(([start, end]) => ({ start, end })), blocked: blocked.map(([start, end]) => ({ start, end })) });
const by = (c: Caregiver, s = state) => Object.fromEntries(periodAvailability(c, s).map((x) => [x.period, x]));

describe('periodAvailability', () => {
  it('shows partial availability as partial, never a whole period', () => {
    const a = by(CAREGIVERS[0]);                               // Andrea 6:30-9:30, 11:30-19:00
    expect(a.morning.avail).toBe('partial');
    expect(a.morning.fraction).toBeCloseTo(0.5);
    expect(a.morning.ranges).toEqual([[390, 570]]);
    expect(a.midday.avail).toBe('partial');
    expect(a.afternoon.avail).toBe('available');
    expect(a.evening.avail).toBe('partial');
    expect(a.overnight.avail).toBe('unavailable');
  });
  it('covers a whole period only when every minute is covered', () => {
    expect(by(person([[1080, 1320]])).evening.avail).toBe('available');
    expect(by(person([[1080, 1319]])).evening.avail).toBe('partial');
  });
  it('handles windows that cross midnight', () => {
    const n = by(person([[1320, 1800]]));                      // 10 PM to 6 AM
    expect(n.overnight.avail).toBe('available');
    expect(n.morning.avail).toBe('partial');
    expect(n.morning.ranges).toEqual([[300, 360]]);
    expect(n.evening.avail).toBe('unavailable');
  });
  it('subtracts unavailable periods', () => {
    const c = by(person([[480, 1080]], [[600, 660]]));
    expect(c.morning.avail).toBe('partial');
    expect(c.afternoon.avail).toBe('available');
    expect(by(person([[840, 1080]], [[900, 960]])).afternoon.avail).toBe('partial');
  });
  it('tells nothing recorded from unavailable all day', () => {
    expect(by(person([])).morning.avail).toBe('unknown');
    expect(by(person([[300, 1700]]), { ...state, unavailableAllDay: ['p'] }).morning.avail).toBe('unavailable');
  });
});

describe('matrixCells', () => {
  const st = { ...state, assignments: { ...DEFAULT_ASSIGNMENTS } as Record<string, string | null> };
  const conflicts = (assignments = st.assignments) => findConflicts(CARE_TASKS, CAREGIVERS, { ...st, assignments });
  it('marks confirmed responsibilities and requests without hiding availability', () => {
    const cells = matrixCells(CAREGIVERS[1], st, CARE_TASKS, {}, conflicts());
    const morning = cells.find((c) => c.period === 'morning')!;
    expect(morning.mark).toBe('confirmed');           // breakfast
    expect(morning.avail).toBe('partial');
    expect(cells.find((c) => c.period === 'midday')!.taskIds).toContain('lunch');
  });
  it('flags a scheduling conflict when the confirmed person is not available', () => {
    const asg = { ...st.assignments, rehab: 'andrea' };      // Andrea is in meetings 9:30-11:30
    const cells = matrixCells(CAREGIVERS[0], { ...st, assignments: asg }, CARE_TASKS, {}, conflicts(asg));
    expect(cells.find((c) => c.period === 'morning')!.mark).toBe('conflict');
  });
  it('a request is not a confirmation', () => {
    const cells = matrixCells(CAREGIVERS[1], { ...st, assignments: { rehab: null } }, CARE_TASKS, { rehab: { caregiverId: 'liza', status: 'requested' } }, []);
    expect(cells.find((c) => c.period === 'morning')!.mark).toBe('requested');
  });
});

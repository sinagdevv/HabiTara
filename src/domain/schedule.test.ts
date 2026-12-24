import { describe, it, expect } from 'vitest';
import { CAREGIVERS, CARE_TASKS, DEFAULT_ASSIGNMENTS } from './care-seed';
import type { CareTask } from './care-seed';
import { assign, currentTask, eligibleCaregivers, findConflicts, isAvailable, nextTask, scheduleDigest, taskStatus } from './schedule';
import type { ScheduleState } from './schedule';

const base = (): ScheduleState => ({ assignments: { ...DEFAULT_ASSIGNMENTS }, transportArranged: true, unavailableAllDay: [] });
const task = (id: string): CareTask => {
  const t = CARE_TASKS.find((x) => x.id === id);
  if (!t) throw new Error(id);
  return t;
};
const ids = (id: string, s = base()) => eligibleCaregivers(task(id), CARE_TASKS, CAREGIVERS, s).map((c) => c.id);

describe('baseline', () => {
  it('has exactly one conflict: rehab unassigned', () => {
    const c = findConflicts(CARE_TASKS, CAREGIVERS, base());
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ taskId: 'rehab', kind: 'unassigned', message: 'Assistance has not been arranged for this activity.' });
    expect(c[0].detail).toContain('Liza Reyes');
  });
  it('digest counts', () => {
    const d = scheduleDigest(CARE_TASKS, CAREGIVERS, base());
    expect(d.unresolved).toBe(1);
    expect(d.covered).toBe(6);
  });
});

describe('eligibility and assign', () => {
  it('rehab: only liza', () => expect(ids('rehab')).toEqual(['liza']));
  it('morning-assist: only andrea', () => expect(ids('morning-assist')).toEqual(['andrea']));
  it('refuses andrea and marco for rehab', () => {
    expect(assign(task('rehab'), 'andrea', CARE_TASKS, CAREGIVERS, base()).ok).toBe(false);
    expect(assign(task('rehab'), 'marco', CARE_TASKS, CAREGIVERS, base()).ok).toBe(false);
  });
  it('liza on rehab resolves everything', () => {
    const r = assign(task('rehab'), 'liza', CARE_TASKS, CAREGIVERS, base());
    expect(r.ok).toBe(true);
    if (r.ok) expect(findConflicts(CARE_TASKS, CAREGIVERS, r.state)).toEqual([]);
  });
  it('refuses liza on morning-assist (unsuitable)', () => {
    const r = assign(task('morning-assist'), 'liza', CARE_TASKS, CAREGIVERS, base());
    expect(r.ok).toBe(false);
  });
  it('unassign is always ok', () => {
    expect(assign(task('breakfast'), null, CARE_TASKS, CAREGIVERS, base()).ok).toBe(true);
  });
});

describe('what-if', () => {
  const s: ScheduleState = { ...base(), unavailableAllDay: ['andrea'] };
  it('flags andrea tasks as unavailable, never auto-assigns', () => {
    const c = findConflicts(CARE_TASKS, CAREGIVERS, s);
    expect(c.filter((x) => x.kind === 'unavailable').map((x) => [x.taskId, x.caregiverId])).toEqual([
      ['morning-assist', 'andrea'],
      ['followup', 'andrea'],
    ]);
    expect(c.some((x) => x.taskId === 'rehab' && x.kind === 'unassigned')).toBe(true);
    expect(c.some((x) => x.taskId === 'morning-assist' && x.kind === 'unassigned')).toBe(false);
    expect(s.assignments.rehab).toBeNull();
  });
  it('eligible lists exclude andrea', () => {
    for (const t of CARE_TASKS) expect(ids(t.id, s)).not.toContain('andrea');
  });
  it('transport not arranged', () => {
    const c = findConflicts(CARE_TASKS, CAREGIVERS, { ...base(), transportArranged: false });
    expect(c.filter((x) => x.kind === 'transport').map((x) => x.taskId)).toEqual(['followup']);
  });
});

describe('double booking', () => {
  it('detects overlapping assignments', () => {
    const mk = (id: string, start: number): CareTask => ({ ...task('rehab'), id, start, duration: 60 });
    const tasks = [mk('a', 600), mk('b', 630)];
    const s: ScheduleState = { assignments: { a: 'andrea', b: 'andrea' }, transportArranged: true, unavailableAllDay: [] };
    const c = findConflicts(tasks, CAREGIVERS.filter((x) => x.id === 'andrea').map((x) => ({ ...x, windows: [{ start: 0, end: 1440 }] })), s);
    expect(c.map((x) => x.kind)).toEqual(['double-booked', 'double-booked']);
    expect(c[0].message).toBe('Andrea Reyes is assigned to two activities that overlap.');
  });
});

describe('isAvailable', () => {
  const andrea = CAREGIVERS[0];
  it('end exclusive and gaps', () => {
    expect(isAvailable(andrea, base(), 390, 570)).toBe(true); // 6:30–9:30
    expect(isAvailable(andrea, base(), 390, 571)).toBe(false);
    expect(isAvailable(andrea, base(), 540, 720)).toBe(false); // straddles the gap
    expect(isAvailable(andrea, base(), 570, 600)).toBe(false);
  });
});

describe('time lookups', () => {
  it('current and next', () => {
    expect(currentTask(CARE_TASKS, 450)?.id).toBe('morning-assist');
    expect(currentTask(CARE_TASKS, 540)).toBeNull();
    expect(nextTask(CARE_TASKS, 540)?.id).toBe('rehab');
    expect(currentTask(CARE_TASKS, 630)?.id).toBe('rehab');
    expect(nextTask(CARE_TASKS, 630)?.id).toBe('lunch');
  });
  it('status', () => {
    const c = findConflicts(CARE_TASKS, CAREGIVERS, base());
    expect(taskStatus(task('rehab'), c)).toBe('unresolved');
    expect(taskStatus(task('lunch'), c)).toBe('covered');
    expect(taskStatus({ ...task('lunch'), assist: 'none' }, c)).toBe('not-needed');
  });
});

describe('determinism', () => {
  it('same input, same output', () => {
    expect(findConflicts(CARE_TASKS, CAREGIVERS, base())).toEqual(findConflicts(CARE_TASKS, CAREGIVERS, base()));
  });
});

// ---- V3: custom households, midnight crossing, request states, journeys
import { assignmentState, minuteAt, offsetOf, overlappingAssignments, segments, spanOverlap, tasksAt } from './schedule';
import type { Caregiver } from './care-seed';

const cg = (id: string, windows: [number, number][], maxAssist: Caregiver['maxAssist'] = 'hands-on', blocked: [number, number][] = []): Caregiver =>
  ({ id, name: `${id} X`, relation: 'Family', age: 30, maxAssist, windows: windows.map(([start, end]) => ({ start, end })), blocked: blocked.map(([start, end]) => ({ start, end })), note: '', color: '#000' });
const tk = (id: string, start: number, duration: number, assist: CareTask['assist'] = 'standby', extra: Partial<CareTask> = {}): CareTask =>
  ({ id, title: id, start, duration, place: 'living', assist, transport: false, ref: '', refLabel: '', detail: '', ...extra });
const st = (assignments: Record<string, string | null> = {}): ScheduleState => ({ assignments, transportArranged: true, unavailableAllDay: [] });

describe('midnight crossing', () => {
  const night = tk('night', 23 * 60, 7 * 60);                       // 23:00 to 06:00
  it('overlap works across midnight', () => {
    expect(spanOverlap(23 * 60, 30 * 60, 1 * 60, 2 * 60)).toBe(true);
    expect(spanOverlap(23 * 60, 30 * 60, 7 * 60, 8 * 60)).toBe(false);
  });
  it('an overnight window covers an overnight task, a daytime window does not', () => {
    expect(isAvailable(cg('a', [[22 * 60, 31 * 60]]), st(), night.start, night.start + night.duration)).toBe(true);
    expect(isAvailable(cg('b', [[8 * 60, 20 * 60]]), st(), night.start, night.start + night.duration)).toBe(false);
  });
  it('the task is current after midnight', () => { expect(tasksAt([night], 2 * 60)).toHaveLength(1); expect(tasksAt([night], 12 * 60)).toHaveLength(0); });
  it('segments wrap inside a day that starts at 08:00', () => {
    expect(segments(23 * 60, 30 * 60, 8 * 60)).toEqual([[15 * 60, 22 * 60]]);
    expect(segments(6 * 60, 9 * 60, 8 * 60)).toEqual([[22 * 60, 24 * 60], [0, 60]]);
    expect(minuteAt(offsetOf(5 * 60, 8 * 60), 8 * 60)).toBe(5 * 60);
  });
});

describe('conflicts for a custom household', () => {
  const people = [cg('joy', [[8 * 60, 22 * 60]], 'hands-on', [[15 * 60, 17 * 60]]), cg('lita', [[8 * 60, 20 * 60]], 'standby')];
  it('no caregiver assigned', () => { expect(findConflicts([tk('x', 9 * 60, 60)], people, st()).map((c) => c.kind)).toEqual(['unassigned']); });
  it('a blocked period makes a person unavailable', () => {
    expect(isAvailable(people[0], st(), 15 * 60, 16 * 60)).toBe(false);
    expect(findConflicts([tk('x', 15 * 60, 60)], people, st({ x: 'joy' })).map((c) => c.kind)).toContain('unavailable');
  });
  it('overlapping confirmed assignments are flagged', () => {
    const t = [tk('a', 19 * 60, 60), tk('b', 19 * 60 + 30, 60)];
    expect(overlappingAssignments(t, { a: 'joy', b: 'joy' })).toHaveLength(1);
    expect(findConflicts(t, people, st({ a: 'joy', b: 'joy' })).filter((c) => c.kind === 'double-booked')).toHaveLength(2);
  });
  it('requested is pending, never confirmed; declined stays unresolved', () => {
    const t = [tk('x', 9 * 60, 60)];
    const req = { x: { caregiverId: 'lita', status: 'requested' as const } };
    expect(assignmentState('x', {}, req)).toBe('requested');
    expect(findConflicts(t, people, st(), { requests: req }).map((c) => c.kind)).toEqual(['unassigned', 'requested']);
    expect(findConflicts(t, people, st(), { requests: { x: { ...req.x, status: 'declined' } } }).map((c) => c.kind)).toEqual(['unassigned', 'declined']);
    expect(assignmentState('x', {}, { x: { ...req.x, status: 'cancelled' } })).toBe('cancelled');
    expect(assignmentState('x', { x: 'lita' }, req)).toBe('confirmed');
  });
  it('a missing responsible person is flagged', () => { expect(findConflicts([tk('x', 9 * 60, 60)], people, st({ x: 'gone' })).map((c) => c.kind)).toEqual(['no-responsible']); });
  it('a linked journey with an obstruction is flagged', () => {
    expect(findConflicts([tk('x', 9 * 60, 60, 'none', { linkedRoute: 'bed-bathroom' })], people, st(), { blockedRoutes: { 'bed-bathroom': 'Bed to bathroom' } }).map((c) => c.kind)).toEqual(['journey']);
  });
  it('changing availability recalculates eligibility and conflicts', () => {
    const t = [tk('x', 9 * 60, 60)];
    expect(eligibleCaregivers(t[0], t, people, st()).map((c) => c.id)).toEqual(['joy', 'lita']);
    const moved = [cg('joy', [[13 * 60, 22 * 60]], 'hands-on'), people[1]];
    expect(eligibleCaregivers(t[0], t, moved, st()).map((c) => c.id)).toEqual(['lita']);
    expect(findConflicts(t, moved, st({ x: 'joy' })).map((c) => c.kind)).toEqual(['unavailable']);
  });
  it('editing an activity changes its conflicts', () => {
    expect(findConflicts([tk('x', 9 * 60, 60)], people, st({ x: 'lita' }))).toEqual([]);
    expect(findConflicts([tk('x', 9 * 60, 60, 'hands-on')], people, st({ x: 'lita' })).map((c) => c.kind)).toEqual(['unsuitable']);
  });
});

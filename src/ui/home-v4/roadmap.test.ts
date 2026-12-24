import { describe, it, expect } from 'vitest';
import { prepStates, currentStep, type PrepInput } from './roadmap';

const done: PrepInput = { profileGaps: [], equipmentMissing: false, setupComplete: true, rooms: 5, illustrativeRooms: 0, routes: { total: 4, checked: 4, obstructed: 0, needsMeasure: 0, rehearsed: 4 }, tasks: 6, needSomeone: 0, otherConflicts: 0, review: { total: 0, open: 0, shared: false }, reminders: { total: 3, unconfirmed: 0 } };
const with_ = (o: Partial<PrepInput>): PrepInput => ({ ...done, ...o });

describe('preparation roadmap states', () => {
  it('reminders step: none yet, some unconfirmed, all recorded', () => {
    expect(prepStates(with_({ reminders: { total: 0, unconfirmed: 0 } })).care).toBe('not-started');
    expect(prepStates(with_({ reminders: { total: 2, unconfirmed: 1 } })).care).toBe('in-progress');
    expect(prepStates(with_({ reminders: undefined })).care).toBe('not-started');
  });
  it('everything finished: all reviewed, no current step', () => {
    const s = prepStates(done); expect(Object.values(s).every((x) => x === 'reviewed')).toBe(true); expect(currentStep(s)).toBeNull();
  });
  it('profile: gaps in size need information, a blank profile has not started', () => {
    expect(prepStates(with_({ profileGaps: ['equipment-width'] })).profile).toBe('needs-info');
    expect(prepStates(with_({ profileGaps: ['homecoming'] })).profile).toBe('in-progress');
    expect(prepStates(with_({ profileGaps: ['name', 'movement', 'assist'] })).profile).toBe('not-started');
  });
  it('home: partial template rooms need information, unfinished setup is in progress, no rooms not started', () => {
    expect(prepStates(with_({ illustrativeRooms: 2 })).home).toBe('needs-info');
    expect(prepStates(with_({ setupComplete: false })).home).toBe('in-progress');
    expect(prepStates(with_({ rooms: 0 })).home).toBe('not-started');
  });
  it('routes: obstructions or unrehearsed routes keep it open; missing size needs information', () => {
    expect(prepStates(with_({ routes: { total: 4, checked: 4, obstructed: 4, needsMeasure: 0, rehearsed: 0 } })).routes).toBe('not-started');
    expect(prepStates(with_({ routes: { total: 4, checked: 4, obstructed: 2, needsMeasure: 0, rehearsed: 4 } })).routes).toBe('in-progress');
    expect(prepStates(with_({ equipmentMissing: true })).routes).toBe('needs-info');
    expect(prepStates(with_({ routes: { total: 4, checked: 4, obstructed: 0, needsMeasure: 1, rehearsed: 4 } })).routes).toBe('needs-info');
  });
  it('schedule: nobody confirmed needs information, other conflicts are in progress', () => {
    expect(prepStates(with_({ needSomeone: 1 })).schedule).toBe('needs-info');
    expect(prepStates(with_({ otherConflicts: 2 })).schedule).toBe('in-progress');
    expect(prepStates(with_({ tasks: 0 })).schedule).toBe('not-started');
  });
  it('review: open findings are not started until someone looks; all handled is reviewed; never a score', () => {
    expect(prepStates(with_({ review: { total: 3, open: 3, shared: false } })).review).toBe('not-started');
    expect(prepStates(with_({ review: { total: 3, open: 2, shared: false } })).review).toBe('in-progress');
    expect(prepStates(with_({ review: { total: 3, open: 3, shared: true } })).review).toBe('in-progress');
    expect(prepStates(with_({ review: { total: 3, open: 0, shared: true } })).review).toBe('reviewed');
    expect(prepStates(with_({ profileGaps: ['homecoming'] })).review).toBe('not-started');
  });
  it('current step is the first one not reviewed', () => {
    expect(currentStep(prepStates(with_({ setupComplete: false, profileGaps: ['stairs'] })))).toBe('profile');
  });
});

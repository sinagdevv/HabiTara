import { describe, it, expect } from 'vitest';
import { canTransition, isStale, nextStates, transition, visibleTo, canAnnotate } from './concerns';
import type { Concern } from '@/store/model';

const c = (o: Partial<Concern> = {}): Concern => ({ id: 'k1', title: 'Bathroom door', detail: '', itemId: null, createdAt: 0, by: 'Family', state: 'draft', basis: 'A', events: [], ...o });

describe('concern lifecycle', () => {
  it('walks the full path with the right people', () => {
    let k = c();
    const steps: [Parameters<typeof transition>[1], Concern['state']][] = [['family', 'shared'], ['clinician', 'under-review'], ['clinician', 'response'], ['family', 'acknowledged'], ['family', 'closed']];
    for (const [role, to] of steps) { const r = transition(k, role, to, role === 'family' ? 'Andrea' : 'Nurse Bea', 'x'); expect(r.ok).toBe(true); if (r.ok) k = r.concern; }
    expect(k.state).toBe('closed'); expect(k.events.map((e) => e.state)).toEqual(['shared', 'under-review', 'response', 'acknowledged', 'closed']);
  });
  it('refuses illegal transitions and wrong roles', () => {
    expect(canTransition('clinician', 'draft', 'shared')).toBe(false);
    expect(canTransition('family', 'shared', 'response')).toBe(false);
    expect(canTransition('family', 'under-review', 'acknowledged')).toBe(false);
    expect(nextStates('family', 'closed')).toEqual([]);
    const r = transition(c(), 'clinician', 'response', 'Nurse Bea'); expect(r.ok).toBe(false);
  });
  it('keeps drafts private and closed concerns read-only', () => {
    expect(visibleTo('clinician', c())).toBe(false); expect(visibleTo('clinician', c({ state: 'shared' }))).toBe(true);
    expect(canAnnotate('clinician', 'draft')).toBe(false); expect(canAnnotate('family', 'closed')).toBe(false); expect(canAnnotate('clinician', 'under-review')).toBe(true);
  });
  it('flags a concern raised on an earlier layout', () => { expect(isStale(c(), 'A')).toBe(false); expect(isStale(c(), 'B')).toBe(true); });
});

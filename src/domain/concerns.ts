import type { Concern, ConcernState } from '@/store/model';
import type { Role } from './permissions';

// The concern lifecycle. Family: draft, share, acknowledge, close. Care team: under review, response provided, notes and questions.
// A response is never an approval: nothing here produces a "cleared" or "ready" state.
export const STATE_LABEL: Record<ConcernState, string> = {
  draft: 'Draft', shared: 'Shared for review', 'under-review': 'Under review', response: 'Response provided', acknowledged: 'Acknowledged', closed: 'Closed',
};
export const STATE_ORDER: ConcernState[] = ['draft', 'shared', 'under-review', 'response', 'acknowledged', 'closed'];

const FLOW: Record<ConcernState, { to: ConcernState; by: Role }[]> = {
  draft: [{ to: 'shared', by: 'family' }, { to: 'closed', by: 'family' }],
  shared: [{ to: 'under-review', by: 'clinician' }, { to: 'closed', by: 'family' }],
  'under-review': [{ to: 'response', by: 'clinician' }, { to: 'closed', by: 'family' }],
  response: [{ to: 'acknowledged', by: 'family' }, { to: 'under-review', by: 'clinician' }, { to: 'closed', by: 'family' }],
  acknowledged: [{ to: 'closed', by: 'family' }, { to: 'shared', by: 'family' }],
  closed: [],
};

export const nextStates = (role: Role, from: ConcernState): ConcernState[] => FLOW[from].filter((t) => t.by === role).map((t) => t.to);
export const canTransition = (role: Role, from: ConcernState, to: ConcernState) => nextStates(role, from).includes(to);
/** The care team never sees a draft; nobody adds to a closed concern. */
export const visibleTo = (role: Role, c: Pick<Concern, 'state'>) => role === 'family' || c.state !== 'draft';
export const canAnnotate = (role: Role, state: ConcernState) => state !== 'closed' && (role === 'family' || (state !== 'draft'));

/** True when the geometry or equipment has changed since the concern was raised, so its findings may describe an older layout. */
export const isStale = (c: Pick<Concern, 'basis'>, currentBasis: string) => c.basis !== currentBasis;
export const open = (c: Pick<Concern, 'state'>) => c.state !== 'closed';

export type Transition = { ok: true; concern: Concern } | { ok: false; reason: string };
/** Pure transition used by tests and by the UI to explain a refusal. The store applies the same rule through setConcernState. */
export function transition(c: Concern, role: Role, to: ConcernState, by: string, text = '', at = Date.now()): Transition {
  if (!canTransition(role, c.state, to))
    return { ok: false, reason: `${role === 'family' ? 'The family' : 'The care team'} cannot move a concern from “${STATE_LABEL[c.state]}” to “${STATE_LABEL[to]}”.` };
  return { ok: true, concern: { ...c, state: to, events: [...c.events, { id: `e${c.events.length}`, at, by, role, kind: 'state', text, state: to }] } };
}

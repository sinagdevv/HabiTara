// Preparation roadmap: a task state per step, derived from real household data. These are task states, never a readiness score.
export type StepId = 'profile' | 'home' | 'routes' | 'schedule' | 'care' | 'review';
export type StepState = 'not-started' | 'in-progress' | 'needs-info' | 'reviewed';
export const STEPS: StepId[] = ['profile', 'home', 'routes', 'schedule', 'care', 'review'];
export const STEP_HREF: Record<StepId, string> = { profile: '/profile', home: '/home', routes: '/rehearse', schedule: '/care', care: '/alaga', review: '/review' };

export interface PrepInput {
  profileGaps: string[];                       // ProfileGap ids from unconfirmed()
  equipmentMissing: boolean;                   // a wheelchair without recorded size: routes cannot be checked
  setupComplete: boolean; rooms: number; illustrativeRooms: number;
  routes: { total: number; checked: number; obstructed: number; needsMeasure: number; rehearsed: number };
  tasks: number; needSomeone: number; otherConflicts: number;
  review: { total: number; open: number; shared: boolean };   // open = findings nobody has reviewed or flagged
  reminders?: { total: number; unconfirmed: number };         // Alaga, real clock (optional so older callers keep working)
}

export function prepStates(i: PrepInput): Record<StepId, StepState> {
  const g = i.profileGaps;
  const profile: StepState = !g.length ? 'reviewed'
    : g.includes('name') && g.includes('movement') ? 'not-started'
      : g.some((x) => x === 'equipment-type' || x === 'equipment-width' || x === 'equipment-length') ? 'needs-info' : 'in-progress';
  const home: StepState = i.rooms === 0 ? 'not-started' : !i.setupComplete ? 'in-progress' : i.illustrativeRooms > 0 ? 'needs-info' : 'reviewed';
  const r = i.routes;
  const routes: StepState = i.equipmentMissing || r.needsMeasure > 0 ? 'needs-info'
    : r.total === 0 || r.rehearsed === 0 ? 'not-started'
      : r.obstructed > 0 || r.checked < r.total || r.rehearsed < r.total ? 'in-progress' : 'reviewed';
  const schedule: StepState = i.tasks === 0 ? 'not-started' : i.needSomeone > 0 ? 'needs-info' : i.otherConflicts > 0 ? 'in-progress' : 'reviewed';
  const others = [profile, home, routes, schedule];
  const review: StepState = i.review.total === 0 ? (others.every((s) => s === 'reviewed') ? 'reviewed' : 'not-started')
    : i.review.open === 0 ? 'reviewed' : i.review.open < i.review.total || i.review.shared ? 'in-progress' : 'not-started';
  const rm = i.reminders;
  const care: StepState = !rm || rm.total === 0 ? 'not-started' : rm.unconfirmed > 0 ? 'in-progress' : 'reviewed';
  return { profile, home, routes, schedule, care, review };
}

/** The first step still to do, or null when every step is reviewed. */
export const currentStep = (s: Record<StepId, StepState>): StepId | null => STEPS.find((k) => s[k] !== 'reviewed') ?? null;

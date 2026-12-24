import { fmtRange } from './care-seed';
import type { AssistLevel, CareTask, Caregiver, TimeWindow } from './care-seed';

export interface ScheduleState {
  assignments: Record<string, string | null>;
  transportArranged: boolean;
  unavailableAllDay: string[]; // what-if: caregiver is unavailable
}
export type ConflictKind = 'unassigned' | 'requested' | 'declined' | 'no-responsible' | 'unavailable' | 'unsuitable' | 'double-booked' | 'transport' | 'journey';
export type AssignmentState = 'unassigned' | 'requested' | 'confirmed' | 'declined' | 'cancelled';
export type RequestMap = Record<string, { caregiverId: string; status: 'requested' | 'declined' | 'cancelled' }>;
export interface ConflictOpts { requests?: RequestMap; blockedRoutes?: Record<string, string> /* route id -> route label, only for unresolved modeled obstructions */ }
export interface TaskConflict { taskId: string; kind: ConflictKind; caregiverId?: string; message: string; detail: string }
export type AssignResult = { ok: true; state: ScheduleState } | { ok: false; reason: string };

const RANK: Record<AssistLevel, number> = { none: 0, standby: 1, 'hands-on': 2 };
const KIND_ORDER: ConflictKind[] = ['unassigned', 'requested', 'declined', 'no-responsible', 'unavailable', 'unsuitable', 'double-booked', 'transport', 'journey'];
export const DAY = 1440;

const endOf = (t: CareTask): number => t.start + t.duration;
// Time is a repeating 24 h line: an interval may run past 1440 (crossing midnight), so compare with the neighbouring days too.
export const spanOverlap = (a0: number, a1: number, b0: number, b1: number): boolean => [-DAY, 0, DAY].some((k) => a0 < b1 + k && b0 + k < a1);
const overlaps = (a: CareTask, b: CareTask): boolean => spanOverlap(a.start, endOf(a), b.start, endOf(b));
const covers = (w: TimeWindow, s: number, e: number): boolean => [-DAY, 0, DAY].some((k) => w.start + k <= s && e <= w.end + k);

/** Minutes since the start of the 24-hour period (0..1439), and back. */
export const offsetOf = (minute: number, dayStart: number): number => (((minute - dayStart) % DAY) + DAY) % DAY;
export const minuteAt = (offset: number, dayStart: number): number => (dayStart + offset) % DAY;
/** Pieces of [start,end) inside the 24-hour period that begins at dayStart, as offsets 0..1440. A span that runs past the end wraps to the start. */
export function segments(start: number, end: number, dayStart: number): [number, number][] {
  const o = offsetOf(start, dayStart), len = Math.min(end - start, DAY), e = o + len;
  return e <= DAY ? [[o, e]] : [[o, DAY], [0, e - DAY]];
}

export function caregiverWindows(c: Caregiver, state: ScheduleState): TimeWindow[] {
  return state.unavailableAllDay.includes(c.id) ? [] : c.windows;
}

export function isAvailable(c: Caregiver, state: ScheduleState, start: number, end: number): boolean {
  if ((c.blocked ?? []).some((b) => spanOverlap(start, end, b.start, b.end))) return false;
  return caregiverWindows(c, state).some((w) => covers(w, start, end));
}

export function isSuitable(c: Caregiver, task: CareTask): boolean {
  return RANK[c.maxAssist] >= RANK[task.assist];
}

function windowsText(c: Caregiver, state: ScheduleState): string {
  const w = caregiverWindows(c, state);
  return w.length ? `Marked available ${w.map((x) => fmtRange(x.start, x.end)).join(', ')}.` : 'Marked unavailable all day.';
}

function doubleBooked(task: CareTask, id: string, tasks: CareTask[], state: ScheduleState): boolean {
  return tasks.some((o) => o.id !== task.id && state.assignments[o.id] === id && overlaps(task, o));
}

export function eligibleCaregivers(task: CareTask, tasks: CareTask[], caregivers: Caregiver[], state: ScheduleState): Caregiver[] {
  return caregivers.filter(
    (c) => isAvailable(c, state, task.start, endOf(task)) && isSuitable(c, task) && !doubleBooked(task, c.id, tasks, state),
  );
}

export function findConflicts(tasks: CareTask[], caregivers: Caregiver[], state: ScheduleState, opts: ConflictOpts = {}): TaskConflict[] {
  const out: TaskConflict[] = [];
  for (const task of [...tasks].sort((a, b) => a.start - b.start)) {
    const found: TaskConflict[] = [];
    const id = state.assignments[task.id] ?? null;
    const c = id ? caregivers.find((x) => x.id === id) : undefined;
    if (task.assist !== 'none') {
      if (id && !c) {
        found.push({ taskId: task.id, kind: 'no-responsible', message: 'The person responsible for this activity is no longer on the list.', detail: 'Choose someone else, or ask the family.' });
      } else if (!c) {
        const names = eligibleCaregivers(task, tasks, caregivers, state).map((x) => x.name);
        found.push({
          taskId: task.id, kind: 'unassigned',
          message: 'Assistance has not been arranged for this activity.',
          detail: names.length ? `Could be asked: ${names.join(', ')}.` : 'No family member is currently marked available and suitable.',
        });
        const rq = opts.requests?.[task.id], who = rq && caregivers.find((x) => x.id === rq.caregiverId);
        if (rq?.status === 'requested') found.push({ taskId: task.id, kind: 'requested', caregiverId: rq.caregiverId, message: `A request to ${who?.name ?? 'a family member'} is waiting for a reply.`, detail: 'A request is not a confirmation. Nobody is assigned until they say yes.' });
        if (rq?.status === 'declined') found.push({ taskId: task.id, kind: 'declined', caregiverId: rq.caregiverId, message: `${who?.name ?? 'A family member'} declined this request.`, detail: 'Someone else needs to be asked.' });
      } else {
        if (!isAvailable(c, state, task.start, endOf(task))) {
          found.push({
            taskId: task.id, kind: 'unavailable', caregiverId: c.id,
            message: `${c.name} is not marked available ${fmtRange(task.start, endOf(task))}.`,
            detail: windowsText(c, state),
          });
        }
        if (!isSuitable(c, task)) {
          found.push({
            taskId: task.id, kind: 'unsuitable', caregiverId: c.id,
            message: `${c.name} is not marked suitable for ${task.assist} assistance.`,
            detail: `Marked suitable up to ${c.maxAssist} assistance.`,
          });
        }
        if (doubleBooked(task, c.id, tasks, state)) {
          found.push({
            taskId: task.id, kind: 'double-booked', caregiverId: c.id,
            message: `${c.name} is assigned to two activities that overlap.`,
            detail: 'Another overlapping activity has the same family member.',
          });
        }
      }
    }
    if (task.transport && !state.transportArranged) {
      found.push({
        taskId: task.id, kind: 'transport',
        message: 'Transportation has not been arranged for this appointment.',
        detail: 'Mark transportation as arranged once a ride is confirmed.',
      });
    }
    if (task.linkedRoute && opts.blockedRoutes?.[task.linkedRoute]) {
      found.push({ taskId: task.id, kind: 'journey', message: `The journey “${opts.blockedRoutes[task.linkedRoute]}” still has a modeled obstruction.`, detail: 'This activity depends on that journey. See Lakbay.' });
    }
    found.sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
    out.push(...found);
  }
  return out;
}

export function assign(task: CareTask, caregiverId: string | null, tasks: CareTask[], caregivers: Caregiver[], state: ScheduleState): AssignResult {
  const next = (): ScheduleState => ({ ...state, assignments: { ...state.assignments, [task.id]: caregiverId } });
  if (caregiverId === null) return { ok: true, state: next() };
  const c = caregivers.find((x) => x.id === caregiverId);
  if (!c) return { ok: false, reason: 'That family member is not in the list.' };
  if (!isAvailable(c, state, task.start, endOf(task))) {
    return { ok: false, reason: `${c.name} is not marked available ${fmtRange(task.start, endOf(task))}.` };
  }
  if (!isSuitable(c, task)) return { ok: false, reason: `${c.name} is not marked suitable for ${task.assist} assistance.` };
  if (doubleBooked(task, c.id, tasks, state)) return { ok: false, reason: `${c.name} is already assigned to an overlapping activity.` };
  return { ok: true, state: next() };
}

export function taskStatus(task: CareTask, conflicts: TaskConflict[]): 'covered' | 'unresolved' | 'not-needed' {
  if (task.assist === 'none' && !task.transport) return 'not-needed';
  return conflicts.some((c) => c.taskId === task.id) ? 'unresolved' : 'covered';
}

export function tasksAt(tasks: CareTask[], minute: number): CareTask[] {
  return tasks.filter((t) => t.start <= minute && minute < endOf(t) || t.start <= minute + DAY && minute + DAY < endOf(t));
}

/** One word for where a task stands: derived only from assignments and requests, never inferred. */
export function assignmentState(taskId: string, assignments: Record<string, string | null>, requests: RequestMap = {}): AssignmentState {
  if (assignments[taskId]) return 'confirmed';
  const r = requests[taskId];
  return r ? r.status : 'unassigned';
}

/** Pairs of activities that overlap in time and rely on the same confirmed person. */
export function overlappingAssignments(tasks: CareTask[], assignments: Record<string, string | null>): { caregiverId: string; a: CareTask; b: CareTask }[] {
  const out: { caregiverId: string; a: CareTask; b: CareTask }[] = [];
  tasks.forEach((a, i) => tasks.slice(i + 1).forEach((b) => { const id = assignments[a.id]; if (id && id === assignments[b.id] && overlaps(a, b)) out.push({ caregiverId: id, a, b }); }));
  return out;
}

export function currentTask(tasks: CareTask[], minute: number): CareTask | null {
  return tasksAt(tasks, minute)[0] ?? null;
}

export function nextTask(tasks: CareTask[], minute: number): CareTask | null {
  return [...tasks].filter((t) => t.start > minute).sort((a, b) => a.start - b.start)[0] ?? null;
}

// Counts only; deliberately not a readiness percentage.
export function scheduleDigest(tasks: CareTask[], caregivers: Caregiver[], state: ScheduleState, opts: ConflictOpts = {}): { covered: number; unresolved: number; conflicts: TaskConflict[] } {
  const conflicts = findConflicts(tasks, caregivers, state, opts);
  const statuses = tasks.map((t) => taskStatus(t, conflicts));
  return {
    covered: statuses.filter((s) => s === 'covered').length,
    unresolved: statuses.filter((s) => s === 'unresolved').length,
    conflicts,
  };
}

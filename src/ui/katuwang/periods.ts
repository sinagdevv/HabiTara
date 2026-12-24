import { DAY, spanOverlap } from '@/domain/schedule';
import type { RequestMap, ScheduleState, TaskConflict } from '@/domain/schedule';
import type { CareTask, Caregiver, TimeWindow } from '@/domain/care-seed';
import type { PeriodKey } from '../diagrams';

/** The same boundaries as periodOf (5-11 morning, 11-14 midday, 14-18 afternoon, 18-22 evening, 22-5 overnight). end may pass 1440. */
export const PERIODS: { key: PeriodKey; start: number; end: number }[] = [
  { key: 'morning', start: 300, end: 660 }, { key: 'midday', start: 660, end: 840 }, { key: 'afternoon', start: 840, end: 1080 },
  { key: 'evening', start: 1080, end: 1320 }, { key: 'overnight', start: 1320, end: 1740 },
];
export type Avail = 'available' | 'partial' | 'unavailable' | 'unknown';
export type Mark = 'conflict' | 'confirmed' | 'requested' | null;
export interface Cell { period: PeriodKey; avail: Avail; /** share of the period that is marked available, 0..1 */ fraction: number; /** the available stretches inside the period, in minutes (may pass 1440) */ ranges: [number, number][]; mark: Mark; taskIds: string[] }

/** One flag per minute of the day: is this person marked available (windows minus unavailable periods)? Windows may cross midnight. */
export function availableMinutes(c: Caregiver, state: ScheduleState): boolean[] {
  const on = new Array<boolean>(DAY).fill(false);
  if (state.unavailableAllDay.includes(c.id)) return on;
  const paint = (w: TimeWindow, v: boolean) => { for (let m = w.start; m < Math.min(w.end, w.start + DAY); m++) on[((m % DAY) + DAY) % DAY] = v; };
  c.windows.forEach((w) => paint(w, true));
  (c.blocked ?? []).forEach((w) => paint(w, false));
  return on;
}

export function periodAvailability(c: Caregiver, state: ScheduleState): Pick<Cell, 'period' | 'avail' | 'fraction' | 'ranges'>[] {
  const on = availableMinutes(c, state);
  const unknown = !c.windows.length && !(c.blocked ?? []).length && !state.unavailableAllDay.includes(c.id);
  return PERIODS.map((p) => {
    const ranges: [number, number][] = [];
    let n = 0, from = -1;
    for (let m = p.start; m <= p.end; m++) {
      const v = m < p.end && on[m % DAY];
      if (v) { n++; if (from < 0) from = m; } else if (from >= 0) { ranges.push([from, m]); from = -1; }
    }
    const fraction = n / (p.end - p.start);
    return { period: p.key, fraction, ranges, avail: unknown ? 'unknown' : fraction === 0 ? 'unavailable' : fraction === 1 ? 'available' : 'partial' };
  });
}

/** One row of the family availability matrix. A responsibility mark (conflict, confirmed, requested) sits on top of the availability, which is never hidden. */
export function matrixCells(c: Caregiver, state: ScheduleState, tasks: CareTask[], requests: RequestMap, conflicts: TaskConflict[]): Cell[] {
  return periodAvailability(c, state).map((cell) => {
    const p = PERIODS.find((x) => x.key === cell.period)!;
    const inP = tasks.filter((t) => spanOverlap(t.start, t.start + t.duration, p.start, p.end));
    const mine = inP.filter((t) => state.assignments[t.id] === c.id);
    const asked = inP.filter((t) => !state.assignments[t.id] && requests[t.id]?.caregiverId === c.id && requests[t.id].status === 'requested');
    const bad = mine.filter((t) => conflicts.some((x) => x.taskId === t.id && x.caregiverId === c.id));
    const mark: Mark = bad.length ? 'conflict' : mine.length ? 'confirmed' : asked.length ? 'requested' : null;
    return { ...cell, mark, taskIds: [...mine, ...asked].map((t) => t.id) };
  });
}

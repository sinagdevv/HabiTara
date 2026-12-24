'use client';
import { useMemo } from 'react';
import { scheduleStateOf } from '@/store/model';
import { useHouse } from '@/store/useHouse';
import { findConflicts, type ConflictOpts } from '@/domain/schedule';
import type { Model } from '../useModel';
import { fmtTime } from '@/domain/care-seed';

/** Conflicts including pending / declined requests and linked journeys that still have a modeled obstruction. Recomputed whenever any input changes. */
export function useConflicts(m: Model) {
  const { h } = m, house = useHouse();
  const sched = scheduleStateOf(h), unavail = sched.unavailableAllDay.join();
  return useMemo(() => {
    const blockedRoutes: NonNullable<ConflictOpts['blockedRoutes']> = {};
    for (const r of house.routes) { const res = m.routes[r.id]; if (res && (res.status === 'obstructed' || res.status === 'noroute')) blockedRoutes[r.id] = r.label; }
    return findConflicts(h.tasks, h.caregivers, sched, { requests: h.requests, blockedRoutes });
  }, [h.tasks, h.caregivers, h.requests, sched.assignments, sched.transportArranged, unavail, m.routes, house]); // eslint-disable-line react-hooks/exhaustive-deps
}

export const CONFLICT_LABEL: Record<string, string> = {
  unassigned: 'araw.c.unassigned', requested: 'araw.c.requested', declined: 'araw.c.declined', 'no-responsible': 'araw.c.noResponsible',
  unavailable: 'araw.c.unavailable', unsuitable: 'araw.c.unsuitable', 'double-booked': 'araw.c.double', transport: 'araw.c.transport', journey: 'araw.c.journey',
};

/** One short sentence for a conflict, in the current language. Needs no domain wording, so it localises. */
export function conflictText(t: (k: string, v?: Record<string, string | number>) => string, c: { kind: string; caregiverId?: string }, task: { start: number; duration: number }, caregivers: { id: string; name: string }[]): string {
  const name = caregivers.find((x) => x.id === c.caregiverId)?.name.split(' ')[0] ?? '';
  const range = `${fmtTime(task.start)}–${fmtTime(task.start + task.duration)}`;
  return t(`v4.dy.cf.${c.kind}`, { name, range });
}

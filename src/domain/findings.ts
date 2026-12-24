import type { Obstruction, RoomId, RouteId, RouteLabel, RouteResult, Structural } from './types';
import { ROUTES } from './route';
import { HOUSE, openingById, furnitureById } from './house';
import { findConflicts, type ScheduleState } from './schedule';
import type { CareTask, Caregiver } from './care-seed';
import type { TeachBackResult } from './teachback';

// Review items are what the family and the care team talk about. Every item is derived from the simulation or the care plan.
// There is deliberately no score, percentage or "ready" state: only items, their origin, and who has looked at them.
export type ItemKind = 'route' | 'measure' | 'schedule' | 'instruction' | 'proposal';
export type ItemLabel = RouteLabel | 'Professional review needed' | 'Unresolved' | 'Please confirm' | 'Refer to professional';

export interface ReviewItem {
  id: string; kind: ItemKind; title: string; detail: string; label: ItemLabel;
  room?: RoomId; routeIds: RouteId[]; objectIds: string[]; openingId?: string; permanent: boolean;
  original?: string; measured?: string; taskId?: string; instructionId?: string;
}

const roomOfPoint = (x: number, y: number): RoomId | undefined => HOUSE.rooms.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)?.id;
const obsId = (o: Obstruction, routeId: RouteId) =>
  o.kind === 'doorway' ? `obs:doorway:${o.openingId}` : o.kind === 'furniture-gap' ? `obs:gap:${[...o.furnitureIds].sort().join('+')}` : o.kind === 'step' ? 'obs:step:front-step' : `obs:${o.kind}:${routeId}`;

export function routeItems(routes: Partial<Record<RouteId, RouteResult>>, structural: Structural): ReviewItem[] {
  const map = new Map<string, ReviewItem>();
  for (const def of ROUTES) {
    const r = routes[def.id]; if (!r) continue;
    for (const o of r.obstructions) {
      const id = obsId(o, def.id), ex = map.get(id);
      if (ex) { if (!ex.routeIds.includes(def.id)) ex.routeIds.push(def.id); continue; }
      const op = o.openingId ? openingById(o.openingId) : undefined;
      const title = o.kind === 'doorway' ? `${op?.label ?? 'Doorway'}: modeled chair does not fit` : o.kind === 'furniture-gap' ? `Gap between ${o.furnitureIds.map((f) => furnitureById(f)?.label.toLowerCase()).join(' and ')}` : o.kind === 'step' ? 'Front entrance step' : o.kind === 'turning' ? 'Turning space needs a measurement' : o.kind === 'destination' ? 'Destination position is occupied' : 'Starting position is occupied';
      map.set(id, {
        id, kind: 'route', title, detail: o.message, label: o.permanent ? 'Professional review needed' : 'Modeled obstruction',
        room: roomOfPoint(o.at.x, o.at.y), routeIds: [def.id], objectIds: o.furnitureIds, openingId: o.openingId, permanent: o.permanent,
        original: o.kind === 'doorway' ? `${o.clearCm} cm recorded opening` : o.kind === 'step' ? `${o.requiredCm} cm step height` : o.kind === 'furniture-gap' ? `${o.clearCm} cm gap` : undefined,
        measured: o.kind === 'step' ? `${o.clearCm} cm recorded maximum threshold` : `${o.requiredCm} cm modeled chair width`,
      });
    }
    if (r.status === 'measurement') {
      const id = `meas:turn:${def.id}`, turn = r.turnAtGoalCm != null;
      map.set(id, { id, kind: 'measure', title: turn ? `Turning space at the end of “${def.label}”` : `Missing measurements for “${def.label}”`, detail: turn ? `A route exists, but a full turn at the destination did not fit: ${r.turnAtGoalCm} cm free, ${r.turnNeededCm} cm modeled. Please measure this space.` : r.notes[0] ?? 'A measurement is needed before this journey can be checked.', label: 'Missing measurements', routeIds: [def.id], objectIds: [], permanent: false, original: turn ? `${r.turnAtGoalCm} cm free` : undefined, measured: turn ? `${r.turnNeededCm} cm modeled` : undefined });
    }
    if (r.status === 'noroute' || r.status === 'review' || r.status === 'unsupported') {
      const id = `state:${r.status}:${def.id}`;
      map.set(id, { id, kind: 'measure', title: `${def.label}: ${r.label.toLowerCase()}`, detail: r.notes[0] ?? r.label, label: r.label, routeIds: [def.id], objectIds: [], permanent: false });
    }
  }
  for (const [openingId, w] of Object.entries(structural.openingWidth)) {
    const op = openingById(openingId); if (!op) continue;
    map.set(`prop:${openingId}`, { id: `prop:${openingId}`, kind: 'proposal', title: `Hypothetical change: ${op.label} ${op.width} → ${w} cm`, detail: 'This is a what-if, not a recommendation. Any structural change needs professional review before it is considered.', label: 'Professional review needed', openingId, routeIds: [], objectIds: [], permanent: true, original: `${op.width} cm recorded`, measured: `${w} cm proposed` });
  }
  if (structural.stepHeight != null) map.set('prop:front-step', { id: 'prop:front-step', kind: 'proposal', title: `Hypothetical change: front step ${HOUSE.step?.height ?? 0} → ${structural.stepHeight} cm`, detail: 'A ramp or threshold change is shown only as a what-if. It needs professional review.', label: 'Professional review needed', routeIds: [], objectIds: [], permanent: true, original: `${HOUSE.step?.height ?? 0} cm recorded`, measured: `${structural.stepHeight} cm proposed` });
  return [...map.values()];
}

const SCHEDULE_TITLE: Record<string, string> = {
  unassigned: 'assistance not arranged', transport: 'transportation not arranged', unavailable: 'the person is not marked available', unsuitable: 'the person is not marked for this level of help',
  'double-booked': 'overlapping assignments', requested: 'request not yet answered', declined: 'request declined', 'no-responsible': 'no responsible person', journey: 'a linked journey is unresolved',
};
export function scheduleItems(tasks: CareTask[], caregivers: Caregiver[], state: ScheduleState): ReviewItem[] {
  return findConflicts(tasks, caregivers, state).map((c) => {
    const t = tasks.find((x) => x.id === c.taskId)!;
    return { id: `task:${c.taskId}:${c.kind}`, kind: 'schedule', title: `${t.title}: ${SCHEDULE_TITLE[c.kind] ?? c.kind}`, detail: `${c.message} ${c.detail}`.trim(), label: 'Unresolved', room: t.place === 'clinic' ? undefined : t.place, routeIds: [], objectIds: [], permanent: false, taskId: t.id, original: t.refLabel };
  });
}

export function instructionItems(results: TeachBackResult[], titles: Record<string, string>): ReviewItem[] {
  return results.filter((r) => r.needsReview).map((r) => ({
    id: `instr:${r.instructionId}`, kind: 'instruction', title: `Instruction to confirm: ${titles[r.instructionId] ?? r.instructionId}`, detail: r.summary,
    label: r.status === 'refer-to-professional' ? 'Refer to professional' : 'Please confirm', routeIds: [], objectIds: [], permanent: false, instructionId: r.instructionId,
  }));
}

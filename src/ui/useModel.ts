'use client';
import { useEffect, useMemo } from 'react';
import { useHousehold } from '@/store/app';
import { ensureRoutes, sigOf, useRouteStore, scenarioOf, useRoutes } from '@/store/routes';
import { scheduleStateOf, houseOf, type Household } from '@/store/model';
import { findConflicts, scheduleDigest, currentTask, nextTask } from '@/domain/schedule';
import { INSTRUCTIONS } from '@/domain/instructions-seed';
import { compareResponse, type TeachBackResult } from '@/domain/teachback';
import { instructionItems, routeItems, scheduleItems, type ReviewItem } from '@/domain/findings';
import { anchorPose, baselineLayout, effectiveLayout } from '@/domain/house';
import { equipmentState } from '@/domain/equipment';
import type { Layout, Pose, RouteId, RouteResult } from '@/domain/types';
import { ROUTES } from '@/domain/route';
import { useView } from '@/spatial/view';
import { useConflicts } from './araw/conflicts';

export interface Model {
  h: Household;
  /** The layout being rehearsed: current, original, or a proposal. Equal to h.layout unless the user chose otherwise. */
  viewLayout: Layout; layoutChoice: string;
  routes: Partial<Record<RouteId, RouteResult>>; baseline: Partial<Record<RouteId, RouteResult>>; routesPending: boolean;
  route: RouteResult | undefined;
  conflicts: ReturnType<typeof findConflicts>; digest: ReturnType<typeof scheduleDigest>;
  results: TeachBackResult[]; items: ReviewItem[];
  now: ReturnType<typeof currentTask>; next: ReturnType<typeof nextTask>;
  restPose: Pose | null;
}

/** Routes for an arbitrary layout of the active household (used for the original and proposed layouts). */
function useRoutesFor(h: Household, layout: Layout, enabled: boolean): { byId: Partial<Record<RouteId, RouteResult>>; pending: boolean } {
  const hh = useMemo(() => ({ ...h, layout }), [h, layout]);
  const scn = scenarioOf(hh), sig = sigOf(scn, hh);
  const results = useRouteStore((s) => s.results);
  const routes = houseOf(h).routes;
  useEffect(() => { if (enabled) ensureRoutes(scn, hh, [h.routeId, ...routes.map((r) => r.id).filter((id) => id !== h.routeId)]); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [sig, h.routeId, enabled]);
  const byId: Partial<Record<RouteId, RouteResult>> = {}; let pending = false;
  for (const r of routes) { const k = `${sig}|${r.id}`; if (results[k]) byId[r.id] = results[k]; else if (enabled) pending = true; }
  return { byId, pending };
}

export function useModel(): Model {
  const h = useHousehold((x) => x);
  const choice = useView((s) => s.layoutChoice);
  const house = houseOf(h);
  const viewLayout = useMemo<Layout>(() => {
    if (choice === 'original') return baselineLayout(house);
    const p = choice !== 'current' ? h.proposals.find((x) => x.id === choice) : null;
    return p ? { ...h.layout, ...p.layout } : h.layout;
  }, [choice, h.layout, h.proposals, house]);
  const custom = viewLayout !== h.layout;
  const { byId: cur, pending: curPending } = useRoutes('current');
  const { byId: alt, pending: altPending } = useRoutesFor(h, viewLayout, custom);
  const routes = custom ? alt : cur, pending = custom ? altPending : curPending;
  const { byId: baseline } = useRoutes('baseline', true);
  const sched = scheduleStateOf(h);
  const unavail = sched.unavailableAllDay.join();
  const digest = useMemo(() => scheduleDigest(h.tasks, h.caregivers, sched), [h.tasks, h.caregivers, sched.assignments, sched.transportArranged, unavail]); // eslint-disable-line react-hooks/exhaustive-deps
  const results = useMemo(() => INSTRUCTIONS.filter((i) => h.responses[i.id]).map((i) => compareResponse(i, h.responses[i.id].text)), [h.responses]);
  // review items always describe the CURRENT layout, never a preview
  const items = useMemo(() => [
    ...routeItems(cur, h.structural),
    ...scheduleItems(h.tasks, h.caregivers, sched),
    ...instructionItems(results, Object.fromEntries(INSTRUCTIONS.map((i) => [i.id, i.title]))),
  ], [cur, h.structural, h.tasks, h.caregivers, sched.assignments, sched.transportArranged, unavail, results]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = currentTask(h.tasks, h.minute), next = nextTask(h.tasks, h.minute);
  const base: Model = { h, viewLayout, layoutChoice: custom ? choice : 'current', routes, baseline, routesPending: pending, route: routes[h.routeId], conflicts: [], digest, results, items, now, next, restPose: null };
  const conflicts = useConflicts(base);      // includes requests and linked journeys
  return { ...base, conflicts };
}

/** Where the patient sits right now, given the workspace. Shared by the 2D plan and the 3D scene. Null when no honest pose exists. */
export function restPoseFor(m: Model, mode: string): Pose | null {
  const { h } = m, house = houseOf(h), layout = effectiveLayout(h.layout, h.assumptions);
  if (mode === 'rehearse' || mode === 'story') return equipmentState(h.profile.equipment, h.assumptions).kind === 'ok' ? m.route?.from ?? null : null;   // no chair is drawn without recorded dimensions
  const roomPose = (id: string): Pose | null => { const r = house.rooms.find((x) => x.id === id); return r ? { x: r.x + r.w / 2, y: r.y + r.h / 2, h: 0 } : null; };
  const homeAnchor = house.routes[0] ? anchorPose(house.routes[0].from, layout, h.assumptions, house) : null;
  if (mode === 'day') {
    const t = m.now ?? m.next;
    const place = t?.place ?? house.rooms[0]?.id;
    if (place === 'clinic' || place === 'away') return null;                    // away at the appointment
    // a room that holds a journey endpoint uses it, so the person sits by the bed, table or bathroom rather than mid-floor
    const a = house.anchors.find((x) => { const p = anchorPose(x.id, layout, h.assumptions, house); const r = house.rooms.find((q) => q.id === place); return r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h && x.kind !== 'opening'; });
    return a ? anchorPose(a.id, layout, h.assumptions, house) : roomPose(place ?? '');
  }
  return homeAnchor;
}
export { ROUTES };

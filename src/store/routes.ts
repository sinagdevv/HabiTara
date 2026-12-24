'use client';
import { useEffect } from 'react';
import { create } from 'zustand';
import type { House, RouteId, RouteResult } from '@/domain/types';
import { blockedRoute, planRoute } from '@/domain/route';
import { makeScenario, scenarioOf as scenarioFor } from '@/domain/scenario';
import { baselineLayout, defaultAssumptions, defaultStructural } from '@/domain/house';
import { equipmentState, MISSING_MESSAGE, unsupportedMessage } from '@/domain/equipment';
import type { Scenario } from '@/domain/obstacles';
import { useHousehold, planSig } from './app';
import { houseOf, type Household } from './model';

// Route results are cached by a signature of exactly the inputs the planner reads (including the household's own plan).
// Schedule what-ifs do not replan. Missing or unsupported equipment never reaches the planner.
export const sigOf = (s: Scenario, h: Household) =>
  JSON.stringify([h.meta.id, planSig(h.plan), s.layout, s.structural, s.chair, s.assumptions.bedroomRelocated, s.assumptions.hallwayObstructed, h.profile.equipment.type, h.profile.equipment.length, h.profile.equipment.width]);

interface RouteStore { results: Record<string, RouteResult>; pending: Record<string, true>; busy: boolean }
export const useRouteStore = create<RouteStore>(() => ({ results: {}, pending: {}, busy: false }));

let worker: Worker | null | undefined;
type Job = { k: string; routeId: RouteId; scenario: Scenario; house: House };
const queue: Job[] = [];
let running = false;

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./route.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ k: string; result: RouteResult }>) => finish(e.data.k, e.data.result);
    worker.onerror = () => { worker = null; };
  } catch { worker = null; }
  return worker;
}
function finish(k: string, result: RouteResult) {
  useRouteStore.setState((s) => {
    const pending = { ...s.pending }; delete pending[k];
    const keys = Object.keys(s.results);
    const results = { ...s.results, [k]: result };
    if (keys.length > 120) delete results[keys[0]];
    return { results, pending, busy: queue.length > 0 };
  });
  running = false;
  pump();
}
function pump() {
  if (running) return;
  const job = queue.shift();
  if (!job) { useRouteStore.setState({ busy: false }); return; }
  running = true;
  useRouteStore.setState({ busy: true });
  const w = getWorker();
  if (w) w.postMessage(job);
  else setTimeout(() => finish(job.k, planRoute(job.routeId, job.scenario, job.house)), 0);
}

/** Plans (or explains why it cannot plan) the given journeys. */
export function ensureRoutes(s: Scenario, h: Household, ids: RouteId[]) {
  const sig = sigOf(s, h), house = houseOf(h);
  const st = useRouteStore.getState();
  const eq = equipmentState(h.profile.equipment, h.assumptions);
  const add: Job[] = [], instant: Record<string, RouteResult> = {};
  for (const routeId of ids) {
    const k = `${sig}|${routeId}`;
    if (st.results[k] || st.pending[k]) continue;
    if (eq.kind !== 'ok') { instant[k] = blockedRoute(routeId, s.layout, s.assumptions, eq.kind === 'missing' ? 'missing' : 'unsupported', eq.kind === 'missing' ? MISSING_MESSAGE : unsupportedMessage(eq.type), house); continue; }
    add.push({ k, routeId, scenario: s, house });
  }
  if (Object.keys(instant).length) useRouteStore.setState((x) => ({ results: { ...x.results, ...instant } }));
  if (!add.length) return;
  useRouteStore.setState((x) => ({ pending: { ...x.pending, ...Object.fromEntries(add.map((j) => [j.k, true as const])) } }));
  queue.push(...add);
  pump();
}

export const scenarioOf = (h: Household): Scenario => scenarioFor(h);
export const baselineScenarioOf = (h: Household): Scenario => makeScenario(baselineLayout(houseOf(h)), defaultStructural(), h.assumptions, scenarioFor(h).chair);
/** Same layout and structure, but with every what-if switched off: the reference a what-if is compared against. */
export const referenceScenarioOf = (h: Household): Scenario => scenarioFor({ ...h, assumptions: defaultAssumptions() });

/** Routes for the current layout ('current'), the original layout ('baseline') or without what-ifs ('reference'). The chosen route is planned first. */
export function useRoutes(which: 'current' | 'baseline' | 'reference' = 'current', all = true): { byId: Partial<Record<RouteId, RouteResult>>; pending: boolean } {
  const h = useHousehold((x) => x);
  const scn = which === 'current' ? scenarioOf(h) : which === 'baseline' ? baselineScenarioOf(h) : referenceScenarioOf(h);
  const hh = which === 'reference' ? { ...h, assumptions: defaultAssumptions() } : h;
  const sig = sigOf(scn, hh);
  const results = useRouteStore((s) => s.results);
  const routes = houseOf(h).routes;
  useEffect(() => {
    const order = [h.routeId, ...routes.map((r) => r.id).filter((id) => id !== h.routeId)];
    ensureRoutes(scn, hh, all ? order : [h.routeId]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, h.routeId, all]);
  const byId: Partial<Record<RouteId, RouteResult>> = {};
  let pending = false;
  for (const r of routes) {
    const k = `${sig}|${r.id}`;
    if (results[k]) byId[r.id] = results[k];
    else if (all || r.id === h.routeId) pending = true;
  }
  return { byId, pending };
}

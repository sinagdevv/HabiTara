'use client';
import { useEffect } from 'react';
import { useHousehold } from '@/store/app';
import { ensureRoutes, scenarioOf, sigOf, useRouteStore } from '@/store/routes';
import { houseOf } from '@/store/model';
import { defaultAssumptions, defaultStructural } from '@/domain/house';
import type { RouteId, RouteResult } from '@/domain/types';

/** Routes for the RECORDED sizes: every what-if (door widths, step height, chair width, other assumptions) switched off.
 *  The store's own 'reference' keeps the structural overlay, so a door what-if would compare against itself. */
export function useRecordedRoutes(): Partial<Record<RouteId, RouteResult>> {
  const h = useHousehold((x) => x);
  const hh = { ...h, assumptions: defaultAssumptions(), structural: defaultStructural() };
  const scn = scenarioOf(hh), sig = sigOf(scn, hh);
  const results = useRouteStore((s) => s.results);
  const routes = houseOf(h).routes;
  useEffect(() => {
    ensureRoutes(scn, hh, [h.routeId, ...routes.map((r) => r.id).filter((id) => id !== h.routeId)]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, h.routeId]);
  const byId: Partial<Record<RouteId, RouteResult>> = {};
  for (const r of routes) { const k = `${sig}|${r.id}`; if (results[k]) byId[r.id] = results[k]; }
  return byId;
}

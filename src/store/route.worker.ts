/// <reference lib="webworker" />
import { planRoute } from '@/domain/route';
import type { Scenario } from '@/domain/obstacles';
import type { House, RouteId } from '@/domain/types';

self.onmessage = (e: MessageEvent<{ k: string; routeId: RouteId; scenario: Scenario; house: House }>) => {
  const { k, routeId, scenario, house } = e.data;
  self.postMessage({ k, result: planRoute(routeId, scenario, house) });
};

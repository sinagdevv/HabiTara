import type { RouteDef, RouteResult } from '@/domain/types';
import type { T } from '@/i18n';
import { endpointsOf } from './derive';

/** Localised endpoint names for a route id; null when the id is custom (then the household's own label is shown as typed). */
export function routeParts(t: T, def?: RouteDef): { from: string; to: string } | null {
  const e = def && endpointsOf(def.id); if (!e) return null;
  const [a, b] = e.map((k) => t(`v4.lk.e.${k}`));
  return a.startsWith('v4.lk.') || b.startsWith('v4.lk.') ? null : { from: a, to: b };
}
export const routeTitle = (t: T, def?: RouteDef) => { const p = routeParts(t, def); return p ? t('v4.lk.routeTitle', p) : def?.label ?? ''; };
export const routeArrow = (t: T, def?: RouteDef) => { const p = routeParts(t, def); return p ? `${p.from} → ${p.to}` : def?.label ?? ''; };

export const statusKey = (r?: RouteResult) => !r ? 'v4.lk.s.calc' : r.status === 'available' ? 'v4.lk.s.ok' : r.status === 'obstructed' ? 'v4.lk.s.block' : r.status === 'noroute' ? 'v4.lk.s.noroute' : r.status === 'unsupported' ? 'v4.lk.s.unsupported' : r.status === 'review' ? 'v4.lk.s.review' : 'v4.lk.s.missing';
export const tone = (r?: RouteResult) => !r ? '' : r.status === 'available' ? 'ok' : r.status === 'obstructed' || r.status === 'noroute' ? 'bad' : 'warn';

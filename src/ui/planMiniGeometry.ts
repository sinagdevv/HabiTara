import type { Placement } from '@/domain/types';

/** SVG polygon points for a furniture footprint (w x d cm) at a placement (rotation in degrees). */
export function footprintCorners(w: number, d: number, p: Placement): string {
  const r = (p.rot * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([sx, sy]) => `${(p.x + (sx * w / 2) * c - (sy * d / 2) * s).toFixed(1)},${(p.y + (sx * w / 2) * s + (sy * d / 2) * c).toFixed(1)}`).join(' ');
}

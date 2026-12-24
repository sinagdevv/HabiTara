import type { Pt, Rect } from './types';

export const EPS = 1e-6;
export const rad = (deg: number) => (deg * Math.PI) / 180;
export const deg = (r: number) => (r * 180) / Math.PI;
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const round1 = (n: number) => Math.round(n * 10) / 10;

export function corners(r: Rect): Pt[] {
  const c = Math.cos(r.rot), s = Math.sin(r.rot);
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([sx, sy]) => {
    const lx = sx * r.hw, ly = sy * r.hh;
    return { x: r.cx + lx * c - ly * s, y: r.cy + lx * s + ly * c };
  });
}

export interface AABB { x0: number; y0: number; x1: number; y1: number }
export function aabb(r: Rect): AABB {
  const c = Math.abs(Math.cos(r.rot)), s = Math.abs(Math.sin(r.rot));
  const ex = r.hw * c + r.hh * s, ey = r.hw * s + r.hh * c;
  return { x0: r.cx - ex, y0: r.cy - ey, x1: r.cx + ex, y1: r.cy + ey };
}

/** Separating-axis test. Touching edges do not count as overlap. */
export function rectsOverlap(a: Rect, b: Rect, slack = 1e-4): boolean {
  const axes = [rot(a.rot), rot(a.rot + Math.PI / 2), rot(b.rot), rot(b.rot + Math.PI / 2)];
  const ca = corners(a), cb = corners(b);
  for (const ax of axes) {
    const [a0, a1] = project(ca, ax), [b0, b1] = project(cb, ax);
    if (a1 <= b0 + slack || b1 <= a0 + slack) return false;
  }
  return true;
}
const rot = (t: number): Pt => ({ x: Math.cos(t), y: Math.sin(t) });
function project(poly: Pt[], ax: Pt): [number, number] {
  let lo = Infinity, hi = -Infinity;
  for (const p of poly) { const v = p.x * ax.x + p.y * ax.y; if (v < lo) lo = v; if (v > hi) hi = v; }
  return [lo, hi];
}

export function pointInRect(p: Pt, r: Rect): boolean {
  const c = Math.cos(-r.rot), s = Math.sin(-r.rot);
  const dx = p.x - r.cx, dy = p.y - r.cy;
  return Math.abs(dx * c - dy * s) <= r.hw + EPS && Math.abs(dx * s + dy * c) <= r.hh + EPS;
}

function segClosest(p1: Pt, p2: Pt, q1: Pt, q2: Pt): { d: number; a: Pt; b: Pt } {
  // closest points of two segments (endpoint-vs-segment is exact for non-crossing convex polygon edges)
  let best = { d: Infinity, a: p1, b: q1 };
  const test = (p: Pt, s1: Pt, s2: Pt, flip: boolean) => {
    const dx = s2.x - s1.x, dy = s2.y - s1.y, l2 = dx * dx + dy * dy;
    const t = l2 < EPS ? 0 : Math.max(0, Math.min(1, ((p.x - s1.x) * dx + (p.y - s1.y) * dy) / l2));
    const q = { x: s1.x + t * dx, y: s1.y + t * dy };
    const d = dist(p, q);
    if (d < best.d) best = flip ? { d, a: q, b: p } : { d, a: p, b: q };
  };
  test(p1, q1, q2, false); test(p2, q1, q2, false); test(q1, p1, p2, true); test(q2, p1, p2, true);
  return best;
}

/** Shortest distance between two rectangles and the closest pair of points (0 when they overlap). */
export function rectGap(a: Rect, b: Rect): { d: number; a: Pt; b: Pt } {
  if (rectsOverlap(a, b)) return { d: 0, a: { x: a.cx, y: a.cy }, b: { x: b.cx, y: b.cy } };
  const ca = corners(a), cb = corners(b);
  let best = { d: Infinity, a: ca[0], b: cb[0] };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const r = segClosest(ca[i], ca[(i + 1) % 4], cb[j], cb[(j + 1) % 4]);
    if (r.d < best.d) best = r;
  }
  return best;
}

export function pointRectDist(p: Pt, r: Rect): number {
  const c = Math.cos(-r.rot), s = Math.sin(-r.rot);
  const dx = p.x - r.cx, dy = p.y - r.cy;
  const lx = Math.abs(dx * c - dy * s) - r.hw, ly = Math.abs(dx * s + dy * c) - r.hh;
  return Math.hypot(Math.max(lx, 0), Math.max(ly, 0)) + Math.min(Math.max(lx, ly), 0);
}

/** Furniture footprint rect from a placement (degrees, 90 degree steps). */
export function footprint(w: number, d: number, p: { x: number; y: number; rot: number }): Rect {
  return { cx: p.x, cy: p.y, hw: w / 2, hh: d / 2, rot: rad(p.rot) };
}

export function wrapPi(a: number): number {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

// Pure helpers for the 2D plan: label placement, route arrows, scale bar. Units are cm unless a name says px.
export interface Box { x: number; y: number; w: number; h: number }
export interface Pt { x: number; y: number }

/** Axis-aligned bounds of a w x d footprint centred at (x, y) and turned by rot degrees (furniture rotates in quarter turns, any angle works). */
export function footprintBox(x: number, y: number, w: number, d: number, rot: number): Box {
  const a = (rot * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const bw = w * c + d * s, bh = w * s + d * c;
  return { x: x - bw / 2, y: y - bh / 2, w: bw, h: bh };
}
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/**
 * Where to put a label of size (w, h) inside a room so it stays inside and covers as little furniture as possible.
 * Candidates run from the calmest spot (top centre) to the busiest (centre); the first that is clear wins, else the least covered.
 */
export function placeLabel(room: Box, w: number, h: number, obstacles: Box[], pad = 6): { x: number; y: number; clear: boolean } {
  const fx = (f: number) => room.x + pad + (room.w - 2 * pad - w) * f, fy = (f: number) => room.y + pad + (room.h - 2 * pad - h) * f;
  const spots: [number, number][] = [[0.5, 0], [0, 0], [1, 0], [0.5, 1], [0, 1], [1, 1], [0.5, 0.5], [0, 0.5], [1, 0.5]];
  let best = { x: fx(0.5), y: fy(0), cover: Infinity };
  for (const [a, b] of spots) {
    const box = { x: Math.max(room.x, fx(a)), y: Math.max(room.y, fy(b)), w, h };
    const cover = obstacles.reduce((n, o) => n + overlap(box, o), 0);
    if (cover === 0) return { x: box.x + w / 2, y: box.y + h / 2, clear: true };
    if (cover < best.cover) best = { x: box.x, y: box.y, cover };
  }
  return { x: best.x + w / 2, y: best.y + h / 2, clear: false };
}

/** Split a label into at most two lines so it fits `maxPx`, and say how wide it is (0.55 em per character suits the italic serif). */
export function fitLines(text: string, maxPx: number, sizePx: number): { lines: string[]; widthPx: number } {
  const wpx = (s: string) => s.length * sizePx * 0.55;
  if (wpx(text) <= maxPx) return { lines: [text], widthPx: wpx(text) };
  const words = text.split(' ');
  if (words.length > 1) {
    let best = 1, gap = Infinity;
    for (let i = 1; i < words.length; i++) { const g = Math.abs(wpx(words.slice(0, i).join(' ')) - wpx(words.slice(i).join(' '))); if (g < gap) { gap = g; best = i; } }
    const lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')];
    return { lines, widthPx: Math.max(...lines.map(wpx)) };
  }
  const max = Math.max(3, Math.floor(maxPx / (sizePx * 0.55)));
  const line = text.length > max ? `${text.slice(0, max - 1)}\u2026` : text;
  return { lines: [line], widthPx: wpx(line) };
}

/** Arrow positions along a polyline, one every `every` units (first at half that), each with its heading in degrees. */
export function arrowsAlong(path: Pt[], every: number): { x: number; y: number; deg: number }[] {
  const out: { x: number; y: number; deg: number }[] = [];
  if (path.length < 2 || every <= 0) return out;
  let next = every / 2, walked = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 1e-6) continue;
    const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    while (next <= walked + len) { const t = (next - walked) / len; out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, deg: ang }); next += every; }
    walked += len;
  }
  return out;
}

/** A round scale-bar length (cm) that draws between about 60 and 140 px at `pxPerCm`. */
export function scaleBarCm(pxPerCm: number): number {
  const steps = [10, 20, 50, 100, 200, 500, 1000];
  return steps.find((s) => s * pxPerCm >= 60) ?? steps[steps.length - 1];
}

/** Boxes the route annotations occupy (obstruction symbol + its dimension label, destination pin), so room names can stay clear of them. */
export function annotationBoxes(obs: { at: Pt }[], to: Pt | null, k: number): Box[] {
  const out = obs.map((o) => ({ x: o.at.x - 75 / k, y: o.at.y - 40 / k, w: 150 / k, h: 60 / k }));
  if (to) out.push({ x: to.x - 16 / k, y: to.y - 20 / k, w: 90 / k, h: 36 / k });
  return out;
}

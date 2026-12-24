/** Lane assignment for the 24 h timeline. Pure: positions are minutes on the axis (0..dayLen). */
export interface LaneItem { id: string; a: number; b: number; /** axis minutes the label needs to the right of `a` (text width plus padding) */ labelMin: number }
export interface Placed { id: string; lane: number; /** a label is drawn (its width is reserved in the lane) */ labelled: boolean; /** where the label starts on the axis */ labelAt: number; /** the bar is drawn from a to max(b, a + minBar) */ bar: [number, number] }
export interface Group { ids: string[]; a: number; b: number; lane: number }
export interface Layout { placed: Placed[]; groups: Group[]; laneCount: number }

type Span = [number, number];
const hit = (x: Span, y: Span) => x[0] < y[1] && y[0] < x[1];

/**
 * First-fit lanes. An item first tries to fit with its label; failing that, as a bare bar; failing that it joins a group.
 * Guarantee: within a lane no two bars or labels overlap, and groups never overlap each other. Overlapping events therefore never share a lane.
 */
export function layoutLanes(items: LaneItem[], maxLanes: number, opts: { dayLen?: number; minBar?: number; groupMin?: number } = {}): Layout {
  const { dayLen = 1440, minBar = 0, groupMin = 0 } = opts;
  const lanes: Span[][] = Array.from({ length: maxLanes }, () => []);
  const placed: Placed[] = [], over: { id: string; bar: Span }[] = [];
  const sorted = [...items].sort((p, q) => p.a - q.a || (q.b - q.a) - (p.b - p.a) || p.id.localeCompare(q.id));
  for (const it of sorted) {
    const bar: Span = [it.a, Math.max(it.b, it.a + minBar)];
    const labelAt = Math.max(0, Math.min(it.a, dayLen - it.labelMin));
    const withLabel: Span = [Math.min(bar[0], labelAt), Math.max(bar[1], labelAt + it.labelMin)];
    let lane = lanes.findIndex((l) => l.every((s) => !hit(s, withLabel)));
    if (lane >= 0) { lanes[lane].push(withLabel); placed.push({ id: it.id, lane, labelled: true, labelAt, bar }); continue; }
    lane = lanes.findIndex((l) => l.every((s) => !hit(s, bar)));
    if (lane >= 0) { lanes[lane].push(bar); placed.push({ id: it.id, lane, labelled: false, labelAt, bar }); continue; }
    over.push({ id: it.id, bar });
  }
  const groups: Group[] = [];
  for (const o of over) {      // already sorted by start
    const g = groups[groups.length - 1];
    if (g && o.bar[0] < Math.max(g.b, g.a + groupMin)) { g.ids.push(o.id); g.b = Math.max(g.b, o.bar[1]); }
    else groups.push({ ids: [o.id], a: o.bar[0], b: o.bar[1], lane: maxLanes });
  }
  const used = placed.length ? Math.max(...placed.map((p) => p.lane)) + 1 : 0;
  return { placed, groups, laneCount: groups.length ? maxLanes + 1 : used };
}

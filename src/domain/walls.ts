import type { Structural, Wall, Opening, House } from './types';
import { HOUSE, effectiveOpeningWidth } from './house';

// Wall pieces in the wall's own frame (x along the wall from `a`, y up). The single source for both the 3D walls and the 2D plan.
export interface WallPiece { x0: number; x1: number; y0: number; y1: number }
export interface WallInfo { wall: Wall; len: number; ang: number; ops: { o: Opening; w: number }[]; solids: WallPiece[]; pieces: WallPiece[] }

export function wallInfo(wall: Wall, structural: Structural, house: House = HOUSE): WallInfo {
  const dx = wall.b.x - wall.a.x, dy = wall.b.y - wall.a.y, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
  const ops = house.openings.filter((o) => o.wallId === wall.id).map((o) => ({ o, w: effectiveOpeningWidth(o, structural) })).sort((a, b) => a.o.at - b.o.at);
  const solids: WallPiece[] = [], heads: WallPiece[] = [];
  let cur = -wall.t / 2;
  for (const { o, w } of ops) {
    const f = o.at - w / 2, t = o.at + w / 2;
    if (f > cur) solids.push({ x0: cur, x1: f, y0: 0, y1: wall.h });
    if (o.kind === 'window') { if (o.sill > 0) heads.push({ x0: f, x1: t, y0: 0, y1: o.sill }); heads.push({ x0: f, x1: t, y0: o.sill + o.height, y1: wall.h }); }
    else heads.push({ x0: f, x1: t, y0: o.height, y1: wall.h });
    cur = t;
  }
  solids.push({ x0: cur, x1: len + wall.t / 2, y0: 0, y1: wall.h });
  return { wall, len, ang, ops, solids, pieces: [...solids, ...heads] };
}
export const allWalls = (s: Structural) => HOUSE.walls.map((w) => wallInfo(w, s));

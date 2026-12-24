'use client';
import { useMemo } from 'react';
import type { House, Layout, Pose } from '@/domain/types';
import { wallInfo } from '@/domain/walls';
import { defaultStructural } from '@/domain/house';
import { footprintCorners } from './planMiniGeometry';

const FLOOR: Record<string, string> = { wood: '#E9DCC4', tile: '#DDE3DC', cement: '#E2DFD6' };

/** A small, quiet architectural plan of a household, drawn from the same compiled house as the 3D scene and the full 2D plan. */
export interface PlanMarker { id: string; n: number; x: number; y: number; label: string }

export function PlanMini({ house, layout, label, rest, className, highlight, markers, active, onMarker }: { house: House; layout?: Layout; label: string; rest?: Pose | null; className?: string; highlight?: string | null; markers?: PlanMarker[]; active?: string | null; onMarker?: (id: string) => void }) {
  const geo = useMemo(() => {
    const walls = house.walls.flatMap((w) => {
      const info = wallInfo(w, defaultStructural(), house);
      const ux = (w.b.x - w.a.x) / info.len, uy = (w.b.y - w.a.y) / info.len;
      return info.solids.map((s, i) => ({ k: `${w.id}${i}`, x1: w.a.x + ux * s.x0, y1: w.a.y + uy * s.x0, x2: w.a.x + ux * s.x1, y2: w.a.y + uy * s.x1, t: w.t }));
    });
    const xs = house.rooms.flatMap((r) => [r.x, r.x + r.w]), ys = house.rooms.flatMap((r) => [r.y, r.y + r.h]);
    const pad = 28, x0 = Math.min(...xs) - pad - 8, y0 = Math.min(...ys) - pad - 8, x1 = Math.max(...xs) + pad + 8, y1 = Math.max(...ys) + pad + 8;
    return { walls, box: { x0, y0, w: x1 - x0, h: y1 - y0 } };
  }, [house]);
  const L = layout ?? Object.fromEntries(house.furniture.map((f) => [f.id, f.home]));
  return (
    <svg className={className} viewBox={`${geo.box.x0} ${geo.box.y0} ${geo.box.w} ${geo.box.h}`} role={markers?.length ? 'group' : 'img'} aria-label={label} preserveAspectRatio="xMidYMid meet" style={{ width: '100%', height: 'auto', display: 'block' }}>
      {house.rooms.map((r) => <rect key={r.id} x={r.x} y={r.y} width={r.w} height={r.h} fill={FLOOR[r.floor] ?? FLOOR.wood} stroke={r.illustrative ? '#8A8F86' : 'none'} strokeDasharray={r.illustrative ? '6 5' : undefined} opacity={highlight && highlight !== r.id ? 0.6 : 1} />)}
      {house.furniture.filter((f) => f.collide && !house.scenarioOnly[f.id]).map((f) => {
        const c = footprintCorners(f.w, f.d, L[f.id] ?? f.home);
        return <polygon key={f.id} points={c} fill="#C9B79A" stroke="#8C7556" strokeWidth={1.2} strokeLinejoin="round" />;
      })}
      {geo.walls.map((s) => <line key={s.k} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke="#182729" strokeWidth={s.t} strokeLinecap="square" />)}
      {house.openings.filter((o) => o.kind === 'window').map((o) => {
        const w = house.walls.find((x) => x.id === o.wallId); if (!w) return null;
        const len = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y), ux = (w.b.x - w.a.x) / len, uy = (w.b.y - w.a.y) / len;
        return <line key={o.id} x1={w.a.x + ux * (o.at - o.width / 2)} y1={w.a.y + uy * (o.at - o.width / 2)} x2={w.a.x + ux * (o.at + o.width / 2)} y2={w.a.y + uy * (o.at + o.width / 2)} stroke="#F7F5EF" strokeWidth={w.t * 0.45} />;
      })}
      {markers?.map((m) => {
        const r = geo.box.w * 0.034, on = active === m.id, pick = () => onMarker?.(m.id);
        return (
          <g key={m.id} className="pm-mk" data-active={on} transform={`translate(${m.x} ${m.y})`} role="button" tabIndex={0} aria-label={m.label} aria-pressed={on} onClick={pick} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }}>
            <circle r={geo.box.w * 0.055} fill="transparent" />
            <circle className="pm-ring" r={r * 1.45} />
            <circle className="pm-dot" r={r} />
            <text className="pm-n" fontSize={r * 1.25} textAnchor="middle" dominantBaseline="central">{m.n}</text>
          </g>
        );
      })}
      {rest && <circle cx={rest.x} cy={rest.y} r={20} fill="#B76043" opacity={0.9} />}
    </svg>
  );
}

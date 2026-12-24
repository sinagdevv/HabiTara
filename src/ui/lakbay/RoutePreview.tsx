'use client';
import { useMemo } from 'react';
import { HOUSE } from '@/domain/house';
import type { RouteResult } from '@/domain/types';

const FLOOR: Record<string, string> = { wood: 'var(--paper-2)', tile: 'var(--euc-wash)', cement: 'var(--paper-3)' };

/** Small plan of the rooms with the engine's own path drawn over it. Drawn from the compiled house, so it follows the household. */
export function RoutePreview({ route, label }: { route: RouteResult; label: string }) {
  const box = useMemo(() => {
    const xs = HOUSE.rooms.flatMap((r) => [r.x, r.x + r.w]), ys = HOUSE.rooms.flatMap((r) => [r.y, r.y + r.h]);
    const pad = 24, x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad;
    return { x0, y0, w: Math.max(...xs) + pad - x0, h: Math.max(...ys) + pad - y0 };
  }, []);
  const pts = route.path.map((k) => `${k.x},${k.y}`).join(' ');
  const end = route.path.at(-1) ?? route.to, sw = box.w / 150;
  return (
    <svg className="lk-prev" viewBox={`${box.x0} ${box.y0} ${box.w} ${box.h}`} role="img" aria-label={label} preserveAspectRatio="xMidYMid meet">
      {HOUSE.rooms.map((r) => <rect key={r.id} x={r.x} y={r.y} width={r.w} height={r.h} fill={FLOOR[r.floor] ?? FLOOR.wood} stroke="var(--ink-2)" strokeWidth={sw * 1.6} strokeDasharray={r.illustrative ? `${sw * 5} ${sw * 4}` : undefined} />)}
      {pts && <polyline points={pts} fill="none" stroke="var(--terra)" strokeWidth={sw * 3} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={`${sw * 7} ${sw * 6}`} />}
      <circle cx={route.from.x} cy={route.from.y} r={sw * 5} fill="var(--ink)" />
      <circle cx={end.x} cy={end.y} r={sw * 5} fill="var(--paper)" stroke="var(--terra)" strokeWidth={sw * 3} />
    </svg>
  );
}

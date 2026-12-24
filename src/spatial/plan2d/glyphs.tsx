'use client';
import { useName } from '@/i18n/useName';
import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import type { FurnitureKind, Obstruction, RouteResult, Wheelchair } from '@/domain/types';
import { HDim, VDim } from '@/ui/diagrams/parts';
import '@/ui/diagrams/diagrams.css';
import './plan2d.css';
import { arrowsAlong, fitLines, placeLabel, scaleBarCm, type Box } from './geometry';

/** Screen pixels per plan unit (cm) for an svg with a given viewBox, kept current while it resizes. Starts at a phone-ish guess. */
export function usePxPerUnit(ref: RefObject<SVGSVGElement | null>, vbW: number, vbH: number): number {
  const [k, setK] = useState(0.4);
  useEffect(() => {
    const el = ref.current; if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => { const r = el.getBoundingClientRect(); if (r.width > 0 && r.height > 0) setK(Math.min(r.width / vbW, r.height / vbH)); };
    measure();
    const ro = new ResizeObserver(measure); ro.observe(el);
    return () => ro.disconnect();
  }, [ref, vbW, vbH]);
  return k;
}

/** Top-down glyph drawn inside a w x d footprint centred on the origin; the back/head of the piece is toward -y. Scales with the footprint. */
export function FurnitureGlyph({ kind, w, d, label, k }: { kind: FurnitureKind | string; w: number; d: number; label?: string; k: number }): ReactNode {
  const x0 = -w / 2, y0 = -d / 2, x1 = w / 2, y1 = d / 2, m = Math.min(w, d), i = Math.max(1.5, m * 0.07);
  const R = (x: number, y: number, ww: number, hh: number, r = 0, c = '') => <rect className={c || undefined} x={x} y={y} width={Math.max(0, ww)} height={Math.max(0, hh)} rx={r} />;
  const base = <rect className="fp" x={x0} y={y0} width={w} height={d} rx={Math.min(3, m / 8)} />;
  let body: ReactNode = null;
  switch (kind) {
    case 'bed': body = <>{R(x0 + i, y0 + i, w - 2 * i, d - 2 * i, 3)}{R(x0 + w * 0.08, y0 + d * 0.05, w * 0.38, d * 0.16, 4, 'fill')}{R(x0 + w * 0.54, y0 + d * 0.05, w * 0.38, d * 0.16, 4, 'fill')}<path d={`M${x0 + i} ${y0 + d * 0.36}H${x1 - i}`} /></>; break;
    case 'bedside': body = <><circle cx={0} cy={0} r={m * 0.26} /><circle className="dot" cx={0} cy={0} r={m * 0.06} /></>; break;
    case 'wardrobe': body = <><path d={`M0 ${y0 + i}V${y1 - i}`} /><circle className="dot" cx={-w * 0.06} cy={0} r={Math.max(1.5, m * 0.05)} /><circle className="dot" cx={w * 0.06} cy={0} r={Math.max(1.5, m * 0.05)} /></>; break;
    case 'cabinet': body = <path d={`M${x0 + i} ${y0 + i}L${x1 - i} ${y1 - i}M${x1 - i} ${y0 + i}L${x0 + i} ${y1 - i}`} />; break;
    case 'table': body = R(x0 + w * 0.06, y0 + d * 0.1, w * 0.88, d * 0.8, m * 0.1); break;
    case 'dining-set': {
      const n = Math.max(2, Math.min(4, Math.round(w / 55))), slot = (w * 0.8) / n, cw = slot * 0.78, ch = d * 0.2;
      body = <>{R(x0 + w * 0.08, y0 + d * 0.24, w * 0.84, d * 0.52, m * 0.06, 'fill')}{Array.from({ length: n }, (_, j) => { const cx = x0 + w * 0.1 + slot * (j + 0.5) - cw / 2; return <g key={j}>{R(cx, y0 + i, cw, ch, 4)}{R(cx, y1 - i - ch, cw, ch, 4)}</g>; })}</>; break;
    }
    case 'chair': body = <>{R(x0 + i, y0 + i, w - 2 * i, d * 0.22, 2, 'fill')}{R(x0 + w * 0.15, y0 + d * 0.32, w * 0.7, d * 0.56, 3)}</>; break;
    case 'sofa': {
      const arm = w * 0.1, back = d * 0.3;
      body = <>{R(x0 + i, y0 + i, w - 2 * i, back, 4, 'fill')}{R(x0 + i, y0 + i, arm, d - 2 * i, 4, 'fill')}{R(x1 - i - arm, y0 + i, arm, d - 2 * i, 4, 'fill')}<path d={`M0 ${y0 + i + back}V${y1 - i}`} /></>; break;
    }
    case 'tv-unit': body = <>{R(x0 + w * 0.14, y0 + d * 0.18, w * 0.72, d * 0.14, 1, 'fill')}<path d={`M0 ${y0 + d * 0.45}V${y1 - i}`} /></>; break;
    case 'desk': body = <>{R(x0 + w * 0.3, y0 + d * 0.12, w * 0.4, d * 0.12, 1, 'fill')}{R(x0 + w * 0.3, y0 + d * 0.45, w * 0.4, d * 0.16, 1)}</>; break;
    case 'console': body = <><circle className="leaf" cx={x0 + w * 0.2} cy={0} r={Math.min(d * 0.2, 6)} /><path d={`M${x0 + w * 0.4} 0H${x1 - w * 0.12}`} /></>; break;
    case 'basket': body = <path d={`M${x0 + i} ${y0 + d * 0.33}H${x1 - i}M${x0 + i} ${y0 + d * 0.66}H${x1 - i}M${x0 + w * 0.33} ${y0 + i}V${y1 - i}M${x0 + w * 0.66} ${y0 + i}V${y1 - i}`} />; break;
    case 'plant': body = <><circle className="leaf" cx={0} cy={0} r={m / 2 - 1} />{[0, 1, 2, 3].map((j) => <ellipse key={j} cx={0} cy={0} rx={m / 2 - 3} ry={Math.max(2, m * 0.1)} transform={`rotate(${j * 45})`} />)}</>; break;
    case 'fan': body = <><circle cx={0} cy={0} r={m / 2 - 1} />{[0, 1, 2].map((j) => <ellipse key={j} cx={0} cy={-m * 0.18} rx={m * 0.1} ry={m * 0.2} transform={`rotate(${j * 120})`} />)}</>; break;
    case 'fridge': body = <><path d={`M${x0} ${y0 + d * 0.3}H${x1}`} /><path d={`M${x1 - i * 2} ${y0 + d * 0.38}V${y0 + d * 0.7}`} strokeWidth={2} /></>; break;
    case 'counter': body = <>{R(x0 + w * 0.08, y0 + d * 0.2, w * 0.3, d * 0.6, 4, 'fill')}{[0.58, 0.82].flatMap((fx) => [0.3, 0.72].map((fy) => <circle key={`${fx}${fy}`} cx={x0 + w * fx} cy={y0 + d * fy} r={d * 0.14} />))}</>; break;
    case 'toilet': body = <>{R(x0 + w * 0.12, y0 + i, w * 0.76, d * 0.28, 2, 'fill')}<ellipse cx={0} cy={y0 + d * 0.62} rx={w * 0.34} ry={d * 0.3} /></>; break;
    case 'sink': body = <><ellipse cx={0} cy={d * 0.06} rx={w * 0.34} ry={d * 0.3} /><circle className="dot" cx={0} cy={y0 + d * 0.14} r={Math.max(1.5, m * 0.05)} /></>; break;
    case 'shower': body = <><path d={`M${x0 + i} ${y0 + i}L${x1 - i} ${y1 - i}`} strokeDasharray="4 3" /><circle cx={0} cy={0} r={m * 0.1} /></>; break;
    case 'slippers': body = <><ellipse cx={x0 + w * 0.28} cy={0} rx={w * 0.2} ry={d * 0.36} /><ellipse cx={x1 - w * 0.28} cy={0} rx={w * 0.2} ry={d * 0.36} /></>; break;
    case 'rug': return <g className="pg" aria-hidden="true"><rect className="fp soft" x={x0} y={y0} width={w} height={d} rx={3} style={{ fill: 'none' }} />{R(x0 + m * 0.12, y0 + m * 0.12, w - m * 0.24, d - m * 0.24, 2, 'soft')}</g>;
    default: {
      // unknown type: a neutral rectangle, labelled when there is room to read it
      const fit = label ? fitLines(label, w * k - 6, 12) : null;
      return (
        <g className="pg" aria-hidden="true">{base}
          {fit && m * k >= 26 && <text className="pg-t sm" textAnchor="middle" transform={`scale(${1 / k})`} y={4}>{fit.lines[0]}</text>}
        </g>
      );
    }
  }
  return <g className="pg" aria-hidden="true">{base}{body}</g>;
}

/** Hit area at least `minPx` on every side so a thumb can select small pieces. Drawn after the glyph, transparent. */
export function HitRect({ w, d, k, minPx = 44 }: { w: number; d: number; k: number; minPx?: number }) {
  const hw = Math.max(w, minPx / k), hd = Math.max(d, minPx / k);
  return <rect className="pg-hit" x={-hw / 2} y={-hd / 2} width={hw} height={hd} />;
}

/** Real-size chair footprint with a top-down chair and an upright wheelchair badge. Plan2D keeps the badge upright while the chair animates (data-badge). */
export function ChairSymbol({ chair, bad, k, heading = 0 }: { chair: Wheelchair; bad: boolean; k: number; heading?: number }) {
  const L = chair.length, W = chair.width, wh = Math.max(W * 0.12, 4);
  return (
    <g className={`pg pg-chair${bad ? ' bad' : ''}`} aria-hidden="true">
      <rect className="fp" x={-L / 2} y={-W / 2} width={L} height={W} rx={5} />
      <rect className="dot" x={-L * 0.2} y={-W / 2 + 1} width={L * 0.22} height={wh} rx={2} /><rect className="dot" x={-L * 0.2} y={W / 2 - wh - 1} width={L * 0.22} height={wh} rx={2} />
      <rect x={-L * 0.2} y={-W * 0.3} width={L * 0.3} height={W * 0.6} rx={5} />
      <path d={`M${L / 2 - 4} 0l-10 -7v14z`} className="dot" />
      <g data-badge="1" transform={`rotate(${-heading}) scale(${1 / k})`}>
        <g className={`pg-badge${bad ? ' bad' : ''}`}>
          <circle className="bg" r={13} />
          <circle className="hd" cx={-1} cy={-7} r={1.9} />
          <path d="M-1 -3.8V1.6H4.6L6 6.4M-5.6 0.3A5.4 5.4 0 1 0 1.8 8.1" />
        </g>
      </g>
    </g>
  );
}

/** Screen-sized dimension line for one obstruction's measured gap (HDim or VDim from the diagram system). One label only. */
export function GapDimension({ o, k, label }: { o: Obstruction; k: number; label: string }) {
  const dx = o.b.x - o.a.x, dy = o.b.y - o.a.y, horiz = Math.abs(dx) >= Math.abs(dy), lenPx = Math.max(24, (horiz ? Math.abs(dx) : Math.abs(dy)) * k);
  return (
    <g transform={`translate(${o.at.x} ${o.at.y}) scale(${1 / k})`} style={{ pointerEvents: 'none' }}>
      {horiz ? <HDim x1={-lenPx / 2} x2={lenPx / 2} y={-26} tone="terra" label={label} draw={false} /> : <VDim x={34} y1={-lenPx / 2} y2={lenPx / 2} tone="terra" label={label} side="right" draw={false} />}
    </g>
  );
}

function ObstructionSymbol({ o, k }: { o: Obstruction; k: number }) {
  return (
    <g className="pg pg-ob" aria-hidden="true">
      <line className="gap" x1={o.a.x} y1={o.a.y} x2={o.b.x} y2={o.b.y} />
      <g transform={`translate(${o.at.x} ${o.at.y}) scale(${1 / k})`}>
        <path className="sym" d="M0 -14L14 0L0 14L-14 0Z" /><path className="bang" d="M0 -7V2" /><circle className="bd" cx={0} cy={7} r={1.8} />
      </g>
    </g>
  );
}

/** Route layer: dashed path, direction arrows, start and destination pins, obstruction symbols and one dimension for the active obstruction. */
export function RouteLayer({ route, k, upto, startLabel, endLabel, gapLabel, showDims = true, chairAt }: {
  route: RouteResult; k: number; upto?: number; chairAt?: { x: number; y: number } | null; startLabel: string; endLabel: string; gapLabel: (o: Obstruction) => string; showDims?: boolean;
}) {
  const bad = route.status === 'obstructed', cls = bad ? ' bad' : '';
  const pts = route.path.map((p) => `${p.x},${p.y}`).join(' ');
  const done = upto != null ? route.path.slice(0, upto + 1).map((p) => `${p.x},${p.y}`).join(' ') : '';
  const arrows = arrowsAlong(route.path, 110 / k);
  const obs = route.obstructions.filter((o) => o.kind !== 'destination' && o.kind !== 'start');
  const active = obs[0];
  return (
    <g style={{ pointerEvents: 'none' }}>
      {route.path.length > 1 && <g className="pg"><polyline className={`pg-route${cls}`} points={pts} opacity={done ? 0.55 : 1} />{done && <polyline className={`pg-route${cls}`} points={done} style={{ strokeDasharray: 'none' }} />}</g>}
      {arrows.map((a, i) => (
        <g key={i} className={`pg pg-arrow${cls}`} transform={`translate(${a.x} ${a.y}) rotate(${a.deg}) scale(${1 / k})`}><path className="halo" d="M-5 -6L3 0L-5 6" /><path className="a" d="M-5 -6L3 0L-5 6" /></g>
      ))}
      {obs.map((o) => <ObstructionSymbol key={o.id} o={o} k={k} />)}
      {showDims && active && <GapDimension o={active} k={k} label={gapLabel(active)} />}
      {!(chairAt && Math.hypot(chairAt.x - route.from.x, chairAt.y - route.from.y) < 40) && <g className="pg pg-pin start" transform={`translate(${route.from.x} ${route.from.y}) scale(${1 / k})`}><circle className="ring" r={9} /><circle className="core" r={4} />{k >= 0.5 && <text className="pg-t sm" x={14} y={-8}>{startLabel}</text>}</g>}
      <g className={`pg pg-pin${cls}`} transform={`translate(${route.to.x} ${route.to.y}) scale(${1 / k})`}><circle className="ring" r={12} /><circle className="core" r={5} />{k >= 0.5 && <text className="pg-t sm euc" x={16} y={-10}>{endLabel}</text>}</g>
    </g>
  );
}

/** Room names placed clear of furniture, wrapped to the room's width, never under 12 px on screen. `sub` adds a second small line (size). */
export function RoomLabels({ rooms, furniture, k, sub }: { rooms: { id: string; name: string; x: number; y: number; w: number; h: number }[]; furniture: Box[]; k: number; sub?: Record<string, string> }) {
  const size = k < 0.3 ? 12 : 14; const N = useName();
  return (
    <g style={{ pointerEvents: 'none' }} aria-hidden="true">
      {rooms.map((r) => {
        const fit = fitLines(N(r.name), r.w * k - 8, size), extra = sub?.[r.id];
        const lines = fit.lines.length + (extra ? 1 : 0), hpx = lines * (size + 3), wpx = Math.max(fit.widthPx, extra ? extra.length * 7 : 0);
        const own = furniture.filter((f) => f.x < r.x + r.w && f.x + f.w > r.x && f.y < r.y + r.h && f.y + f.h > r.y);
        const pos = placeLabel(r, wpx / k, hpx / k, own, 4 / k);
        return (
          <g key={r.id} transform={`translate(${pos.x} ${pos.y}) scale(${1 / k})`}>
            {fit.lines.map((ln, i) => <text key={i} className="pg-t pg-room" textAnchor="middle" y={-hpx / 2 + (i + 1) * (size + 3) - 4} style={{ fontSize: size }}>{ln}</text>)}
            {extra && <text className="pg-t sm" textAnchor="middle" y={hpx / 2 - 4}>{extra}</text>}
          </g>
        );
      })}
    </g>
  );
}

/** Scale bar sized to a round length that reads 60 to 140 px wide. */
export function ScaleBar({ x, y, k, units }: { x: number; y: number; k: number; units?: 'cm' | 'in' }) {
  const cm = scaleBarCm(k), px = cm * k;
  return (
    <g className="pg" transform={`translate(${x} ${y}) scale(${1 / k})`} aria-hidden="true">
      <path className="pg-scale" d={`M0 0H${px}M0 -5V5M${px} -5V5`} />
      <text className="pg-t sm" x={px / 2} y={-9} textAnchor="middle">{units === 'in' ? `${Math.round(cm / 2.54)} in` : cm >= 100 ? `${cm / 100} m` : `${cm} cm`}</text>
    </g>
  );
}

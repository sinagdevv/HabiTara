'use client';
import { useRef, useState, type PointerEvent as RPE, type ReactNode } from 'react';
import type { House, Layout, Obstruction, RouteResult, Wheelchair } from '@/domain/types';
import type { Household } from '@/store/model';
import { Plan2D } from '@/spatial/Plan2D';
import { useT } from '@/i18n';

export type Mode = 'before' | 'after' | 'compare';

/** Marks drawn over a Plan2D, in the same viewBox: moved pieces and the measured gap that is still too tight. */
function Marks({ house, from, to, kind, gap }: { house: House; from: Layout; to: Layout; kind: 'original' | 'proposed'; gap?: Obstruction }) {
  const b = house.bounds, vb = `${b.x0 - 40} ${b.y0 - 20} ${b.x1 - b.x0 + 80} ${b.y1 - b.y0 + 40}`;
  const moved = house.furniture.filter((f) => to[f.id] && from[f.id] && (to[f.id].x !== from[f.id].x || to[f.id].y !== from[f.id].y || to[f.id].rot !== from[f.id].rot));
  const at = kind === 'original' ? from : to;
  return (
    <svg className="ay-marks" viewBox={vb} aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      {moved.map((f) => {
        const p = at[f.id], a = from[f.id], z = to[f.id];
        return (
          <g key={f.id}>
            <rect transform={`translate(${p.x} ${p.y}) rotate(${p.rot})`} x={-f.w / 2} y={-f.d / 2} width={f.w} height={f.d} className={`ay-mk ${kind}`} vectorEffect="non-scaling-stroke" />
            {kind === 'proposed' && <path d={`M${a.x} ${a.y}L${z.x} ${z.y}`} className="ay-mk-move" vectorEffect="non-scaling-stroke" />}
          </g>
        );
      })}
      {gap && <path d={`M${gap.a.x} ${gap.a.y}L${gap.b.x} ${gap.b.y}`} className="ay-mk-gap" vectorEffect="non-scaling-stroke" />}
    </svg>
  );
}

const gapOf = (r?: RouteResult) => r?.obstructions.find((o) => o.clearCm > 0);

/**
 * Original and proposed share one frame. Before/After crossfade the two validated layouts (nothing slides, so nothing can pass through a wall);
 * Compare reveals the proposal behind a divider that can be dragged or moved with the range input.
 */
export function HouseCompare({ h, house, proposed, mode, setMode, before, after, chair }: { h: Household; house: House; proposed: Layout | null; mode: Mode; setMode: (m: Mode) => void; before?: RouteResult; after?: RouteResult; chair: Wheelchair }) {
  const t = useT(), [pos, setPos] = useState(50), box = useRef<HTMLDivElement>(null), dragging = useRef(false);
  const full: Layout | null = proposed ? { ...h.layout, ...proposed } : null;
  const plan = (layout: Layout, ghost: Layout | null, route: RouteResult | undefined, title: string): ReactNode => (
    <Plan2D layout={layout} structural={h.structural} assumptions={h.assumptions} chair={chair} selectedRoom={null} selectedObject={null} interactive={false}
      route={route ?? null} showRoute={!!route} showDims={false} ghostLayout={ghost} title={title} />
  );
  const move = (e: RPE) => { const r = box.current!.getBoundingClientRect(); setPos(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100))); };
  const down = (e: RPE) => { if (mode !== 'compare') return; dragging.current = true; box.current!.setPointerCapture(e.pointerId); move(e); };
  const modes: Mode[] = ['before', 'after', 'compare'];
  return (
    <div className="ay-view">
      {full && (
        <div className="seg ay-modes" role="group" aria-label={t('v4.ay.modes')}>
          {modes.map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{t(`v4.ay.mode.${m}`)}</button>)}
        </div>
      )}
      <div ref={box} className={`ay-stack${full && mode === 'compare' ? ' drag' : ''}`} data-mode={mode} style={{ aspectRatio: `${house.bounds.x1 - house.bounds.x0 + 80} / ${house.bounds.y1 - house.bounds.y0 + 40}`, ['--x' as string]: `${pos}%` }}
        onPointerDown={down} onPointerMove={(e) => dragging.current && move(e)} onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}>
        <div className="ay-layer a">{plan(h.layout, null, before, t('v4.ay.original'))}{full && <Marks house={house} from={h.layout} to={full} kind="original" gap={gapOf(before)} />}</div>
        {full && (
          <div className="ay-layer b" aria-hidden={mode === 'before'}>{plan(full, h.layout, after, t('v4.ay.proposed'))}<Marks house={house} from={h.layout} to={full} kind="proposed" gap={gapOf(after)} /></div>
        )}
        {full && mode === 'compare' && <span className="ay-divider" aria-hidden="true" />}
        {full && mode !== 'after' && <span className="ay-tag l">{t('v4.ay.original')}</span>}
        {full && mode !== 'before' && <span className="ay-tag r">{t('v4.ay.proposed')}</span>}
      </div>
      {full && mode === 'compare' && (
        <label className="ay-slider">
          <span className="small muted">{t('v4.ay.slider')}</span>
          <input type="range" min={0} max={100} step={1} value={Math.round(pos)} onChange={(e) => setPos(+e.target.value)} aria-valuetext={t('v4.ay.sliderValue', { n: Math.round(pos) })} />
        </label>
      )}
      <p className="small muted ay-key">{full ? t('v4.ay.key') : t('v4.ay.keyIdle')}</p>
    </div>
  );
}

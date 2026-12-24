'use client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useApp } from '@/store/app';
import { useHouse } from '@/store/useHouse';
import { usePrefs } from '@/store/prefs';
import { useUi } from '@/store/ui';
import { scenarioOf } from '@/domain/scenario';
import { isVisible } from '@/domain/house';
import { allWalls } from '@/domain/walls';
import { deg } from '@/domain/geometry';
import { equipmentState } from '@/domain/equipment';
import { PeopleCard } from './PeopleCard';
import { useT } from '@/i18n';
import { useName } from '@/i18n/useName';
import { useModel, restPoseFor } from './useModel';
import { LiteNotice } from './lite/LiteNotice';
import { ChairSymbol, FurnitureGlyph, HitRect, RoomLabels, RouteLayer, ScaleBar, usePxPerUnit } from '@/spatial/plan2d/glyphs';
import { annotationBoxes, footprintBox } from '@/spatial/plan2d/geometry';
import { statusKey } from './lakbay/text';
import { placeTransform, shownLayout, viewBoxOf, NUDGE } from './lite/plan';
import './lite.css';


/**
 * Gaan: the 2D-first stage. No WebGL and no three.js. Routes, obstructions and placement checks come from the same
 * domain code as the 3D stage (useModel -> useRoutes -> planRoute, store.nudge/rotate -> checkPlacement).
 */
export function LiteStage({ auto = false }: { auto?: boolean }) {
  const t = useT(); const N = useName();
  const m = useModel(), { h } = m;
  const house = useHouse();
  const mode = useUi((s) => s.mode);
  const units = usePrefs((s) => s.units);
  const [fine, setFine] = useState(false);
  // Gaan does not animate the chair: a rehearsal completes at once and reports the same calculated result.
  const playing = useUi((s) => s.playing), token = useUi((s) => s.playToken), routeId = m.route?.routeId;
  useEffect(() => { if (!playing || !routeId) return; useUi.getState().arrived(); useApp.getState().markRehearsed(routeId); }, [playing, token, routeId]);
  const layout = shownLayout(h.layout, h.proposals, h.activeProposal);
  const previewing = !!h.activeProposal && layout !== h.layout;
  const chair = scenarioOf(h).chair;
  const eq = equipmentState(h.profile.equipment, h.assumptions);
  const rest = restPoseFor(m, mode);
  const walls = useMemo(() => allWalls(h.structural), [h.structural, house]); // eslint-disable-line react-hooks/exhaustive-deps
  const sel = h.selectedObject ? house.furniture.find((f) => f.id === h.selectedObject) : undefined;
  const step = fine ? NUDGE[1] : NUDGE[0];
  const app = useApp.getState();
  const nudge = (dx: number, dy: number) => { if (!sel) return; const r = app.nudge(sel.id, dx * step, dy * step); if (!r.ok) app.say(r.reason, 'warn'); };
  const rotate = () => { if (!sel) return; const r = app.rotate(sel.id); if (!r.ok) app.say(r.reason, 'warn'); };
  const fmt = (v: number) => (units === 'in' ? `${Math.round((v / 2.54) * 10) / 10} in` : `${Math.round(v * 10) / 10} cm`);
  const route = m.route;
  const svgRef = useRef<SVGSVGElement>(null), descId = useId();
  const vb = viewBoxOf(house).split(' ').map(Number), k = usePxPerUnit(svgRef, vb[2], vb[3]);
  const shown = house.furniture.filter((f) => isVisible(f.id, h.assumptions, house));
  const boxes = shown.filter((f) => f.kind !== 'rug').map((f) => { const p = layout[f.id] ?? f.home; return footprintBox(p.x, p.y, f.w, f.d, p.rot); });
  const press = (e: React.KeyboardEvent, fn: () => void) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); fn(); } };
  const where = (x: number, y: number) => house.rooms.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)?.name;

  const desc = `${t('v4.ga.planDesc', { rooms: house.rooms.map((r) => N(r.name)).join(', ') })}${route ? ` ${t('v4.ga.routeDesc', { from: where(route.from.x, route.from.y) ?? '', to: where(route.to.x, route.to.y) ?? '' })}${route.obstructions.map((o) => ` ${o.message}`).join('')}` : ''}`;
  return (
    <div className="stagewrap lite" data-mode={mode} data-testid="view-lite" data-tour="stage">
      <LiteNotice auto={auto} />
      {(mode === 'care' || mode === 'day') && <PeopleCard />}
      <div className="lite-plan">
        <svg ref={svgRef} viewBox={viewBoxOf(house)} role="group" aria-label={t('gaan.planLabel', { name: h.meta.name })} aria-describedby={descId} className="plan-lite">
          {house.rooms.map((r) => {
            const on = h.selectedRoom === r.id, toggle = () => app.selectRoom(on ? null : r.id);
            return (
              <g key={r.id} className="pg-item" role="button" tabIndex={0} aria-label={r.illustrative ? `${N(r.name)} (${t('gaan.illustrative')})` : N(r.name)} aria-pressed={on} onClick={toggle} onKeyDown={(e) => press(e, toggle)}>
                <rect x={r.x} y={r.y} width={r.w} height={r.h} className={`lroom ${r.floor}${on ? ' on' : ''}${r.illustrative ? ' ill' : ''}`} />
                <rect className="pg-hit" x={r.x} y={r.y} width={r.w} height={r.h} />
              </g>
            );
          })}
          {house.step && house.step.height > 0 && <rect x={house.step.x} y={house.step.y} width={house.step.w} height={house.step.d} className="lstep" />}
          {walls.map((w) => (
            <g key={w.wall.id} transform={`translate(${w.wall.a.x} ${w.wall.a.y}) rotate(${deg(w.ang)})`} className="lwall">
              {w.solids.map((s, i) => <rect key={i} x={s.x0} y={-w.wall.t / 2} width={s.x1 - s.x0} height={w.wall.t} />)}
            </g>
          ))}
          {shown.map((f) => {
            const p = layout[f.id] ?? f.home, on = f.id === h.selectedObject, act = f.kind !== 'rug' && (f.movable || h.selectedRoom === f.room);
            const toggle = () => f.movable && app.selectObject(on ? null : f.id);
            return (
              <g key={f.id} transform={placeTransform(p)} className={`pg-item lfur${on ? ' on' : ''}${f.movable ? ' mv' : ''}`}
                role={act ? 'button' : undefined} tabIndex={act ? 0 : undefined} aria-label={act ? f.label : undefined} aria-pressed={act ? on : undefined}
                onClick={toggle} onKeyDown={act ? (e) => press(e, toggle) : undefined}>
                <FurnitureGlyph kind={f.kind} w={f.w} d={f.d} label={f.label} k={k} />
                {f.kind !== 'rug' && <HitRect w={f.w} d={f.d} k={k} />}
              </g>
            );
          })}
          <RoomLabels rooms={house.rooms} furniture={[...boxes, ...annotationBoxes(route?.obstructions.filter((o) => o.kind !== 'destination' && o.kind !== 'start') ?? [], route?.to ?? null, k)]} k={k} />
          {route && <RouteLayer route={route} k={k} chairAt={eq.kind === 'ok' ? rest : null} upto={route.stopIndex} startLabel={t('v4.ga.start')} endLabel={t('v4.ga.end')} gapLabel={(o) => t('v4.ga.gap', { clear: fmt(o.clearCm), need: fmt(o.requiredCm) })} />}
          {sel && (() => { const p = layout[sel.id] ?? sel.home, bx = footprintBox(p.x, p.y, sel.w, sel.d, p.rot); return <text className="pg-t sm" textAnchor="middle" transform={`translate(${p.x} ${bx.y - 8 / k}) scale(${1 / k})`}>{sel.label}</text>; })()}
          {rest && eq.kind === 'ok' && (
            <g transform={`translate(${rest.x} ${rest.y}) rotate(${deg(rest.h)})`}><ChairSymbol chair={chair} bad={route?.status === 'obstructed'} k={k} heading={deg(rest.h)} /></g>
          )}
          <ScaleBar x={vb[0] + 30} y={vb[1] + vb[3] - 14} k={k} units={units} />
        </svg>
        <p className="sr" id={descId}>{desc}</p>
        {previewing && <p className="lite-flag" role="status">{t('gaan.previewing')}</p>}
      </div>

      <div className="lite-bar">
        {h.proposals.length > 0 && (
          <div className="seg" role="group" aria-label={t('gaan.layout')}>
            <button aria-pressed={!h.activeProposal} onClick={() => app.previewProposal(null)}>{t('gaan.original')}</button>
            {h.proposals.map((p) => <button key={p.id} aria-pressed={h.activeProposal === p.id} onClick={() => app.previewProposal(p.id)}>{p.title}</button>)}
          </div>
        )}
        <span className="sr" data-testid="state">{JSON.stringify({ view: 'lite', room: h.selectedRoom, object: h.selectedObject, route: h.routeId, status: m.route?.status ?? 'pending', minute: h.minute })}</span>
        <div className="lite-find" aria-live="polite" data-testid="lite-result">
          {route ? (
            <>
              {(() => {
                const first = route.obstructions.find((o) => o.kind === 'doorway' || o.kind === 'furniture-gap');
                return <b>{route.status === 'available' ? t('v4.lk.d.title') : route.status === 'obstructed' && first ? t('v4.lk.tooNarrow', { cm: fmt(first.shortfallCm) }) : t(statusKey(route))}</b>;
              })()}
              <p className="small muted">{t('v4.lk.limit')}</p>
            </>
          ) : <span className="muted">{t('gaan.calculating')}</span>}
        </div>
        <ul className="lite-rooms" aria-label={t('gaan.rooms')}>
          {house.rooms.map((r) => <li key={r.id}><button className="btn quiet sm" aria-pressed={h.selectedRoom === r.id} onClick={() => app.selectRoom(h.selectedRoom === r.id ? null : r.id)}>{N(r.name)}{r.illustrative ? ` (${t('gaan.illustrative')})` : ''}</button></li>)}
        </ul>
        {h.selectedRoom && (
          <ul className="lite-rooms" aria-label={t('gaan.furniture')}>
            {house.furniture.filter((f) => f.room === h.selectedRoom && f.collide && f.movable && isVisible(f.id, h.assumptions, house)).map((f) => <li key={f.id}><button className="btn quiet sm" aria-pressed={f.id === h.selectedObject} onClick={() => app.selectObject(f.id === h.selectedObject ? null : f.id)}>{f.label}</button></li>)}
          </ul>
        )}
        {sel && (
          <div className="lite-pad" role="group" aria-label={t('gaan.move', { name: sel.label })}>
            <button className="ibtn" aria-label={t('gaan.up')} onClick={() => nudge(0, -1)}>↑</button>
            <button className="ibtn" aria-label={t('gaan.left')} onClick={() => nudge(-1, 0)}>←</button>
            <button className="ibtn" aria-label={t('gaan.right')} onClick={() => nudge(1, 0)}>→</button>
            <button className="ibtn" aria-label={t('gaan.down')} onClick={() => nudge(0, 1)}>↓</button>
            <button className="btn quiet sm" onClick={rotate}>{t('gaan.rotate')}</button>
            <button className="btn quiet sm" aria-pressed={fine} onClick={() => setFine(!fine)}>{t('gaan.fine')}</button>
            <button className="btn quiet sm" onClick={() => app.undo()} disabled={!h.past.length}>{t('common.undo')}</button>
          </div>
        )}
      </div>
    </div>
  );
}

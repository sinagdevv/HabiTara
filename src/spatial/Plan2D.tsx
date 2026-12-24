'use client';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type PointerEvent as RPE, type ReactNode } from 'react';
import type { Layout, Placement, Pose, RoomId, RouteResult, Structural, Assumptions, Wheelchair } from '@/domain/types';
import { HOUSE, effectiveLayout, isVisible } from '@/domain/house';
import { useHouse } from '@/store/useHouse';
import { deg, rad } from '@/domain/geometry';
import { allWalls } from '@/domain/walls';
import type { PlacementCheck } from '@/domain/obstacles';
import { P } from './materials';
import { buildTimeline, sample } from './chairPlayer';
import { useView } from './view';
import { audio } from '@/audio/AudioManager';
import type { Marker } from './HouseScene';
import { useT } from '@/i18n';
import { useName } from '@/i18n/useName';
import { ChairSymbol, FurnitureGlyph, HitRect, RoomLabels, RouteLayer, ScaleBar, usePxPerUnit } from './plan2d/glyphs';
import { annotationBoxes, footprintBox } from './plan2d/geometry';
import { uniqueMeasurements } from './measureLabels';

const INK = P.midnight;
const FILL: Record<string, string> = { wood: '#EFE3D0', tile: '#E3EBE7', cement: '#E8E4DA' };

export interface PlanProps {
  layout: Layout; structural: Structural; assumptions: Assumptions; chair: Wheelchair;
  selectedRoom: RoomId | null; selectedObject: string | null;
  onRoom?: (r: RoomId | null) => void; onObject?: (id: string | null) => void;
  checkMove?: (id: string, p: Placement) => PlacementCheck; onMove?: (id: string, p: Placement) => void; onInvalid?: (r: string) => void;
  interactive: boolean; route?: RouteResult | null; showRoute?: boolean; showDims?: boolean; units?: 'cm' | 'in';
  playToken?: number; audible?: boolean; paused?: boolean; reduced?: boolean; onArrive?: () => void; rest?: Pose | null;
  highlightRooms?: RoomId[]; markers?: Marker[]; labels?: boolean; ghostLayout?: Layout | null; title?: string;
}

const fmt = (v: number, u?: 'cm' | 'in') => (u === 'in' ? `${Math.round((v / 2.54) * 10) / 10} in` : `${Math.round(v * 10) / 10} cm`);

export function Plan2D(p: PlanProps) {
  const svg = useRef<SVGSVGElement>(null);
  const t = useT(); const N = useName();
  const house = useHouse();
  const b = house.bounds;
  const base = useMemo(() => ({ x: b.x0 - 40, y: b.y0 - 20, w: b.x1 - b.x0 + 80, h: b.y1 - b.y0 + 40 }), [b]);
  const [vb, setVb] = useState(base);
  const k = usePxPerUnit(svg, vb.w, vb.h);
  const descId = useId();
  useEffect(() => setVb(base), [base]);                // a different household or plan edit re-frames the plan
  const layout = useMemo(() => effectiveLayout(p.layout, p.assumptions), [p.layout, p.assumptions]);
  const drag = useView((s) => s.drag);
  const hover = useView((s) => s.hover);
  const gs = useRef<{ id: string; ox: number; oy: number; sx: number; sy: number; moved: boolean; start: Placement } | null>(null);
  const pan = useRef<{ x: number; y: number; vb: typeof base } | null>(null);
  const chairG = useRef<SVGGElement>(null);
  const kRef = useRef(k); kRef.current = k;
  const pausedRef = useRef(false); pausedRef.current = !!p.paused;
  const walls = useMemo(() => allWalls(p.structural), [p.structural, house]);

  const toPlan = useCallback((cx: number, cy: number) => {
    const el = svg.current!, pt = el.createSVGPoint(); pt.x = cx; pt.y = cy;
    const m = el.getScreenCTM(); if (!m) return { x: 0, y: 0 };
    const q = pt.matrixTransform(m.inverse()); return { x: q.x, y: q.y };
  }, []);

  // camera commands from the shared toolbar apply to the plan too
  useEffect(() => useView.subscribe((s) => {
    const c = s.cmd; if (!c) return;
    if (c.kind === 'iso' || c.kind === 'top' || c.kind === 'reset' || c.kind === 'wide') setVb(base);
    else if (c.kind === 'zoom') setVb((v) => { const f = 1 / c.factor, cx = v.x + v.w / 2, cy = v.y + v.h / 2; const w = Math.min(base.w, v.w * f), h = Math.min(base.h, v.h * f); return { x: cx - w / 2, y: cy - h / 2, w, h }; });
    else if (c.kind === 'room') { const r = HOUSE.rooms.find((x) => x.id === c.room)!; const w = Math.max(r.w + 160, (r.h + 120) * (base.w / base.h)), h = w * (base.h / base.w); setVb({ x: r.x + r.w / 2 - w / 2, y: r.y + r.h / 2 - h / 2, w, h }); }
    else if (c.kind === 'point') { const w = Math.max(c.span + 160, 300), h = w * (base.h / base.w); setVb({ x: c.x - w / 2, y: c.y - h / 2, w, h }); }
    else if (c.kind === 'pan') setVb((v) => ({ ...v, x: v.x + c.dx * v.w * 0.1, y: v.y + c.dz * v.h * 0.1 }));
  }), [base]);

  // chair playback in the plan (same timeline as 3D)
  useEffect(() => {
    const g = chairG.current; if (!g) return;
    const put = (x: number, y: number, h: number) => {
      g.setAttribute('transform', `translate(${x} ${y}) rotate(${deg(h)})`);
      g.querySelector('[data-badge]')?.setAttribute('transform', `rotate(${-deg(h)}) scale(${1 / kRef.current})`);   // the badge stays upright while the chair turns
    };
    const route = p.route;
    if (!p.playToken || !route || !route.path.length) { if (p.rest) { put(p.rest.x, p.rest.y, p.rest.h); g.style.display = ''; } else g.style.display = 'none'; return; }
    const tl = buildTimeline(route.path);
    if (p.reduced) { const s = sample(tl, tl.total); put(s.x, s.y, s.h); g.style.display = ''; p.onArrive?.(); return; }
    let raf = 0, t = 0, last = performance.now(), lastT = last, pl = 0, pr = 0;
    g.style.display = '';
    const tick = (now: number) => {
      if (pausedRef.current) { last = now; lastT = now; raf = requestAnimationFrame(tick); return; }
      t += Math.min(0.05, (now - last) / 1000); last = now;
      const s = sample(tl, t); put(s.x, s.y, s.h);
      if (p.audible) { const dt = Math.max(0.001, Math.min(0.05, (now - lastT) / 1000)); const v = (Math.abs(s.rollL - pl) + Math.abs(s.rollR - pr)) / 2 / dt; pl = s.rollL; pr = s.rollR; audio.rolling(v); }
      lastT = now;
      if (s.done) { if (p.audible) audio.stopRoll(); p.onArrive?.(); } else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.playToken, p.rest?.x, p.rest?.y, p.rest?.h, p.route]);

  const onWheel = (e: React.WheelEvent) => {
    const q = toPlan(e.clientX, e.clientY), f = e.deltaY > 0 ? 1.12 : 1 / 1.12;
    setVb((v) => { const w = Math.min(base.w, Math.max(160, v.w * f)), h = w * (base.h / base.w); return { x: q.x - ((q.x - v.x) / v.w) * w, y: q.y - ((q.y - v.y) / v.h) * h, w, h }; });
  };
  const bgDown = (e: RPE) => { if (e.target !== svg.current && (e.target as Element).getAttribute('data-bg') !== '1') return; pan.current = { x: e.clientX, y: e.clientY, vb }; (e.target as Element).setPointerCapture(e.pointerId); };
  const bgMove = (e: RPE) => {
    const s = pan.current; if (!s) return;
    const r = svg.current!.getBoundingClientRect(), k = s.vb.w / r.width;
    setVb({ ...s.vb, x: s.vb.x - (e.clientX - s.x) * k, y: s.vb.y - (e.clientY - s.y) * k });
  };
  const bgUp = (e: RPE) => { if (pan.current) { const moved = Math.hypot(e.clientX - pan.current.x, e.clientY - pan.current.y) > 4; pan.current = null; if (!moved) { p.onObject?.(null); p.onRoom?.(null); } } };

  const fDown = (e: RPE, id: string) => {
    e.stopPropagation();
    const def = HOUSE.furniture.find((f) => f.id === id)!, cur = layout[id] ?? def.home, q = toPlan(e.clientX, e.clientY);
    gs.current = { id, ox: q.x - cur.x, oy: q.y - cur.y, sx: e.clientX, sy: e.clientY, moved: false, start: cur };
    if (def.movable && p.onMove) (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };
  const fMove = (e: RPE, id: string) => {
    const s = gs.current; if (!s || s.id !== id) return;
    if (!s.moved && Math.hypot(e.clientX - s.sx, e.clientY - s.sy) < 5) return;
    const def = HOUSE.furniture.find((f) => f.id === id)!; if (!def.movable || !p.onMove) return;
    s.moved = true;
    const q = toPlan(e.clientX, e.clientY), at = { x: Math.round(q.x - s.ox), y: Math.round(q.y - s.oy), rot: s.start.rot };
    const res = p.checkMove?.(id, at) ?? { ok: true as const };
    useView.getState().setDrag({ id, at, valid: res.ok, reason: res.ok ? undefined : res.reason });
  };
  const fUp = (e: RPE, id: string) => {
    const s = gs.current; if (!s || s.id !== id) return;
    e.stopPropagation(); gs.current = null;
    const d = useView.getState().drag;
    if (s.moved && d && d.id === id) { if (d.valid) p.onMove?.(id, d.at); else if (d.reason) p.onInvalid?.(d.reason); useView.getState().setDrag(null); }
    else p.onObject?.(id);
  };

  const room = (id: RoomId) => HOUSE.rooms.find((r) => r.id === id)!;
  const obs = uniqueMeasurements(p.route?.obstructions.filter((o) => o.kind !== 'destination' && o.kind !== 'start') ?? []);
  const showRecorded = p.showDims;
  // Phones (under ~0.5 px per cm): room names only; a room's size and its door widths appear when that room is selected.
  // Every measurement stays one tap away (and in the room list / inspector), and labels no longer pile on top of each other.
  const dense = k < 0.5, selRoom = p.selectedRoom ? HOUSE.rooms.find((r) => r.id === p.selectedRoom) : undefined;
  const nearSel = (x: number, y: number) => !!selRoom && x >= selRoom.x - 40 && x <= selRoom.x + selRoom.w + 40 && y >= selRoom.y - 40 && y <= selRoom.y + selRoom.h + 40;

  const shown = HOUSE.furniture.filter((d) => isVisible(d.id, p.assumptions));
  const boxes = shown.filter((d) => d.kind !== 'rug').map((d) => { const pl = layout[d.id] ?? d.home; return footprintBox(pl.x, pl.y, d.w, d.d, pl.rot); });
  const at = (q: { x: number; y: number }) => HOUSE.rooms.find((r) => q.x >= r.x && q.x <= r.x + r.w && q.y >= r.y && q.y <= r.y + r.h)?.name ?? '';
  const desc = `${t('v4.ga.planDesc', { rooms: HOUSE.rooms.map((r) => N(r.name)).join(', ') })}${p.route ? ` ${t('v4.ga.routeDesc', { from: at(p.route.from), to: at(p.route.to) })}${obs.map((o) => ` ${o.message}`).join('')}` : ''}`;
  const key = (e: React.KeyboardEvent, fn: () => void) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); fn(); } };
  return (
    <>
    <svg ref={svg} className="plan" viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} role="group" aria-label={p.title ?? t('v4.ga.planTitle')} aria-describedby={descId}
      onWheel={onWheel} onPointerDown={bgDown} onPointerMove={bgMove} onPointerUp={bgUp} preserveAspectRatio="xMidYMid meet">
      <defs>
        <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke={INK} strokeWidth="1.2" opacity="0.55" /></pattern>
        <pattern id="grid" width="100" height="100" patternUnits="userSpaceOnUse"><path d="M 100 0 L 0 0 0 100" fill="none" stroke={INK} strokeWidth="0.5" opacity="0.07" /></pattern>
      </defs>
      <rect data-bg="1" x={base.x - 2000} y={base.y - 2000} width={base.w + 4000} height={base.h + 4000} fill={P.porcelain} style={{ fill: 'var(--paper)' }} />   {/* follows the theme; the attribute is the fallback */}
      <rect data-bg="1" x={b.x0} y={b.y0} width={b.x1 - b.x0} height={b.y1 - b.y0} fill="url(#grid)" />
      {HOUSE.step && (() => { const st = HOUSE.step, vert = st.w < st.d, cx = st.x + st.w / 2, cy = st.y + st.d / 2, mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2; const dir = vert ? (cx < mx ? -1 : 1) : (cy < my ? -1 : 1); const L = 80; return <rect x={vert ? (dir < 0 ? st.x - L : st.x + st.w) : st.x} y={vert ? st.y : (dir < 0 ? st.y - L : st.y + st.d)} width={vert ? L : st.w} height={vert ? st.d : L} fill="#E8E4DA" stroke={INK} strokeWidth={0.8} vectorEffect="non-scaling-stroke" />; })()}
      {/* rooms */}
      {HOUSE.rooms.map((r) => {
        const sel = p.selectedRoom === r.id, hl = p.highlightRooms?.includes(r.id);
        return (
          <g key={r.id} className="pg-item" onClick={p.interactive ? (e) => { e.stopPropagation(); p.onRoom?.(r.id); } : undefined} style={{ cursor: p.interactive ? 'pointer' : undefined }}
            role={p.interactive ? 'button' : undefined} tabIndex={p.interactive ? 0 : undefined} aria-label={p.interactive ? r.name : undefined} aria-pressed={p.interactive ? sel : undefined}
            onKeyDown={p.interactive ? (e) => { if (e.target === e.currentTarget) key(e, () => p.onRoom?.(r.id)); } : undefined}>
            <rect x={r.x} y={r.y} width={r.w} height={r.h} fill={sel ? '#F4E3BC' : hl ? '#F7EBCB' : FILL[r.floor]} />
            {r.illustrative && <rect x={r.x + 2} y={r.y + 2} width={r.w - 4} height={r.h - 4} fill="none" stroke={INK} strokeOpacity={0.5} strokeDasharray="6 5" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
            {r.floor === 'tile' && <rect x={r.x} y={r.y} width={r.w} height={r.h} fill="none" stroke={INK} strokeOpacity={0.08} strokeWidth={0.6} vectorEffect="non-scaling-stroke" />}
            <rect className="pg-hit" x={r.x} y={r.y} width={r.w} height={r.h} />
          </g>
        );
      })}
      {/* step */}
      {HOUSE.step && <rect x={HOUSE.step.x} y={HOUSE.step.y} width={HOUSE.step.w} height={HOUSE.step.d} fill="#D9D4C6" stroke={INK} strokeWidth={0.9} vectorEffect="non-scaling-stroke" />}
      {HOUSE.step && <text x={HOUSE.step.x + HOUSE.step.w / 2} y={HOUSE.step.y + HOUSE.step.d / 2 + 3} textAnchor="middle" className="pg-t sm">{HOUSE.step.height > 0 ? t('v4.ga.step') : t('v4.ga.entry')}</text>}
      {/* furniture */}
      {shown.map((d) => {
        const pl = drag && drag.id === d.id ? drag.at : layout[d.id] ?? d.home;
        const sel = p.selectedObject === d.id, hov = hover === d.id, act = p.interactive && d.kind !== 'rug', tab = act && (d.movable || p.selectedRoom === d.room);
        return (
          <g key={d.id} className={`pg-item${sel ? ' on' : ''}${hov ? ' hov' : ''}`} transform={`translate(${pl.x} ${pl.y}) rotate(${pl.rot})`}
            onPointerDown={act ? (e) => fDown(e, d.id) : undefined} onPointerMove={act ? (e) => fMove(e, d.id) : undefined} onPointerUp={act ? (e) => fUp(e, d.id) : undefined}
            onPointerEnter={p.interactive ? () => useView.getState().setHover(d.id) : undefined} onPointerLeave={p.interactive ? () => useView.getState().setHover(null) : undefined}
            role={tab ? 'button' : undefined} tabIndex={tab ? 0 : undefined} aria-label={tab ? d.label : undefined} aria-pressed={tab ? sel : undefined}
            onKeyDown={tab ? (e) => { if (e.target === e.currentTarget) key(e, () => p.onObject?.(sel ? null : d.id)); } : undefined}
            style={{ cursor: p.interactive && d.movable ? 'grab' : p.interactive ? 'pointer' : undefined, touchAction: 'none' }}>
            <g opacity={drag?.id === d.id && !drag.valid ? 0.6 : 1}><FurnitureGlyph kind={d.kind} w={d.w} d={d.d} label={d.label} k={k} /></g>
            {drag?.id === d.id && <rect x={-d.w / 2} y={-d.d / 2} width={d.w} height={d.d} fill={drag.valid ? P.eucalyptus : P.terracotta} fillOpacity={0.16} stroke={drag.valid ? P.eucalyptus : P.terracotta} strokeWidth={2} vectorEffect="non-scaling-stroke" />}
            {act && <HitRect w={d.w} d={d.d} k={k} />}
          </g>
        );
      })}
      {p.ghostLayout && HOUSE.furniture.filter((d) => p.ghostLayout![d.id] && (p.ghostLayout![d.id].x !== (layout[d.id] ?? d.home).x || p.ghostLayout![d.id].y !== (layout[d.id] ?? d.home).y || p.ghostLayout![d.id].rot !== (layout[d.id] ?? d.home).rot)).map((d) => { const g = p.ghostLayout![d.id]; return <rect key={`gh-${d.id}`} transform={`translate(${g.x} ${g.y}) rotate(${g.rot})`} x={-d.w / 2} y={-d.d / 2} width={d.w} height={d.d} fill="none" stroke={P.honey} strokeWidth={2} strokeDasharray="8 5" vectorEffect="non-scaling-stroke" style={{ pointerEvents: 'none' }} />; })}
      {/* walls, openings */}
      {walls.map(({ wall, solids, ops, ang }) => (
        <g key={wall.id} transform={`translate(${wall.a.x} ${wall.a.y}) rotate(${deg(ang)})`}>
          {solids.map((s, i) => <rect key={i} x={s.x0} y={-wall.t / 2} width={s.x1 - s.x0} height={wall.t} fill={INK} />)}
          {ops.map(({ o, w }) => {
            if (o.kind === 'window') return <g key={o.id}><rect x={o.at - w / 2} y={-wall.t / 2} width={w} height={wall.t} fill={P.porcelain} stroke={INK} strokeWidth={0.9} vectorEffect="non-scaling-stroke" /><line x1={o.at - w / 2} x2={o.at + w / 2} y1={0} y2={0} stroke={INK} strokeWidth={0.8} vectorEffect="non-scaling-stroke" /></g>;
            const sw = o.swing, dirx = sw?.hinge === 'a' ? 1 : -1, hx = o.at - dirx * (w / 2);
            if (o.kind === 'arch' || !sw) return <g key={o.id}><rect x={o.at - w / 2} y={-wall.t / 2} width={w} height={wall.t} fill={FILL.cement} /><line x1={o.at - w / 2} x2={o.at + w / 2} y1={0} y2={0} stroke={INK} strokeWidth={0.8} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" /></g>;
            const th = rad(84), ex = hx + dirx * Math.cos(th) * w, ey = sw.into * Math.sin(th) * w, cx = hx + dirx * w;
            const cross = (dirx * w) * ey - 0 * (ex - hx), sweep = cross > 0 ? 1 : 0;
            return (
              <g key={o.id}>
                <rect x={o.at - w / 2} y={-wall.t / 2} width={w} height={wall.t} fill={FILL.cement} />
                <line x1={hx} y1={0} x2={ex} y2={ey} stroke={INK} strokeWidth={2.2} vectorEffect="non-scaling-stroke" />
                <path d={`M ${cx} 0 A ${w} ${w} 0 0 ${sweep} ${ex} ${ey}`} fill="none" stroke={INK} strokeWidth={0.8} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
              </g>
            );
          })}
        </g>
      ))}
      <rect x={-8} y={-8} width={896} height={776} fill="none" stroke={INK} strokeWidth={0} />
      {/* recorded door widths */}
      {showRecorded && HOUSE.openings.filter((o) => o.kind !== 'window').map((o) => {
        const wl = HOUSE.walls.find((w) => w.id === o.wallId)!, dx = wl.b.x - wl.a.x, dy = wl.b.y - wl.a.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
        const w = p.structural.openingWidth[o.id] ?? o.width, x = wl.a.x + ux * o.at, y = wl.a.y + uy * o.at, hyp = p.structural.openingWidth[o.id] != null;
        if (dense && !hyp && !nearSel(x, y)) return null;
        return <g key={o.id} transform={`translate(${x + (-uy) * 34} ${y + ux * 34})`} style={{ pointerEvents: 'none' }}><text textAnchor="middle" className="plan-num" fill={hyp ? P.terracotta : INK}>{fmt(w, p.units)}</text>{hyp && <text y={11} textAnchor="middle" className="plan-sub" fill={P.terracotta}>{t('v4.ga.hyp')}</text>}</g>;
      })}
      {/* room names */}
      {(p.labels ?? true) && <RoomLabels rooms={HOUSE.rooms} furniture={p.route && p.showRoute ? [...boxes, ...annotationBoxes(obs, p.route.to, k)] : boxes} k={k} sub={showRecorded ? Object.fromEntries(HOUSE.rooms.filter((r) => !dense || r.id === p.selectedRoom).map((r) => [r.id, r.illustrative ? t('v4.ga.illus') : `${fmt(r.w, p.units).replace(' cm', '')} × ${fmt(r.h, p.units)}`])) : undefined} />}
      {/* route */}
      {p.route && p.showRoute && <RouteLayer route={p.route} k={k} chairAt={p.rest} startLabel={t('v4.ga.start')} endLabel={t('v4.ga.end')} showDims={!!p.showDims} gapLabel={(o) => t('v4.ga.gap', { clear: fmt(o.clearCm, p.units), need: fmt(o.requiredCm, p.units) })} />}
      {/* markers */}
      {p.markers?.map((m, i) => <g key={i} transform={`translate(${m.x} ${m.y})`} style={{ pointerEvents: 'none' }}><circle r={14} fill={m.color} stroke={INK} strokeWidth={1.4} vectorEffect="non-scaling-stroke" /><text y={5} textAnchor="middle" className="plan-num" fill={INK}>{m.label.slice(0, 1)}</text></g>)}
      {/* the chair */}
      <g ref={chairG} style={{ display: p.rest || p.playToken ? '' : 'none', pointerEvents: 'none' }}><ChairSymbol chair={p.chair} bad={p.route?.status === 'obstructed'} k={k} heading={p.rest ? deg(p.rest.h) : 0} /></g>
      <ScaleBar x={b.x0 + 12} y={b.y1 + 14} k={k} units={p.units} />
    </svg>
    <p className="sr" id={descId}>{desc}</p>
    </>
  );
}

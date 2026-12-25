'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '@/store/app';
import { usePrefs, useReducedMotion } from '@/store/prefs';
import { useUi } from '@/store/ui';
import { emit } from '@/store/events';
import { baselineScenarioOf, scenarioOf } from '@/store/routes';
import { SceneCanvas, webglAvailable } from '@/spatial/SceneCanvas';
import { Plan2D } from '@/spatial/Plan2D';
import { useView, introClock } from '@/spatial/view';
import { uniqueMeasurements, relevantObstructions } from '@/spatial/measureLabels';
import { PeopleCard } from './PeopleCard';
import { useT } from '@/i18n';
import { Figure, HDim, Label } from './diagrams';
import { LenField, selectDoor } from './home/shared';
import * as PL from '@/domain/plan';
import { effectiveOpeningWidth, openingById } from '@/domain/house';
import './home.css';
import { lighting } from '@/spatial/light';
import { checkPlacement } from '@/domain/obstacles';
import { baselineLayout, furnitureById, anchorPose, defaultStructural, roomById, HOUSE } from '@/domain/house';
import { ROUTES } from '@/domain/route';
import { useRouter } from 'next/navigation';
import { useModel, restPoseFor, type Model } from './useModel';
import { Icon } from './Icon';
import { can } from '@/domain/permissions';
import type { Marker } from '@/spatial/HouseScene';
import type { RoomId } from '@/domain/types';
import { fmtTime } from '@/domain/care-seed';
import { audio } from '@/audio/AudioManager';


function useStageProps(m: Model, mode: string) {
  const { h } = m;
  const { say, moveObject, selectRoom, selectObject } = useApp.getState();
  const role = useApp((s) => s.role);
  const prefs = usePrefs();
  const reduced = useReducedMotion();
  const ui = useUi();
  const scn = useMemo(() => scenarioOf(h), [h.layout, h.structural, h.assumptions, h.profile.equipment]); // eslint-disable-line react-hooks/exhaustive-deps
  const rest = restPoseFor(m, mode);
  const task = m.now ?? m.next;
  const highlightRooms: RoomId[] = mode === 'care' || mode === 'story' ? (ui.careRoom && HOUSE.rooms.some((r) => r.id === ui.careRoom) ? [ui.careRoom as RoomId] : []) : mode === 'day' && task && task.place !== 'clinic' && task.place !== 'away' && HOUSE.rooms.some((r) => r.id === task.place) ? [task.place] : [];
  const markers: Marker[] = useMemo(() => {
    if (mode !== 'day' || !m.now || m.now.place === 'clinic' || m.now.place === 'away') return [];
    const id = h.assignments[m.now.id], cg = h.caregivers.find((c) => c.id === id);
    if (!cg) return [];
    const r = HOUSE.rooms.find((x) => x.id === m.now!.place); if (!r) return [];
    return [{ x: r.x + r.w * 0.28, y: r.y + r.h * 0.3, label: cg.name.split(' ')[0], color: cg.color, id: cg.id }];
  }, [mode, m.now, h.assignments, h.caregivers]);

  // Tahanan: editing handles, and no journey overlay. Only gaps that belong to the current selection are annotated, and only while Measurements is on.
  const door = useView((s) => s.door);
  const editing = mode === 'home';
  const gaps = useMemo(() => {
    if (!editing || !ui.showDims) return [];
    const byId = new Map<string, NonNullable<Model['route']>['obstructions'][number]>();
    for (const r of Object.values(m.routes)) for (const o of r?.obstructions ?? []) byId.set(o.id, o);
    const rm = h.selectedRoom ? HOUSE.rooms.find((r) => r.id === h.selectedRoom) ?? null : null;
    return relevantObstructions([...byId.values()], { object: h.selectedObject, door, room: rm });
  }, [editing, ui.showDims, m.routes, h.selectedObject, h.selectedRoom, door]);
  const common = {
    onPerson: (id: string) => useUi.getState().setPerson(id),
    layout: m.viewLayout, structural: h.structural, assumptions: h.assumptions, chair: scn.chair,
    selectedRoom: h.selectedRoom, selectedObject: h.selectedObject,
    onRoom: (r: RoomId | null) => (r ? selectRoom(r) : selectRoom(null)), onObject: (id: string | null) => selectObject(id),
    checkMove: (id: string, p: { x: number; y: number; rot: number }) => checkPlacement(id, p, h.layout, scn),
    onMove: (id: string, p: { x: number; y: number; rot: number }) => { if (m.layoutChoice !== 'current') { say('You are previewing another layout. Switch back to the current layout to move furniture.', 'warn'); return; } const r = moveObject(id, p); if (r.ok) say(`${furnitureById(id)?.label} moved. Routes are being recalculated.`); },
    onInvalid: (reason: string) => say(reason, 'warn'),
    route: m.route && m.route.path.length && m.route.status !== 'review' ? m.route : null, showRoute: ui.showRoute && (mode === 'rehearse' || mode === 'clinical' || (mode === 'story' && ui.storyStage >= 3 && ui.storyStage <= 4)), showDims: ui.showDims,
    ...(editing ? { edit: true, gaps, selectedDoor: door, onDoor: (id: string | null) => selectDoor(id), onNudge: (id: string, dx: number, dy: number) => { const r = useApp.getState().nudge(id, dx, dy); if (!r.ok) say(r.reason, 'warn'); } } : {}),
    playToken: ui.playToken, paused: ui.paused, follow: prefs.cinematic && (mode === 'rehearse' || mode === 'story'), reduced, onArrive: () => { ui.arrived(); if (m.route && m.route.obstructions[0] && mode === 'rehearse' && useUi.getState().intro !== 'playing') { const o = m.route.obstructions[0]; useView.getState().send({ kind: 'point', x: o.at.x, y: o.at.y, span: 500 }); } if (m.route && useUi.getState().intro !== 'playing') { audio.sfx(m.route.status === 'obstructed' ? 'obstruct' : 'complete'); useApp.getState().markRehearsed(m.route.routeId); } },
    rest, minute: h.minute, useTime: mode === 'day', labels: prefs.roomLabels && mode !== 'overview', units: prefs.units, lowInterior: mode === 'rehearse' || mode === 'clinical' || mode === 'story', cutaway: prefs.cutaway, highlightRooms, markers,
  };
  return { common, role, scn, prefs, ui };
}

/** The single spatial stage. 3D and 2D read the same Household; switching modes loses nothing. */
export function Stage() {
  const t = useT(); const m = useModel();
  const { h } = m;
  const mode = useUi((s) => s.mode);
  const compare = useUi((s) => s.compare);
  const webgl = useView((s) => s.webgl);
  const [gl, setGl] = useState<boolean | null>(null);
  const { common, role, prefs } = useStageProps(m, mode);
  const intro = useUi((s) => s.intro), introT = useView((s) => s.introT);
  const filming = intro === 'playing' && mode === 'overview';
  const [shift, setShift] = useState(0);
  const reducedMotionNow = useReducedMotion();
  useEffect(() => { const f = () => { const s = window.innerWidth > 900 ? 0.19 : 0; setShift(s); useView.getState().setIntroShift(s); }; f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  const { say } = useApp.getState();
  const box = useRef<HTMLDivElement>(null);
  const L = useMemo(() => lighting(h.minute), [h.minute]);
  const day = mode === 'day';

  useEffect(() => { setGl(webglAvailable()); }, []);
  // a lost context that does not come back within a few seconds drops to the 2D plan
  useEffect(() => {
    if (webgl !== 'lost') return;
    const t = setTimeout(() => { if (useView.getState().webgl === 'lost') useView.getState().setWebgl('unavailable'); }, 4000);
    return () => clearTimeout(t);
  }, [webgl]);
  const can3d = gl !== false && webgl !== 'unavailable';
  const view = can3d ? h.viewMode : '2d';

  // moving the focus to a room whenever it is chosen, in either view
  const lastRoom = useRef<RoomId | null>(null);
  useEffect(() => {
    const v = useView.getState();
    if (h.selectedRoom && h.selectedRoom !== lastRoom.current && !v.door) v.send({ kind: 'room', room: h.selectedRoom });
    lastRoom.current = h.selectedRoom;
    // a new room replaces an item or doorway that belongs to another room
    const st = useApp.getState(), hh = st.households[st.active];
    if (h.selectedRoom && hh.selectedObject && furnitureById(hh.selectedObject)?.room !== h.selectedRoom) st.selectObject(null);
    const op = v.door ? hh.plan.openings.find((o) => o.id === v.door) : null;
    if (op && h.selectedRoom !== op.a && h.selectedRoom !== op.b) v.setDoor(null);
  }, [h.selectedRoom]);
  // choosing an item puts the doorway away
  useEffect(() => { if (h.selectedObject && useView.getState().door) useView.getState().setDoor(null); }, [h.selectedObject]);
  // leaving Tahanan, or switching household, drops the doorway
  useEffect(() => () => useView.getState().setDoor(null), [mode]);
  // arriving on Home frames the whole house again (other pages leave the camera on a room, a door or the rehearsal)
  useEffect(() => { if (mode !== 'overview' || filming) return; const id = requestAnimationFrame(() => useView.getState().send({ kind: 'reset' })); return () => cancelAnimationFrame(id); }, [mode]);   // one frame later: the rig must already have Home's narrative shift // eslint-disable-line react-hooks/exhaustive-deps

  const key = useCallback((e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
    const st = useApp.getState(), hh = st.households[st.active], send = useView.getState().send, sel = hh.selectedObject;
    const step = e.shiftKey ? 1 : e.altKey ? 50 : 10;
    const move = (dx: number, dy: number) => { const r = st.nudge(sel!, dx, dy); if (!r.ok) st.say(r.reason, 'warn'); };
    let used = true;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.shiftKey ? st.redo() : st.undo(); }
    else if ((e.ctrlKey || e.metaKey) && k === 'y') st.redo();
    else if (k === 'arrowleft') sel && can(st.role, 'move-furniture') ? move(-step, 0) : send({ kind: 'rotate', dAz: -0.2, dPolar: 0 });
    else if (k === 'arrowright') sel && can(st.role, 'move-furniture') ? move(step, 0) : send({ kind: 'rotate', dAz: 0.2, dPolar: 0 });
    else if (k === 'arrowup') sel && can(st.role, 'move-furniture') ? move(0, -step) : send({ kind: 'rotate', dAz: 0, dPolar: -0.1 });
    else if (k === 'arrowdown') sel && can(st.role, 'move-furniture') ? move(0, step) : send({ kind: 'rotate', dAz: 0, dPolar: 0.1 });
    else if (k === 'r' && sel) { const r = st.rotate(sel); if (!r.ok) st.say(r.reason, 'warn'); }
    else if (k === '+' || k === '=') send({ kind: 'zoom', factor: 1.3 });
    else if (k === '-' || k === '_') send({ kind: 'zoom', factor: 1 / 1.3 });
    else if (k === 'q') send({ kind: 'rotate', dAz: -0.3, dPolar: 0 }); else if (k === 'e') send({ kind: 'rotate', dAz: 0.3, dPolar: 0 });
    else if (k === 'w') send({ kind: 'pan', dx: 0, dz: -1 }); else if (k === 's') send({ kind: 'pan', dx: 0, dz: 1 });
    else if (k === 'a') send({ kind: 'pan', dx: -1, dz: 0 }); else if (k === 'd') send({ kind: 'pan', dx: 1, dz: 0 });
    else if (k === '0' || k === 'home') send({ kind: 'reset' });
    else if (k === 't') send({ kind: 'top' }); else if (k === 'i') send({ kind: 'iso' });
    else if (k === 'v') st.setView(hh.viewMode === '3d' ? '2d' : '3d');
    else if (k === 'm') useUi.getState().setDims(!useUi.getState().showDims);
    else if (k === 'escape') { st.selectObject(null); useView.getState().setDoor(null); st.selectRoom(null); }
    else if (/^[1-9]$/.test(k) && HOUSE.rooms[Number(k) - 1]) st.selectRoom(HOUSE.rooms[Number(k) - 1].id);
    else used = false;
    if (used) { e.preventDefault(); emit('camera-moved'); }
  }, []);

  const sel = h.selectedObject ? furnitureById(h.selectedObject) : null;
  const night = L.night > 0.5 && day;

  return (
    <div ref={box} className="stagewrap" data-mode={mode} data-view={view} data-night={night ? 1 : 0} style={day ? ({ ['--stage-bg' as string]: L.skyCss } as React.CSSProperties) : undefined} data-tour="stage">
      {webgl === 'lost' && <div className="ribbon" role="status">The 3D view paused after a graphics reset. Recovering it now; the plan stays available.</div>}
      {gl === false && <div className="ribbon" role="status">3D graphics are not available in this browser, so the floor plan is shown. Everything still works.</div>}
      {compare ? <CompareStage m={m} /> : (
        <div className="vp" tabIndex={0} onKeyDown={key} role="application" aria-label={t('v4.st.aria', { name: h.meta.kind === 'demo' ? t(`demo.${h.meta.id}.name`) : h.meta.name })} data-testid="viewport">
          {can3d && gl && (
            <div className="vp" hidden={view !== '3d'} data-testid="view-3d">
              <SceneCanvas id="main" interactive={view === '3d' && !filming} {...common} audible={view === '3d' && !filming} viewShift={mode === 'overview' ? shift : 0} drift={mode === 'overview' && !filming && intro === 'done' && prefs.cinematic && !reducedMotionNow} frameloop={filming ? 'always' : 'demand'} intro={filming ? introClock : undefined}
                {...(filming ? { showRoute: false, showDims: false, lowInterior: introT >= 17, chairSpeed: 125, rest: m.route?.from ?? null, selectedRoom: null, selectedObject: null, labels: false, useTime: true, minute: Math.round(440 + Math.min(1, Math.max(0, (introT - 17) / 4)) * 480) } : {})} />
            </div>
          )}
          {view === '2d' && <div className="vp" data-testid="view-2d"><Plan2D {...common} interactive units={prefs.units} labels audible /></div>}
        </div>
      )}
      {!compare && !filming && mode !== 'story' && <Tools sel={sel} role={role} door={common.selectedDoor ?? null} />}
      {!compare && !filming && (mode === 'care' || mode === 'day') && <PeopleCard />}
      {mode === 'overview' && <Hero />}
      {!compare && mode !== 'day' && <span className="sr" aria-live="polite">{h.selectedRoom ? `${HOUSE.rooms.find((r) => r.id === h.selectedRoom)?.name ?? ''} selected.` : ''}</span>}
      <span className="sr" data-testid="state">{JSON.stringify({ view, room: h.selectedRoom, object: h.selectedObject, door: common.selectedDoor ?? null, route: h.routeId, status: m.route?.status ?? 'pending', minute: h.minute })}</span>
    </div>
  );
}

function Hero() {
  return null;
}

function Tools({ sel, role, door }: { sel: ReturnType<typeof furnitureById> | null; role: 'family' | 'clinician'; door: string | null }) {
  const t = useT();
  const view = useApp((s) => s.households[s.active].viewMode);
  const past = useApp((s) => s.households[s.active].past.length), future = useApp((s) => s.households[s.active].future.length);
  const { send } = useView.getState();
  const dims = useUi((s) => s.showDims), setDims = useUi((s) => s.setDims);
  const mode = useUi((s) => s.mode);
  const st = useApp.getState();
  const editing = mode === 'home';
  return (
    <>
      {editing && sel && <ObjectBar sel={sel} role={role} />}
      {editing && door && !sel && <DoorBar id={door} role={role} />}
      <div className="tools" role="toolbar" aria-label={t('v4.sp.t.bar')} data-tour="tools">
        {mode !== 'overview' && <><div className="seg" role="group" aria-label={t('v4.sp.t.rep')} style={{ border: 0 }}>
          <button aria-pressed={view === '3d'} aria-label="3D" onClick={() => st.setView('3d')} title={t('v4.sp.t.3d')}><Icon name="cube" size={18} /><span className="tl">3D</span></button>
          <button aria-pressed={view === '2d'} aria-label="Plan" onClick={() => st.setView('2d')} title={t('v4.sp.t.planTip')}><Icon name="plan" size={18} /><span className="tl">{t('v4.sp.t.plan')}</span></button>
        </div>
        <span className="div" /></>}
        <button className="ibtn" onClick={() => send({ kind: 'reset' })} aria-label={t('v4.sp.t.fit')} title={t('v4.sp.t.fit')}><Icon name="fit" size={20} /></button>
        <button className="ibtn" onClick={() => send({ kind: 'zoom', factor: 1 / 1.3 })} aria-label={t('v4.sp.t.zout')} title={t('v4.sp.t.zout')}><Icon name="minus" size={20} /></button>
        <button className="ibtn" onClick={() => send({ kind: 'zoom', factor: 1.3 })} aria-label={t('v4.sp.t.zin')} title={t('v4.sp.t.zin')}><Icon name="plus" size={20} /></button>
        {mode !== 'overview' && <><span className="div" />
        <button className="txt" aria-pressed={dims} aria-label={t('v4.sp.t.dims')} onClick={() => setDims(!dims)} title={t('v4.sp.t.dimsTip')}><Icon name="ruler" size={18} /><span className="tl">{t('v4.sp.t.dims')}</span></button></>}
        <ViewMenu />
        {editing && (past > 0 || future > 0) && <>
          <span className="div" />
          <button className="ibtn" onClick={() => st.undo()} disabled={!past} aria-label={t('common.undo')} title={t('v4.sp.t.undo')}><Icon name="undo" size={20} /></button>
          <button className="ibtn" onClick={() => st.redo()} disabled={!future} aria-label={t('common.redo')} title={t('v4.sp.t.redo')}><Icon name="redo" size={20} /></button>
        </>}
      </div>
    </>
  );
}

/** Less frequent camera controls live behind one button. A real menu: arrow keys move, Escape closes and returns focus, a click elsewhere closes it. */
function ViewMenu() {
  const t = useT();
  const [open, setOpen] = useState(false), [pos, setPos] = useState<{ left: number; bottom: number }>({ left: 0, bottom: 0 });
  const btn = useRef<HTMLButtonElement>(null), list = useRef<HTMLDivElement>(null);
  const items = [
    { k: 'iso', label: t('v4.sp.t.iso'), icon: 'iso', run: () => useView.getState().send({ kind: 'iso' }) },
    { k: 'top', label: t('v4.sp.t.top'), icon: 'top', run: () => useView.getState().send({ kind: 'top' }) },
    { k: 'left', label: t('v4.sp.t.left'), icon: 'rotateL', run: () => useView.getState().send({ kind: 'rotate', dAz: -0.4, dPolar: 0 }) },
    { k: 'right', label: t('v4.sp.t.right'), icon: 'rotate', run: () => useView.getState().send({ kind: 'rotate', dAz: 0.4, dPolar: 0 }) },
  ] as const;
  const close = (refocus = true) => { setOpen(false); if (refocus) btn.current?.focus(); };
  useEffect(() => {
    if (!open) return;
    const b = btn.current, wrap = b?.closest('.stagewrap');
    if (b && wrap) { const r = b.getBoundingClientRect(), w = wrap.getBoundingClientRect(); setPos({ left: Math.max(8, Math.min(r.left - w.left, w.width - 210)), bottom: w.bottom - r.top + 6 }); }
    list.current?.querySelector<HTMLElement>('button')?.focus();
    const away = (e: PointerEvent) => { if (!list.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const onKey = (e: React.KeyboardEvent) => {
    const els = [...(list.current?.querySelectorAll<HTMLElement>('button') ?? [])], i = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); els[(i + 1) % els.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); els[(i - 1 + els.length) % els.length]?.focus(); }
    else if (e.key === 'Tab') setOpen(false);
  };
  return (
    <>
      <button ref={btn} className="txt" aria-haspopup="menu" aria-expanded={open} aria-label={t('v4.sp.t.view')} onClick={() => setOpen((o) => !o)}><Icon name="menu" size={18} /><span className="tl">{t('v4.sp.t.view')}</span></button>
      {open && (
        <div ref={list} className="vmenu" role="menu" aria-label={t('v4.sp.t.view')} style={pos} onKeyDown={onKey}>
          {items.map((i) => <button key={i.k} role="menuitem" onClick={() => { i.run(); close(); }}><Icon name={i.icon} size={18} />{i.label}</button>)}
        </div>
      )}
    </>
  );
}

/** Controls for the selected piece: move in 10 cm steps (arrow keys and handles in the model do the same), turn, remove. A refused move says why, right here. */
function ObjectBar({ sel, role }: { sel: NonNullable<ReturnType<typeof furnitureById>>; role: 'family' | 'clinician' }) {
  const t = useT(), ui = useUi();
  const p = useApp((s) => s.households[s.active].layout[sel.id]);
  const drag = useView((s) => s.drag);
  const st = useApp.getState();
  const movable = !!sel.movable && can(role, 'move-furniture');
  const nudge = (dx: number, dy: number) => { const r = st.nudge(sel.id, dx, dy); if (!r.ok) st.say(r.reason, 'warn'); };
  const why = drag && drag.id === sel.id && !drag.valid ? drag.reason : null;
  return (
    <div className="objbar" role="toolbar" aria-label={t('v4.sp.o.bar', { name: sel.label })}>
      <b>{sel.label}</b><span className="num">{sel.w} × {sel.d} cm{p ? ` · ${p.rot}°` : ''}</span>
      {movable ? (
        <>
          <div className="dpad" role="group" aria-label={t('v4.sp.o.step')}>
            <span /><button className="ibtn" onClick={() => nudge(0, -10)} aria-label={t('v4.sp.o.up')}><Icon name="up" size={18} /></button><span />
            <button className="ibtn" onClick={() => nudge(-10, 0)} aria-label={t('v4.sp.o.left')}><Icon name="left" size={18} /></button>
            <button className="ibtn" onClick={() => nudge(0, 10)} aria-label={t('v4.sp.o.down')}><Icon name="down" size={18} /></button>
            <button className="ibtn" onClick={() => nudge(10, 0)} aria-label={t('v4.sp.o.right')}><Icon name="right" size={18} /></button>
          </div>
          <button className="ibtn" onClick={() => { const r = st.rotate(sel.id); if (!r.ok) st.say(r.reason, 'warn'); }} aria-label={t('v4.sp.o.rot')}><Icon name="rotate" size={18} /></button>
        </>
      ) : <span>{sel.movable ? t('v4.sp.o.ro') : t('v4.sp.o.fixed')}</span>}
      {can(role, 'propose-structural') && <button className="btn sm" onClick={() => ui.ask({ title: t('home.removeAsk', { name: sel.label }), body: '', action: t('common.remove'), run: () => { const r = st.editPlan((pl) => PL.removeFurniture(pl, sel.id)); if (r.ok) st.selectObject(null); } })}>{t('v4.sp.o.remove')}</button>}
      <button className="ibtn" onClick={() => st.selectObject(null)} aria-label={t('v4.sp.o.deselect')}><Icon name="x" size={18} /></button>
      {why && <p className="why" role="status">{t('v4.sp.cantGo', { why })}</p>}
    </div>
  );
}

/** The selected doorway: its recorded opening, edited right here with the same validation as the form, and a drawing of how to measure it. */
function DoorBar({ id, role }: { id: string; role: 'family' | 'clinician' }) {
  const t = useT(), st = useApp.getState();
  const op = useApp((s) => s.households[s.active].plan.openings.find((o) => o.id === id));
  const structural = useApp((s) => s.households[s.active].structural);
  const [how, setHow] = useState(false);
  const rec = openingById(id);
  if (!op || !rec) return null;
  const w = effectiveOpeningWidth(rec, structural);
  return (
    <>
      {how && (
        <div className="howto" role="region" aria-label={t('v4.sp.howTo')}>
          <Figure viewBox="0 0 300 118" title={t('v4.sp.howTo')} desc={t('v4.sp.doorAlt')}>
            <g className="dg-wall" strokeWidth={1.6}><rect x="6" y="62" width="104" height="16" /><rect x="190" y="62" width="104" height="16" /></g>
            <path d="M110 56V84M190 56V84" stroke="var(--terra-ink)" strokeWidth="1.6" strokeDasharray="4 3" />
            <HDim x1={110} x2={190} y={38} tone="terra" label={`${w} cm`} />
            <Label x={58} y={104} size={14}>{t('v4.sp.wall')}</Label><Label x={242} y={104} size={14}>{t('v4.sp.wall')}</Label>
            <Label x={150} y={104} size={14} tone="terra">{t('v4.sp.jamb')}</Label>
          </Figure>
          <p>{t('v4.sp.howDoor')}</p>
          <p className="small faint">{t('v4.sp.howNote')}</p>
        </div>
      )}
      <div className="selbar" role="group" aria-label={op.label}>
        <b>{op.label}</b>
        <LenField label={t('home.doorWidth')} cm={op.width} unit="cm" disabled={!can(role, 'propose-structural')} onCommit={(v) => { const r = st.editPlan((p) => PL.setOpening(p, id, { width: v })); return r.ok ? null : r.reason; }} />
        <button className="btn sm" aria-expanded={how} onClick={() => setHow((v) => !v)}>{t('v4.sp.howTo')}</button>
        <button className="ibtn" onClick={() => selectDoor(null)} aria-label={t('v4.sp.close')}><Icon name="x" size={18} /></button>
      </div>
    </>
  );
}

/** Two synchronized viewers: the original layout and the proposed one, with linked camera and shared zoom. */
function moveWords(id: string, from: { x: number; y: number; rot: number }, to: { x: number; y: number; rot: number }): string {
  const dx = to.x - from.x, dy = to.y - from.y, d = Math.round(Math.hypot(dx, dy)), label = (furnitureById(id)?.label ?? id).toLowerCase();
  const dir = Math.abs(dy) >= Math.abs(dx) ? (dy > 0 ? 'south' : 'north') : dx > 0 ? 'east' : 'west';
  return `${label}${d ? `: ${d} cm ${dir}` : ''}${to.rot !== from.rot ? ', turned' : ''}`;
}

/** Original and proposed, side by side. With no change there is nothing to compare, and the screen says so. */
function CompareStage({ m }: { m: Model }) {
  const { h } = m;
  const ui = useUi();
  const prefs = usePrefs();
  const router = useRouter();
  const [side, setSide] = useState<'before' | 'after'>('after');
  const [wide, setWide] = useState(true);
  const [gl, setGl] = useState(false);
  const [linked, setLinked] = useState(true);
  useEffect(() => {
    setGl(webglAvailable());
    const q = window.matchMedia('(min-width: 901px)'); const f = () => setWide(q.matches); f(); q.addEventListener('change', f);
    return () => q.removeEventListener('change', f);
  }, []);
  const cur = scenarioOf(h), home = baselineLayout();
  const changed = HOUSE.furniture.filter((f) => { const p = h.layout[f.id], o = home[f.id]; return p && (p.x !== o.x || p.y !== o.y || p.rot !== o.rot); });
  const structural = Object.keys(h.structural.openingWidth).length > 0 || h.structural.stepHeight != null;
  // show the journey that actually changed, else the one chosen
  const cmpId = ROUTES.find((r) => m.baseline[r.id] && m.routes[r.id] && m.baseline[r.id]!.status !== m.routes[r.id]!.status)?.id ?? h.routeId;
  const bl = m.baseline[cmpId] ?? null, pr = m.routes[cmpId] ?? null;
  const rest = (r: typeof pr) => r?.from ?? (HOUSE.routes[0] ? anchorPose(HOUSE.routes[0].from, h.layout, h.assumptions) : null);
  const shared = { interactive: false, linked, chair: cur.chair, selectedRoom: h.selectedRoom, selectedObject: null, showRoute: true, showDims: ui.showDims, labels: false, cutaway: prefs.cutaway, reduced: true, playToken: 0, units: prefs.units, lowInterior: true } as const;
  const view = h.viewMode === '2d' || !gl ? '2d' : '3d';
  const ghosts = changed.map((f) => ({ id: f.id, ...home[f.id] }));

  if (!changed.length && !structural) {
    return (
      <div className="fallback" data-testid="compare-empty" style={{ background: 'var(--paper)' }}>
        <div style={{ maxWidth: '34rem' }}>
          <h2 className="h2" style={{ marginBottom: '.6rem' }}>Nothing to compare yet</h2>
          <p className="muted">The original and proposed layouts are the same, because no furniture has moved. Rearrange something that can move, then come back to see what changed and which journeys it affects.</p>
          <div className="row" style={{ justifyContent: 'center', marginTop: '1.4rem' }}>
            <button className="btn" onClick={() => { ui.setCompare(false); const st = useApp.getState(); const blockers = new Set(Object.values(m.routes).flatMap((r) => r?.obstructions.flatMap((o) => o.furnitureIds) ?? [])); const mv = [...HOUSE.furniture].filter((f) => f.movable && f.collide && blockers.has(f.id)).sort((a, b) => a.w * a.d * a.h - b.w * b.d * b.h)[0] ?? HOUSE.furniture.find((f) => f.movable && f.collide); if (mv) { st.selectRoom(mv.room); st.selectObject(mv.id); } router.push('/home'); }} data-testid="try-rearranging">Try rearranging furniture</button>
            <button className="btn quiet" onClick={() => ui.setCompare(false)}>Close</button>
          </div>
        </div>
      </div>
    );
  }
  const newly = ROUTES.filter((r) => m.baseline[r.id]?.status !== 'available' && m.routes[r.id]?.status === 'available').map((r) => r.label);
  const remaining = m.items.filter((i) => i.kind === 'route');
  const viewer = (which: 'before' | 'after') => {
    const before = which === 'before';
    const lay = before ? home : h.layout, st = before ? defaultStructural() : h.structural, rt = before ? bl : pr;
    return (
      <div className="vp" key={which} data-testid={`compare-${which}`}>
        {view === '3d' ? <SceneCanvas id={`cmp-${which}`} {...shared} layout={lay} structural={st} assumptions={h.assumptions} route={rt} rest={rest(rt)} ghosts={before ? undefined : ghosts} />
          : <Plan2D {...shared} layout={lay} structural={st} assumptions={h.assumptions} route={rt} rest={rest(rt)} interactive={false} units={prefs.units} ghostLayout={before ? null : home} title={`${before ? 'Original' : 'Proposed'} layout`} />}
        <div className="vp-label">{before ? 'Original layout' : 'Proposed layout'}<small>{rt ? rt.label : 'Calculating…'}</small></div>
      </div>
    );
  };
  return (
    <div className={`split ${side}`} style={{ bottom: wide ? '6.4rem' : 0 }}>
      {(wide || side === 'before') && viewer('before')}
      {(wide || side === 'after') && viewer('after')}
      {!wide && (
        <div className="tools" role="group" aria-label="Before or after">
          <div className="seg" style={{ border: 0 }}><button aria-pressed={side === 'before'} onClick={() => setSide('before')}>Before</button><button aria-pressed={side === 'after'} onClick={() => setSide('after')}>After</button></div>
          <button className="ibtn" onClick={() => ui.setCompare(false)} aria-label="Close comparison"><Icon name="x" size={18} /></button>
        </div>
      )}
      {wide && (
        <div className="tools" role="toolbar" aria-label="Comparison controls" style={{ bottom: '7.4rem' }}>
          <div className="seg" style={{ border: 0 }}>
            <button aria-pressed={view === '3d'} onClick={() => useApp.getState().setView('3d')}><Icon name="cube" size={18} />3D</button>
            <button aria-pressed={view === '2d'} onClick={() => useApp.getState().setView('2d')}><Icon name="plan" size={18} />Plan</button>
          </div>
          <span className="div" />
          <button className="txt" aria-pressed={linked} onClick={() => setLinked((l) => !l)} data-testid="link-cameras"><Icon name="swap" size={18} />{linked ? 'Cameras linked' : 'Cameras independent'}</button>
          <button className="txt" onClick={() => { const l = useView.getState().link; if (l) useView.getState().setLink({ ...l, from: 'match', n: l.n + 1 }); else useView.getState().send({ kind: 'reset' }); }}>Match view</button>
          <button className="txt" aria-pressed={ui.showDims} onClick={() => ui.setDims(!ui.showDims)}><Icon name="ruler" size={18} />Measurements</button>
          <button className="txt" onClick={() => ui.setCompare(false)}><Icon name="x" size={18} />Close</button>
        </div>
      )}
      <div className="cmp-summary" data-testid="compare-summary">
        <p><b>What changed.</b> {changed.length ? changed.map((f) => moveWords(f.id, home[f.id], h.layout[f.id])).join('; ') : 'No furniture moved.'}{structural ? ' A hypothetical structural change is shown, and it needs professional review.' : ''}</p>
        <p><b>Newly available modeled routes.</b> {newly.length ? newly.join('; ') : 'None.'} <b>Remaining modeled obstructions.</b> {remaining.length ? remaining.map((i) => i.title).join('; ') : 'None found in this model.'}{remaining.some((i) => i.permanent) ? ' Architectural measurements stay unresolved until the geometry itself changes.' : ''}</p>
      </div>
      <span className="sr" data-testid="compare-ready">{pr && bl ? 'ready' : 'pending'} {fmtTime(h.minute)}</span>
    </div>
  );
}

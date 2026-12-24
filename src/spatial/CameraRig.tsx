'use client';
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import { HOUSE, roomById } from '@/domain/house';
import { useView, follow, type ViewCmd } from './view';
import { useReducedMotion } from '@/store/prefs';
import { emit } from '@/store/events';

export const ISO = { az: Math.PI / 4, polar: Math.acos(1 / Math.sqrt(3)) };           // true isometric elevation (35.26 degrees)
export const TOP = { az: 0, polar: 0.02 };
/** Centre of the active home's walls, in metres (x, z). Replaces the old hard-coded centre of the Reyes house. */
export function houseCenter(): { x: number; z: number } {
  const w = HOUSE.walls;
  if (!w.length) return { x: 0, z: 0 };
  const xs = w.flatMap((k) => [k.a.x, k.b.x]), ys = w.flatMap((k) => [k.a.y, k.b.y]);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 200, z: (Math.min(...ys) + Math.max(...ys)) / 200 };
}
const R = 40;
interface Pose { az: number; polar: number; zoom: number; tx: number; ty: number; tz: number }

/** Pixels-per-metre so the whole diorama fits the viewport with air around it. */
export function fitZoom(w: number, h: number, mode: 'iso' | 'top'): number {
  const W = (HOUSE.bounds.x1 - HOUSE.bounds.x0) / 100, D = (HOUSE.bounds.y1 - HOUSE.bounds.y0) / 100;
  if (mode === 'top') return Math.min(w / (W + 1.4), h / (D + 1.4));
  const sw = (W + D) * Math.SQRT1_2, sh = (W + D) * Math.SQRT1_2 * Math.cos(ISO.polar) + 2.7 * Math.sin(ISO.polar);
  return Math.min(w / (sw + 1.4), h / (sh + 1.5));
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const shortest = (from: number, to: number) => { let d = (to - from) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return from + d; };

export function CameraRig({ id, paused = false, linked = false, initial = 'iso', shift = 0, drift = false }: { id: string; paused?: boolean; linked?: boolean; initial?: 'iso' | 'top' | 'wide'; shift?: number; drift?: boolean }) {
  const { camera, size, invalidate } = useThree();
  const ctl = useRef<OrbitImpl | null>(null);
  const tween = useRef<{ from: Pose; to: Pose; t0: number; dur: number } | null>(null);
  const home = useRef(true);
  const applying = useRef(false);
  const reduced = useReducedMotion();
  const seen = useRef(useView.getState().seq);

  const read = (): Pose => {
    const c = ctl.current!;
    return { az: c.getAzimuthalAngle(), polar: c.getPolarAngle(), zoom: camera.zoom, tx: c.target.x, ty: c.target.y, tz: c.target.z };
  };
  const apply = (p: Pose) => {
    const c = ctl.current; if (!c) return;
    applying.current = true;
    const s = Math.sin(p.polar) * R;
    camera.position.set(p.tx + s * Math.sin(p.az), p.ty + Math.cos(p.polar) * R, p.tz + s * Math.cos(p.az));
    camera.zoom = p.zoom; camera.updateProjectionMatrix();
    c.target.set(p.tx, p.ty, p.tz); c.update();
    (window as unknown as { __cam: unknown }).__cam = { zoom: camera.zoom, az: p.az, polar: p.polar, tx: p.tx, tz: p.tz, id };
    applying.current = false;
    invalidate();
  };
  const goTo = (to: Pose, dur = 700) => {
    if (reduced || dur <= 0) { tween.current = null; apply(to); return; }
    const from = read();
    tween.current = { from, to: { ...to, az: shortest(from.az, to.az) }, t0: performance.now(), dur };
    invalidate();
  };
  const homePose = (which: 'iso' | 'top' | 'wide'): Pose => {
    const top = which === 'top', sh = top ? 0 : shift;
    const zoom = fitZoom(size.width * (1 - 2 * sh), size.height, top ? 'top' : 'iso') * (which === 'wide' ? 0.82 : 1);
    // the overview keeps the house in the right-hand part of a full-width canvas: slide the target left along the camera's right vector
    const px = sh * size.width / zoom, az = top ? 0 : ISO.az;
    return { ...(top ? TOP : ISO), zoom, tx: houseCenter().x - 0.5 - Math.cos(az) * px, ty: 0.4, tz: houseCenter().z + Math.sin(az) * px };
  };

  // when the opening film hands the camera back, land exactly on the home view
  const wasPaused = useRef(paused);
  useEffect(() => {
    if (wasPaused.current && !paused && ctl.current && size.width > 50) { home.current = true; apply(homePose(initial)); }
    wasPaused.current = paused;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);

  // initial pose + refit on resize while the camera is still at its home view
  useEffect(() => {
    if (!ctl.current || size.width < 50 || size.height < 50) return;
    if (home.current) { tween.current = null; apply(homePose(initial)); }   // a tween still flying to a pose computed for the old size would undo the refit
    const c = ctl.current, fit = fitZoom(size.width, size.height, 'iso');
    c.minZoom = fit * 0.55; c.maxZoom = fit * 9;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.width, size.height, shift]);

  useEffect(() => {
    const c = ctl.current; if (!c) return;
    const start = () => { tween.current = null; home.current = false; follow.active = false; emit('camera-moved'); };
    const change = () => {
      if (applying.current) return;
      c.target.x = Math.max(-1.5, Math.min(10.5, c.target.x)); c.target.z = Math.max(-1.5, Math.min(9, c.target.z));
      if (linked) { const p = read(); useView.getState().setLink({ az: p.az, polar: p.polar, zoom: p.zoom, tx: p.tx, tz: p.tz, from: id, n: (useView.getState().link?.n ?? 0) + 1 }); }
    };
    c.addEventListener('start', start); c.addEventListener('change', change);
    return () => { c.removeEventListener('start', start); c.removeEventListener('change', change); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked, id]);

  // follow the other viewer
  useEffect(() => useView.subscribe((s, p) => {
    if (!linked || !s.link || s.link === p.link || s.link.from === id || !ctl.current) return;
    apply({ az: s.link.az, polar: s.link.polar, zoom: s.link.zoom, tx: s.link.tx, ty: 0.4, tz: s.link.tz });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [linked, id]);

  // commands from toolbar, keyboard, tutorial
  useEffect(() => useView.subscribe((s) => {
    if (s.seq === seen.current || !s.cmd || !ctl.current || paused) return;
    seen.current = s.seq;
    const c: ViewCmd = s.cmd, cur = read(), fit = fitZoom(size.width, size.height, 'iso');
    if (c.kind === 'iso' || c.kind === 'reset') { home.current = true; goTo(homePose('iso')); }
    else if (c.kind === 'top') goTo(homePose('top'));
    else if (c.kind === 'wide') goTo(homePose('wide'), 1400);
    else if (c.kind === 'room') {
      const r = roomById(c.room), span = Math.max(r.w, r.h) / 100;
      goTo({ ...cur, az: Math.abs(cur.polar) < 0.3 ? 0 : cur.az, polar: Math.max(cur.polar, 0.02) < 0.3 ? 0.02 : Math.min(cur.polar, 1.0), tx: (r.x + r.w / 2) / 100, ty: 0.4, tz: (r.y + r.h / 2) / 100, zoom: Math.min(size.width / (span * 1.7 + 2), size.height / (span * 1.3 + 2), fit * 2.2) });   // gentle: the room fills the view but the house stays in sight
    } else if (c.kind === 'point') goTo({ ...cur, tx: c.x / 100, ty: 0.4, tz: c.y / 100, zoom: Math.min(size.width / (c.span / 100 + 1.4), size.height / (c.span / 100 * 0.8 + 1.4), fit * 4) });
    else if (c.kind === 'zoom') goTo({ ...cur, zoom: Math.max(fit * 0.55, Math.min(fit * 9, cur.zoom * c.factor)) }, 260);
    else if (c.kind === 'rotate') goTo({ ...cur, az: cur.az + c.dAz, polar: Math.max(0.02, Math.min(1.45, cur.polar + c.dPolar)) }, 260);
    else if (c.kind === 'pan') { const k = 1.2 * (fit / cur.zoom) * 2; goTo({ ...cur, tx: cur.tx + (c.dx * Math.cos(cur.az) + c.dz * Math.sin(cur.az)) * k, tz: cur.tz + (-c.dx * Math.sin(cur.az) + c.dz * Math.cos(cur.az)) * k }, 220); }
    if (c.kind !== 'iso' && c.kind !== 'reset') home.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [paused, size.width, size.height, reduced, shift]);   // shift: Home's narrative offset; without it 'reset' framed with a stale (zero) shift

  useFrame((_, dt) => {
    if (drift && home.current && !tween.current && ctl.current && !paused) {                       // a slow, interruptible drift on the Overview
      const p = read(); apply({ ...p, az: p.az + dt * 0.035 * Math.cos(performance.now() / 6000) }); invalidate();
    }
    if (follow.active && !tween.current && ctl.current && !paused) {
      const p = read(), k = Math.min(1, dt * 2.2);
      apply({ ...p, tx: p.tx + (follow.x - p.tx) * k, tz: p.tz + (follow.z - p.tz) * k, zoom: p.zoom + (Math.max(p.zoom, fitZoom(size.width, size.height, 'iso') * 1.9) - p.zoom) * k * 0.5 }); invalidate();
    }
    const t = tween.current; if (!t || !ctl.current) return;
    const u = Math.min(1, (performance.now() - t.t0) / t.dur), e = ease(u);
    apply({ az: lerp(t.from.az, t.to.az, e), polar: lerp(t.from.polar, t.to.polar, e), zoom: Math.exp(lerp(Math.log(t.from.zoom), Math.log(t.to.zoom), e)), tx: lerp(t.from.tx, t.to.tx, e), ty: lerp(t.from.ty, t.to.ty, e), tz: lerp(t.from.tz, t.to.tz, e) });
    if (u >= 1) tween.current = null; else invalidate();
  });

  return (
    <OrbitControls ref={ctl as never} makeDefault enabled={!paused} enableDamping={false} zoomSpeed={0.9} rotateSpeed={0.8} panSpeed={0.9} screenSpacePanning minPolarAngle={0.01} maxPolarAngle={1.46} />
  );
}

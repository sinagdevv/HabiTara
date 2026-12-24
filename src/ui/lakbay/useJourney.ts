'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { HOUSE } from '@/domain/house';
import type { RouteResult } from '@/domain/types';
import { buildTimeline, sample } from '@/spatial/chairPlayer';

/** Progress and room of the chair while it plays, derived from the same timeline the 3D chair uses (same default speed, same dt cap). Updates only when the visible value changes. */
export function useJourney(route: RouteResult | undefined, playing: boolean, paused: boolean, token: number) {
  const tl = useMemo(() => (route && route.path.length ? buildTimeline(route.path) : null), [route]);
  const clock = useRef(0);
  const [s, setS] = useState({ pct: 0, room: '' });
  useEffect(() => { clock.current = 0; setS({ pct: 0, room: '' }); }, [token, route]);
  useEffect(() => {
    if (!playing || !tl) return;
    let raf = 0, last = performance.now();
    const tick = () => {
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!paused) {
        clock.current += dt;
        const p = sample(tl, clock.current), pct = Math.round(Math.min(1, clock.current / tl.total) * 100);
        const room = HOUSE.rooms.find((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h)?.id ?? '';
        setS((o) => (o.pct === pct && (o.room === room || !room) ? o : { pct, room: room || o.room }));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, paused, tl]);
  return s;
}

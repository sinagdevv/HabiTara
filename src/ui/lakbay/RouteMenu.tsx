'use client';
import { useEffect, useId, useRef, useState } from 'react';
import type { RouteDef, RouteId, RouteResult } from '@/domain/types';
import { useT } from '@/i18n';
import { routeArrow, statusKey, tone } from './text';

/** Compact route selector: one button showing the current route, a listbox with each route's status inline. */
export function RouteMenu({ routes, results, current, onPick, signal = 0 }: { signal?: number; routes: RouteDef[]; results: Partial<Record<RouteId, RouteResult>>; current: RouteId; onPick: (id: RouteId) => void }) {
  const t = useT(), uid = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const btn = useRef<HTMLButtonElement>(null), list = useRef<HTMLUListElement>(null);
  const cur = routes.find((r) => r.id === current);
  const show = () => { setActive(Math.max(0, routes.findIndex((r) => r.id === current))); setOpen(true); };
  const close = (refocus = true) => { setOpen(false); if (refocus) btn.current?.focus(); };
  useEffect(() => { if (open) list.current?.focus(); }, [open]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (signal) show(); }, [signal]);
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { const n = e.target as Node; if (!list.current?.contains(n) && !btn.current?.contains(n)) setOpen(false); };
    document.addEventListener('pointerdown', off); return () => document.removeEventListener('pointerdown', off);
  }, [open]);
  const pick = (i: number) => { const r = routes[i]; if (r) onPick(r.id); close(); };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(routes.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(routes.length - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(active); }
    else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); close(e.key === 'Escape'); }
  };
  return (
    <div className="lk-menu" data-tour="routes">
      <span className="lk-lab" id={`${uid}-l`}>{t('v4.lk.pick')}</span>
      <button ref={btn} type="button" className="lk-trig" aria-haspopup="listbox" aria-expanded={open} aria-labelledby={`${uid}-l ${uid}-b`} onClick={() => (open ? close(false) : show())}
        onKeyDown={(e) => { if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); show(); } }}>
        <span id={`${uid}-b`} className="lk-trig-t">{routeArrow(t, cur)}</span>
        <span className="lk-chev" aria-hidden="true" />
      </button>
      {open && (
        <ul ref={list} role="listbox" tabIndex={-1} className="lk-list" aria-labelledby={`${uid}-l`} aria-activedescendant={`${uid}-o${active}`} onKeyDown={key}>
          {routes.map((r, i) => (
            <li key={r.id} id={`${uid}-o${i}`} role="option" aria-selected={r.id === current} className={`lk-opt${i === active ? ' on' : ''}`} onClick={() => pick(i)} onPointerMove={() => setActive(i)}>
              <span className={`dot ${tone(results[r.id])}`} aria-hidden="true" />
              <b>{routeArrow(t, r)}</b>
              <span className="lk-opt-s">{t(statusKey(results[r.id]))}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

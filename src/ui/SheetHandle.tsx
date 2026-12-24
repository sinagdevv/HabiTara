'use client';
import { useRef } from 'react';
import { useUi, type SheetState } from '@/store/ui';
import { useT } from '@/i18n';
import { Icon } from './Icon';

const ORDER: SheetState[] = ['collapsed', 'half', 'full'];
const COLLAPSED_PX = 116;
/** Pixel height a state resolves to (matches the CSS: collapsed ~116px, half 44svh, full 86svh). */
export const sheetPx = (s: SheetState, vh: number) => (s === 'collapsed' ? COLLAPSED_PX : s === 'half' ? vh * 0.44 : vh * 0.86);
/** Pick the state a released drag should settle on: nearest height, nudged by the release velocity (px/ms, up is positive). */
export function settle(heightPx: number, velocity: number, vh: number): SheetState {
  const target = heightPx + velocity * 140;
  return ORDER.reduce((best, s) => (Math.abs(sheetPx(s, vh) - target) < Math.abs(sheetPx(best, vh) - target) ? s : best), 'half' as SheetState);
}

/** Phone bottom sheet grip: drag, tap to cycle, arrow keys, and explicit collapse / expand buttons. When collapsed it also shows the screen title and its one primary action. */
export function SheetHandle({ title }: { title: string }) {
  const t = useT();
  const sheet = useUi((s) => s.sheet), setSheet = useUi((s) => s.setSheet), primary = useUi((s) => s.primary);
  const drag = useRef<{ y0: number; h0: number; t0: number; last: number; lastT: number; moved: boolean; panel: HTMLElement } | null>(null);
  const justDragged = useRef(false);                 // a mouse drag is followed by a click on the grip; that click must not undo the drag
  const idx = ORDER.indexOf(sheet);
  const step = (d: number) => setSheet(ORDER[Math.max(0, Math.min(2, idx + d))]);

  const down = (e: React.PointerEvent<HTMLButtonElement>) => {
    const panel = e.currentTarget.closest('.panel') as HTMLElement | null; if (!panel) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y0: e.clientY, h0: panel.getBoundingClientRect().height, t0: e.timeStamp, last: e.clientY, lastT: e.timeStamp, moved: false, panel };
  };
  const move = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current; if (!d) return;
    const dy = d.y0 - e.clientY;
    if (Math.abs(dy) > 5) d.moved = true;
    if (d.moved) { d.panel.style.setProperty('--sheet-live', `${Math.max(COLLAPSED_PX, Math.min(window.innerHeight * 0.9, d.h0 + dy))}px`); d.panel.style.transition = 'none'; }
    d.last = e.clientY; d.lastT = e.timeStamp;
  };
  const up = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current; drag.current = null; if (!d) return;
    d.panel.style.removeProperty('--sheet-live'); d.panel.style.transition = '';
    if (!d.moved) return;                                   // a tap is handled by onClick
    justDragged.current = true; window.setTimeout(() => { justDragged.current = false; }, 0);
    const dy = d.y0 - e.clientY, v = (d.y0 - e.clientY) / Math.max(1, e.timeStamp - d.t0);
    setSheet(settle(d.h0 + dy, v, window.innerHeight));
    e.preventDefault();
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp') { e.preventDefault(); step(1); } else if (e.key === 'ArrowDown') { e.preventDefault(); step(-1); }
    else if (e.key === 'Home') { e.preventDefault(); setSheet('collapsed'); } else if (e.key === 'End') { e.preventDefault(); setSheet('full'); }
  };
  const labelOf = (s: SheetState) => t(`v4.sheet.${s}`);

  return (
    <div className="sheet-head" data-state={sheet}>
      <div className="sheet-grip-row">
        <button className="sheet-handle" aria-label={t('v4.sheet.grip', { state: labelOf(sheet) })} aria-expanded={sheet !== 'collapsed'} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onClick={() => { if (justDragged.current) return; setSheet(sheet === 'full' ? 'collapsed' : sheet === 'half' ? 'full' : 'half'); }} onKeyDown={key}><span aria-hidden="true" /></button>
        <div className="sheet-steps" role="group" aria-label={t('v4.sheet.size')}>
          <button className="ibtn" aria-label={t('v4.sheet.collapse')} disabled={idx === 0} onClick={() => step(-1)}><Icon name="down" size={18} /></button>
          <button className="ibtn" aria-label={t('v4.sheet.expand')} disabled={idx === 2} onClick={() => step(1)}><Icon name="up" size={18} /></button>
        </div>
      </div>
      <div className="sheet-bar">
        <b className="sheet-title">{title}</b>
        {primary && <button className="btn" onClick={primary.run} disabled={primary.disabled}>{primary.icon && <Icon name={primary.icon} size={16} />}{primary.label}</button>}
      </div>
    </div>
  );
}

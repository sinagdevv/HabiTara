'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { useT } from '@/i18n';
import { usePrefs } from '@/store/prefs';

/** Compact mode indicator ("Gaan · 2D") with an information button that discloses the short explanation. `auto` = WebGL is unavailable, so no way back to 3D. */
export function LiteNotice({ auto, onTry3d }: { auto: boolean; onTry3d?: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const id = useId(), box = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const esc = (e: React.KeyboardEvent) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); btn.current?.focus(); } };
  return (
    <div className="lite-notice" ref={box} onKeyDown={esc}>
      <span className="lite-chip" title={t('gaan.label')}>{t('v4.ga.mode')}</span>
      <button ref={btn} type="button" className="lite-info" aria-expanded={open} aria-controls={open ? id : undefined} aria-label={t('v4.ga.info')} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="8.2" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="10" cy="6.2" r="1.15" fill="currentColor" /><path d="M10 9v5.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
      </button>
      {open && (
        <div className="lite-pop" id={id} role="region" aria-label={t('v4.ga.info')}>
          <p>{t(auto ? 'v4.ga.aboutAuto' : 'v4.ga.about')}</p>
          <p className="lite-legend">{t('v4.ga.legend')}</p>
          <div className="lite-pop-row">
            {!auto && <button type="button" className="btn sm" onClick={() => { usePrefs.getState().set({ lite: false }); onTry3d?.(); }}>{t('gaan.try3d')}</button>}
            <button type="button" className="btn quiet sm" onClick={() => { setOpen(false); btn.current?.focus(); }}>{t('v4.ga.close')}</button>
          </div>
        </div>
      )}
    </div>
  );
}

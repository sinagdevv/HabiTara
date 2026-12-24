'use client';
import { useRef } from 'react';
import { MobilityIllustration, MOBILITY_KEYS, type MobilityKey } from '@/ui/diagrams';
import { useT } from '@/i18n';
import '../profile.css';

/** Six illustrated choices as one radiogroup: arrow keys move + select, Tab enters once, the whole tile is the touch target. */
export function MobilitySelector({ value, onChange, legend }: { value: MobilityKey | null; onChange: (k: MobilityKey) => void; legend: string }) {
  const t = useT(), ref = useRef<HTMLDivElement>(null);
  const tab = value ?? MOBILITY_KEYS[0];
  const key = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + MOBILITY_KEYS.length) % MOBILITY_KEYS.length;
    onChange(MOBILITY_KEYS[n]);
    ref.current?.querySelectorAll<HTMLElement>('[role=radio]')[n]?.focus();
  };
  return (
    <div className="pick" role="radiogroup" aria-label={legend} ref={ref} data-testid="mobility-selector">
      {MOBILITY_KEYS.map((k, i) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} tabIndex={k === tab ? 0 : -1} className="pick-o" onClick={() => onChange(k)} onKeyDown={(e) => key(e, i)} data-testid={`mv-${k}`}>
          <MobilityIllustration kind={k} size={128} />
          <span>{t(`v4.pf.mv.${k}`)}</span>
        </button>
      ))}
    </div>
  );
}

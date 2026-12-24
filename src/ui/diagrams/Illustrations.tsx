import type { ReactNode } from 'react';

// Original line illustrations, 64 x 64, one line weight, soft natural fills (classes .f-sage .f-oak .f-terra .f-honey, set in diagrams.css).
// They are decorative: every caller supplies the visible text label, so they carry aria-hidden.
const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
const Frame = ({ children, size = 64, className = '' }: { children: ReactNode; size?: number; className?: string }) => (
  <svg className={`ill ${className}`} viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false" {...S}>{children}</svg>
);
const Head = ({ x, y, r = 5 }: { x: number; y: number; r?: number }) => <circle cx={x} cy={y} r={r} className="f-oak" />;

export { MobilityIllustration, ActivityIllustration, MOBILITY_KEYS, NEED_KEYS } from './People';
export type { MobilityKey, NeedKey } from './People';

export type PeriodKey = 'morning' | 'midday' | 'afternoon' | 'evening' | 'overnight';
export const PERIOD_KEYS: PeriodKey[] = ['morning', 'midday', 'afternoon', 'evening', 'overnight'];
/** Which part of the day a minute-of-day belongs to: 5-11 morning, 11-14 midday, 14-18 afternoon, 18-22 evening, otherwise overnight. */
export function periodOf(minute: number): PeriodKey {
  const h = (((minute / 60) % 24) + 24) % 24;
  return h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 14 ? 'midday' : h >= 14 && h < 18 ? 'afternoon' : h >= 18 && h < 22 ? 'evening' : 'overnight';
}

const ray = (a: number, r1: number, r2: number, cx = 32, cy = 32) => `M${cx + Math.cos(a) * r1} ${cy + Math.sin(a) * r1}L${cx + Math.cos(a) * r2} ${cy + Math.sin(a) * r2}`;

export function PeriodIcon({ kind, size = 24 }: { kind: PeriodKey; size?: number }) {
  return (
    <Frame size={size}>
      {kind === 'morning' && <><path d="M8 46H56" className="ground" /><path d="M20 46a12 12 0 0 1 24 0" className="f-honey" /><path d={Array.from({ length: 5 }, (_, i) => ray(Math.PI + (i * Math.PI) / 4, 17, 25, 32, 46)).join('')} /></>}
      {kind === 'midday' && <><circle cx="32" cy="32" r="10" className="f-honey" /><path d={Array.from({ length: 8 }, (_, i) => ray((i * Math.PI) / 4, 16, 24)).join('')} /></>}
      {kind === 'afternoon' && <><path d="M8 52H56" className="ground" /><circle cx="40" cy="34" r="9" className="f-honey" /><path d={Array.from({ length: 6 }, (_, i) => ray(-Math.PI * 0.9 + (i * Math.PI * 1.3) / 5, 14, 20, 40, 34)).join('')} /></>}
      {kind === 'evening' && <><path d="M8 48H56" className="ground" /><path d="M18 48a14 14 0 0 1 28 0" className="f-terra" /><path d="M14 40h8M42 40h8M32 24v-6" /></>}
      {kind === 'overnight' && <><path d="M40 14a18 18 0 1 0 12 28A14 14 0 0 1 40 14z" className="f-sage" /><path d="M16 14v6M13 17h6M48 10v4M46 12h4" /></>}
    </Frame>
  );
}

export type StepKey = 'profile' | 'home' | 'routes' | 'schedule' | 'care' | 'review';
export function StepIllustration({ kind, size = 44 }: { kind: StepKey; size?: number }) {
  return (
    <Frame size={size}>
      {kind === 'profile' && <><rect x="12" y="8" width="40" height="48" rx="3" className="f-oak" /><circle cx="32" cy="24" r="6" className="f-sage" /><path d="M21 44c1-7 5-10 11-10s10 3 11 10M22 52h20" /></>}
      {kind === 'home' && <><path d="M8 30L32 10l24 20" /><path d="M13 27v27h38V27" className="f-oak" /><path d="M27 54V38h10v16" className="f-sage" /></>}
      {kind === 'routes' && <><circle cx="14" cy="48" r="5" className="f-sage" /><circle cx="50" cy="16" r="5" className="f-terra" /><path d="M19 47c14 2 6-12 14-16s14 0 12-9" strokeDasharray="1 5" /><path d="M42 24l4-3 3 4" /></>}
      {kind === 'care' && <><rect x="14" y="10" width="36" height="46" rx="4" className="f-oak" /><path d="M22 24h20M22 33h20M22 42h12" /><circle cx="46" cy="46" r="8" className="f-honey" /><path d="M42.5 46l2.5 2.5 4.5-5" /></>}
      {kind === 'schedule' && <><rect x="8" y="12" width="48" height="42" rx="3" className="f-oak" /><path d="M8 24H56M20 8v10M44 8v10" /><circle cx="32" cy="40" r="9" className="f-honey" /><path d="M32 35v5l3 2" /></>}
      {kind === 'review' && <><rect x="14" y="8" width="36" height="48" rx="3" className="f-oak" /><path d="M21 22l4 4 8-9M21 36l4 4 8-9M38 24h6M38 38h6" /></>}
    </Frame>
  );
}

/** A non-photographic avatar: initials on a tone chosen from the name. It never shows a face and never implies a relationship. */
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name.trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase() || '?';
  const tone = ['sage', 'oak', 'honey', 'terra'][[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 4];
  return <span className={`avatar ${tone}`} style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden="true">{initials}</span>;
}

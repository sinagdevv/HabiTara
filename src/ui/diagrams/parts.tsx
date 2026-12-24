import type { ReactNode } from 'react';

/** Shared drafting parts. Colours come from the app tokens so both themes work; stroke widths are constant so every diagram shares one line weight. */
export const LINE = 1.6;

/** Text with a paper halo so labels never fight the linework behind them. */
export function Label({ x, y, children, anchor = 'middle', size = 13, weight = 600, tone = 'ink' }: { x: number; y: number; children: ReactNode; anchor?: 'start' | 'middle' | 'end'; size?: number; weight?: number; tone?: 'ink' | 'terra' | 'muted' }) {
  return <text className={`dg-t ${tone}`} x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight={weight}>{children}</text>;
}

const AH = 5; // arrow head half-length
/** Horizontal dimension line with arrow heads. `draw` animates it into place (the stylesheet disables that for reduced motion). */
export function HDim({ x1, x2, y, label, tone = 'ink', below = false, draw = true }: { x1: number; x2: number; y: number; label?: ReactNode; tone?: 'ink' | 'terra'; below?: boolean; draw?: boolean }) {
  const len = Math.abs(x2 - x1), a = Math.min(x1, x2), b = Math.max(x1, x2);
  return (
    <g className={`dg-dim ${tone}${draw ? ' draw' : ''}`} aria-hidden="true">
      <path d={`M${a} ${y - 6}V${y + 6}M${b} ${y - 6}V${y + 6}`} className="ext" />
      <path d={`M${a} ${y}H${b}`} className="run" pathLength={len} />
      <path d={`M${a + AH} ${y - 3}L${a} ${y}L${a + AH} ${y + 3}M${b - AH} ${y - 3}L${b} ${y}L${b - AH} ${y + 3}`} className="head" />
      {label != null && <Label x={(a + b) / 2} y={below ? y + 19 : y - 9} tone={tone === 'terra' ? 'terra' : 'ink'}>{label}</Label>}
    </g>
  );
}

/** Vertical dimension line. */
export function VDim({ x, y1, y2, label, tone = 'ink', side = 'right', draw = true }: { x: number; y1: number; y2: number; label?: ReactNode; tone?: 'ink' | 'terra'; side?: 'left' | 'right'; draw?: boolean }) {
  const len = Math.abs(y2 - y1), a = Math.min(y1, y2), b = Math.max(y1, y2);
  return (
    <g className={`dg-dim ${tone}${draw ? ' draw' : ''}`} aria-hidden="true">
      <path d={`M${x - 6} ${a}H${x + 6}M${x - 6} ${b}H${x + 6}`} className="ext" />
      <path d={`M${x} ${a}V${b}`} className="run" pathLength={len} />
      <path d={`M${x - 3} ${a + AH}L${x} ${a}L${x + 3} ${a + AH}M${x - 3} ${b - AH}L${x} ${b}L${x + 3} ${b - AH}`} className="head" />
      {label != null && <Label x={side === 'right' ? x + 10 : x - 10} y={(a + b) / 2 + 4} anchor={side === 'right' ? 'start' : 'end'} tone={tone === 'terra' ? 'terra' : 'ink'}>{label}</Label>}
    </g>
  );
}

/** Accessible frame. The text equivalent is always present; `scaleNote` states honestly when a drawing is conceptual. */
export function Figure({ viewBox, title, desc, className = '', children, testid, replayKey }: { viewBox: string; title: string; desc: string; className?: string; children: ReactNode; testid?: string; replayKey?: string | number }) {
  return (
    <svg key={replayKey} className={`dg ${className}`} viewBox={viewBox} role="img" aria-label={`${title}. ${desc}`} data-testid={testid} preserveAspectRatio="xMidYMid meet">
      {children}
    </svg>
  );
}

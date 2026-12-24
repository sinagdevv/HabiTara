import { useId } from 'react';
import { Figure, Label } from '../diagrams';
import { passageBars } from './passage';

export interface PassageLabels { title: string; original: string; proposed: string; chair: string; short: string; fits: string; desc: string }

/** Horizontal passage widths drawn to one scale: original, proposed and the wheelchair width marker. Shortfall is hatched, so it reads in grayscale. */
export function PassageComparison({ originalCm, proposedCm, needCm, labels }: { originalCm: number | null; proposedCm: number | null; needCm: number; labels: PassageLabels }) {
  const id = useId().replace(/:/g, ''), p = passageBars(originalCm, proposedCm, needCm, 215), X = 14, H = 22;
  const row = (y: number, name: string, b: typeof p.original, cm: number | null) => (
    <g>
      <Label x={X} y={y - 7} anchor="start" size={15} tone="muted">{name}</Label>
      <rect x={X} y={y} width={b.w} height={H} className="ay-pw-bar" />
      {b.shortW > 0 && <rect x={X + b.w} y={y} width={b.shortW} height={H} fill={`url(#${id})`} className="ay-pw-short" />}
      <Label x={X + Math.max(b.w, p.need) + 8} y={y + 16} anchor="start" size={15} tone={b.fits ? 'ink' : 'terra'}>
        {cm == null ? labels.fits : `${cm} cm`}
      </Label>
    </g>
  );
  const y1 = 44, y2 = 100, mx = X + p.need;
  return (
    <Figure viewBox="0 0 390 142" title={labels.title} desc={labels.desc} className="ay-pw" testid="passage-comparison">
      <defs><pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" className="ay-pw-hbg" /><line x1="0" y1="0" x2="0" y2="6" className="ay-pw-hl" /></pattern></defs>
      <Label x={mx} y={14} size={15} anchor="middle">{labels.chair}</Label>
      <path d={`M${mx} 20V124`} className="ay-pw-chair" />
      {row(y1, labels.original, p.original, originalCm)}
      {row(y2, labels.proposed, p.proposed, proposedCm)}
      {p.original.shortW > 0 && <Label x={mx} y={y1 + H + 18} anchor="end" size={15} tone="terra">{labels.short}</Label>}
    </Figure>
  );
}

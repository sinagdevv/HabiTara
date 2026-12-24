import type { ReactNode } from 'react';
import { Figure, HDim } from './parts';
import { WheelchairFront, WheelchairSide } from './Wheelchair';
import './wheelchairDimensions.css';

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
export interface WheelchairDimensionsLabels {
  front: string; side: string; widthName: string; lengthName: string; notToScale: string; unknown: string;
  /** Screen-reader sentence for each view, e.g. "Front view. Overall width 64 cm." */
  frontDesc: (v: string) => string; sideDesc: (v: string) => string;
}

/** Front view (width) and side view (length) with live dimension arrows. A null value shows "?" (never zero) and a neutral default drawing.
 *  Inputs are slots, so the caller keeps its own validation and units; each sits directly beside its view. */
export function WheelchairDimensions({ width, length, unit = 'cm', labels, widthInput, lengthInput }: {
  width: number | null; length: number | null; unit?: 'cm' | 'm'; labels: WheelchairDimensionsLabels; widthInput?: ReactNode; lengthInput?: ReactNode;
}) {
  const fmt = (cm: number | null) => (cm == null ? labels.unknown : `${Math.round((unit === 'm' ? cm / 100 : cm) * 100) / 100} ${unit}`);
  const w = clamp(width ?? 64, 40, 90) * 1.9, l = clamp(length ?? 100, 60, 120) * 1.9;
  const fh = w * 1.18, sh = l * 0.86, fx = (300 - w) / 2, sx = (300 - l) / 2, fy = 200 - fh, sy = 200 - sh;
  const unk = (v: number | null) => (v == null ? ' unk' : '');
  return (
    <div className="wcd" data-testid="wheelchair-dimensions">
      <figure className="wcd-view">
        <figcaption><b>{labels.front}</b><span className="small muted">{labels.notToScale}</span></figcaption>
        <Figure viewBox="0 0 300 250" title={labels.front} desc={labels.frontDesc(fmt(width))} className="wcd-svg" testid="wcd-front">
          <WheelchairFront w={w} x={fx} y={fy} />
          <g className={`wcd-dim${unk(width)}`}><HDim x1={fx} x2={fx + w} y={fy + fh + 22} label={fmt(width)} tone="ink" draw={false} below /></g>
        </Figure>
        {widthInput}
      </figure>
      <figure className="wcd-view">
        <figcaption><b>{labels.side}</b><span className="small muted">{labels.notToScale}</span></figcaption>
        <Figure viewBox="0 0 300 250" title={labels.side} desc={labels.sideDesc(fmt(length))} className="wcd-svg" testid="wcd-side">
          <WheelchairSide l={l} x={sx} y={sy} />
          <g className={`wcd-dim${unk(length)}`}><HDim x1={sx} x2={sx + l} y={sy + sh + 24} label={fmt(length)} tone="ink" draw={false} below /></g>
        </Figure>
        {lengthInput}
      </figure>
    </div>
  );
}

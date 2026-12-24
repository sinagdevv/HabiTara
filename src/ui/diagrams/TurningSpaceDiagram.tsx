import { Figure, Label, LINE } from './parts';
import { WheelchairTop } from './Wheelchair';

/** Top view of a turn. Both circle diameters are the engine's own numbers for this route (available turning area, modeled turn footprint);
 *  nothing is assumed about a "standard" turning radius. */
export function TurningSpaceDiagram({ availableCm, neededCm, chairWidthCm, chairLengthCm, labels, title, desc }: {
  availableCm: number; neededCm: number; chairWidthCm: number; chairLengthCm: number;
  labels: { available: string; needed: string; conceptual: string }; title: string; desc: string;
}) {
  const big = Math.max(availableCm, neededCm, 1), s = 150 / big, cx = 130, cy = 112;
  const ra = (availableCm / 2) * s, rn = (neededCm / 2) * s, bad = neededCm > availableCm;
  return (
    <Figure viewBox="0 0 360 236" title={title} desc={desc} className={`dg-turn ${bad ? 'bad' : 'ok'}`}>
      <circle cx={cx} cy={cy} r={ra} className="dg-area" strokeWidth={LINE} />
      <circle cx={cx} cy={cy} r={rn} className="dg-swept" strokeWidth={LINE * 1.2} />
      <WheelchairTop w={chairWidthCm * s} l={chairLengthCm * s} x={cx - (chairWidthCm * s) / 2} y={cy - (chairLengthCm * s) / 2} tone={bad ? 'bad' : 'plain'} />
      <path className="dg-lead" d={`M${cx + ra * 0.71} ${cy - ra * 0.71}L${262} 40`} /><Label x={266} y={38} anchor="start">{labels.available}</Label>
      <path className="dg-lead terra" d={`M${cx + rn * 0.71} ${cy + rn * 0.71}L${262} 188`} /><Label x={266} y={192} anchor="start" tone={bad ? 'terra' : 'ink'}>{labels.needed}</Label>
      <Label x={8} y={226} anchor="start" size={12} weight={500} tone="muted">{labels.conceptual}</Label>
    </Figure>
  );
}

import { Figure, Label, LINE, VDim } from './parts';

/** Side view of an entrance step against the recorded maximum threshold. Both heights are the engine's numbers, drawn to one scale. Nothing else is drawn to scale. */
export function StepDiagram({ stepCm, maxCm, labels, title, desc }: { stepCm: number; maxCm: number; labels: { step: string; max: string }; title: string; desc: string }) {
  const s = 104 / Math.max(stepCm, maxCm, 1), gy = 150, x0 = 150, bad = stepCm > maxCm;
  const sh = stepCm * s, mh = maxCm * s;
  return (
    <Figure viewBox="0 0 360 190" title={title} desc={desc} className={`dg-step ${bad ? 'bad' : 'ok'}`}>
      <path d={`M8 ${gy}H${x0}V${gy - sh}H352`} className="dg-ground" strokeWidth={LINE} />
      <rect x={x0} y={gy - sh} width={202} height={sh} className="dg-slab" />
      <path d={`M40 ${gy - mh}H${x0 + 14}`} className="dg-stop" />
      <VDim x={x0 + 50} y1={gy - sh} y2={gy} label={labels.step} tone={bad ? 'terra' : 'ink'} />
      <VDim x={40} y1={gy - mh} y2={gy} label={labels.max} />
    </Figure>
  );
}

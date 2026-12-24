import { useId } from 'react';
import { clearance } from './clearance';
import { Figure, HDim, Label, LINE } from './parts';
import { WheelchairTop } from './Wheelchair';

export interface ClearanceLabels { opening: string; chair: string; each?: string; stop: string; approach: string; sideA?: string; sideB?: string; whatIf?: string }
export interface ClearanceProps {
  clearCm: number; chairCm: number; chairLengthCm?: number;
  kind?: 'doorway' | 'furniture';
  labels: ClearanceLabels; title: string; desc: string;
  /** Changing this replays the approach animation (e.g. the route id). */
  replayKey?: string | number;
  testid?: string;
}

const W = 360, H = 262, CX = 180, WALL_TOP = 100, WALL_T = 16, SHOWN = 112;

/** Top-down view of a wheelchair meeting a gap: two wall segments (a doorway) or two furniture footprints (a gap between furniture).
 *  The chair is centred on the gap, so a mismatch shows as equal overhang on both sides; that is a drawing convention, not a claim about where the chair would really sit. */
export function ClearanceDiagram({ clearCm, chairCm, chairLengthCm, kind = 'doorway', labels, title, desc, replayKey, testid }: ClearanceProps) {
  const id = useId().replace(/:/g, '');
  const c = clearance(clearCm, chairCm, 190);
  const wallBottom = WALL_TOP + WALL_T;
  const l = (chairLengthCm ?? chairCm * 1.5) * c.scale;
  const stopY = c.fits ? WALL_TOP - 26 : wallBottom;       // fits on width: the chair carries on through; otherwise it stops at the face
  const gx1 = CX - c.gap / 2, gx2 = CX + c.gap / 2, cx1 = CX - c.chair / 2, cx2 = CX + c.chair / 2;
  const bad = !c.fits;
  const left = { x: 6, w: Math.max(0, gx1 - 6) }, right = { x: gx2, w: Math.max(0, W - 6 - gx2) };
  const block = kind === 'furniture';
  return (
    <Figure viewBox={`0 0 ${W} ${H}`} title={title} desc={desc} className={`dg-clear ${bad ? 'bad' : 'ok'}`} testid={testid} replayKey={replayKey}>
      <defs>
        <linearGradient id={`fade${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0.55" stopColor="#fff" /><stop offset="1" stopColor="#000" /></linearGradient>
        <mask id={`mask${id}`} maskUnits="userSpaceOnUse" x="0" y={stopY - 10} width={W} height={SHOWN + 14}><rect x="0" y={stopY - 10} width={W} height={SHOWN + 14} fill={`url(#fade${id})`} /></mask>
        <pattern id={`hatch${id}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--terra-wash)" /><path d="M0 0V6" stroke="var(--terra)" strokeWidth="2" /></pattern>
      </defs>

      {/* walls or furniture */}
      <g className={block ? 'dg-furn' : 'dg-wall'} strokeWidth={LINE}>
        <rect x={left.x} y={WALL_TOP} width={left.w} height={WALL_T} rx={block ? 5 : 0} />
        <rect x={right.x} y={WALL_TOP} width={right.w} height={WALL_T} rx={block ? 5 : 0} />
      </g>
      {labels.sideA && <Label x={left.x + left.w / 2} y={WALL_TOP + WALL_T + 17} size={12} weight={500} tone="muted">{labels.sideA}</Label>}
      {labels.sideB && <Label x={right.x + right.w / 2} y={WALL_TOP + WALL_T + 17} size={12} weight={500} tone="muted">{labels.sideB}</Label>}

      {/* chair, centred on the gap, drawn behind a fade so only its width and the front part show */}
      <g mask={`url(#mask${id})`}>
        <g className="dg-approach" style={{ ['--from' as string]: '64px' }}>
          <WheelchairTop w={c.chair} l={l} x={cx1} y={stopY} tone={bad ? 'bad' : 'plain'} />
        </g>
      </g>

      {/* the mismatch: hatched strips where the chair is wider than the opening (pattern + colour, so it survives grayscale) */}
      {bad && (
        <g className="dg-excess" aria-hidden="true">
          <rect x={cx1} y={WALL_TOP} width={gx1 - cx1} height={WALL_T + 10} fill={`url(#hatch${id})`} stroke="var(--terra)" strokeWidth={1.2} />
          <rect x={gx2} y={WALL_TOP} width={cx2 - gx2} height={WALL_T + 10} fill={`url(#hatch${id})`} stroke="var(--terra)" strokeWidth={1.2} />
        </g>
      )}

      {/* where the modeled chair stops */}
      {bad && <path className="dg-stop" d={`M${cx1 - 16} ${wallBottom}H${cx2 + 16}`} />}

      {/* dimensions */}
      <HDim x1={gx1} x2={gx2} y={30} label={labels.opening} />
      <HDim x1={cx1} x2={cx2} y={64} label={labels.chair} tone={bad ? 'terra' : 'ink'} />
      <g className="dg-ext" aria-hidden="true"><path d={`M${gx1} 36V${WALL_TOP}M${gx2} 36V${WALL_TOP}M${cx1} 70V${stopY}M${cx2} 70V${stopY}`} /></g>
      {bad && labels.each && <Label x={CX} y={WALL_TOP - 8} size={12.5} tone="terra">{labels.each}</Label>}

      {/* direction of movement */}
      <g className="dg-move" aria-hidden="true">
        <path d={`M${W - 34} ${stopY + SHOWN - 14}V${stopY + 60}`} />
        <path d={`M${W - 40} ${stopY + 68}L${W - 34} ${stopY + 58}L${W - 28} ${stopY + 68}`} />
      </g>
      <Label x={W - 34} y={H - 6} size={12} weight={500} tone="muted">{labels.approach}</Label>
      {bad && <Label x={cx1 - 6} y={wallBottom + 38} anchor="end" size={12} weight={700} tone="terra">{labels.stop}</Label>}
      {labels.whatIf && <g><rect x={6} y={H - 26} width={92} height={22} rx={3} className="dg-tag" /><Label x={52} y={H - 11} size={12} weight={700}>{labels.whatIf}</Label></g>}
    </Figure>
  );
}

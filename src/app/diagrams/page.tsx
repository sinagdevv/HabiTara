'use client';
// Diagram specimen sheet: every reusable illustration with sample numbers. Unlinked; used for visual QA and evidence.
import { ClearanceDiagram, TurningSpaceDiagram, WheelchairTop, WheelchairSide, WheelchairFront, Figure, MobilityIllustration, ActivityIllustration, PeriodIcon, StepIllustration, Avatar, MOBILITY_KEYS, NEED_KEYS, PERIOD_KEYS } from '@/ui/diagrams';

const labels = (o: string, c: string, each: string) => ({ opening: `Doorway ${o}`, chair: `Wheelchair ${c}`, each, stop: 'Stops here', approach: 'Approach' });
export default function Page() {
  return (
    <div className="stack" style={{ maxWidth: 1100 }}>
      <h1 className="h2">Diagram specimens</h1>
      <div className="row" style={{ alignItems: 'flex-start', gap: '1.5rem' }}>
        <div style={{ flex: '1 1 320px' }}><ClearanceDiagram clearCm={60} chairCm={68} chairLengthCm={105} labels={labels('60 cm', '68 cm', '4 cm each side')} title="Doorway" desc="Doorway 60 cm, wheelchair 68 cm, 8 cm too narrow." /></div>
        <div style={{ flex: '1 1 320px' }}><ClearanceDiagram kind="furniture" clearCm={57.5} chairCm={62} chairLengthCm={105} labels={{ ...labels('57.5 cm', '62 cm', '2.25 cm each side'), opening: 'Space 57.5 cm', sideA: 'Wall', sideB: 'Table' }} title="Furniture gap" desc="Gap 57.5 cm, wheelchair 62 cm." /></div>
        <div style={{ flex: '1 1 320px' }}><ClearanceDiagram clearCm={80} chairCm={68} chairLengthCm={105} labels={{ ...labels('80 cm', '68 cm', ''), whatIf: 'What-if' }} title="What-if" desc="Doorway 80 cm, wheelchair 68 cm." /></div>
      </div>
      <div className="row" style={{ alignItems: 'flex-start', gap: '1.5rem' }}>
        <div style={{ flex: '1 1 320px' }}><TurningSpaceDiagram availableCm={120} neededCm={150} chairWidthCm={68} chairLengthCm={105} labels={{ available: '120 cm area', needed: '150 cm turn', conceptual: 'Drawn from this route' }} title="Turn" desc="Turn needs 150 cm, 120 cm available." /></div>
        <div style={{ flex: '1 1 320px' }}><Figure viewBox="0 0 360 200" title="Wheelchair views" desc="Top, side and front views"><WheelchairTop w={34} l={52} x={20} y={20} /><WheelchairSide l={120} x={90} y={30} /><WheelchairFront w={70} x={250} y={20} /></Figure></div>
      </div>
      <div className="row" style={{ gap: '1rem' }}>{MOBILITY_KEYS.map((k) => <div key={k} style={{ textAlign: 'center' }}><MobilityIllustration kind={k} size={96} /><div className="small">{k}</div></div>)}</div>
      <div className="row" style={{ gap: '1rem' }}>{NEED_KEYS.map((k) => <div key={k} style={{ textAlign: 'center' }}><ActivityIllustration kind={k} size={80} /><div className="small">{k}</div></div>)}</div>
      <div className="row" style={{ gap: '1rem' }}>{PERIOD_KEYS.map((k) => <div key={k} style={{ textAlign: 'center' }}><PeriodIcon kind={k} size={48} /><div className="small">{k}</div></div>)}
        {(['profile', 'home', 'routes', 'schedule', 'review'] as const).map((k) => <div key={k} style={{ textAlign: 'center' }}><StepIllustration kind={k} size={64} /><div className="small">{k}</div></div>)}
        <Avatar name="Andrea Reyes" size={48} /><Avatar name="Miguel" size={48} /></div>
    </div>
  );
}

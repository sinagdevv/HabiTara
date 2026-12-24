import type { Obstruction } from '@/domain/types';
import { clearance } from '@/ui/diagrams/clearance';

/** What the diagram for one engine obstruction needs. Every number is the engine's own; nothing is invented here. */
export type ObstructionFigure =
  | { type: 'gap'; kind: 'doorway' | 'furniture'; clearCm: number; chairCm: number; diffCm: number }
  | { type: 'turn'; availableCm: number; neededCm: number; diffCm: number }
  | { type: 'step'; stepCm: number; maxCm: number; diffCm: number };

const r1 = (n: number) => Math.round(n * 10) / 10;

export function figureOf(o: Obstruction): ObstructionFigure | null {
  if (o.kind === 'doorway' || o.kind === 'furniture-gap') return { type: 'gap', kind: o.kind === 'doorway' ? 'doorway' : 'furniture', clearCm: o.clearCm, chairCm: o.requiredCm, diffCm: r1(o.shortfallCm) };
  if (o.kind === 'turning') return { type: 'turn', availableCm: o.clearCm, neededCm: o.requiredCm, diffCm: r1(o.shortfallCm) };
  if (o.kind === 'step') return { type: 'step', stepCm: o.requiredCm, maxCm: o.clearCm, diffCm: r1(o.shortfallCm) };
  return null;
}

/** Width comparison for a what-if. `widthFits` is a width comparison only; whether the journey passes is the engine's route result. */
export function compareWidth(openingCm: number, chairCm: number) {
  const c = clearance(openingCm, chairCm);
  return { diffCm: c.diffCm, widthFits: c.fits };
}

/** "Bedroom to bathroom" ids are "<from>-<to>"; returns the two endpoint keys or null for custom ids. */
export const endpointsOf = (id: string): [string, string] | null => {
  const p = id.split('-');
  return p.length === 2 ? [p[0], p[1]] : null;
};

/** Strip a trailing ".0" so 8 reads "8 cm" and 4.5 reads "4.5 cm". */
export const cm = (v: number) => `${r1(v)} cm`;

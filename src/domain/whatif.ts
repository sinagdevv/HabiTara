import type { Assumptions, House, Obstruction, RouteResult, Structural } from './types';
import { effectiveOpeningWidth } from './house';

// Hypothetical (what-if) overlays never overwrite recorded values: they live in `structural.openingWidth` (doors) and
// `assumptions.wheelchairWidth` (equipment width). These helpers describe what differs and what the outcome change is.
export interface WidthRow { label: string; recorded: number; hypothetical: number }
export interface WhatIfSummary {
  active: boolean;
  rows: WidthRow[];                 // every value that differs from the record
  outcome: 'same' | 'improved' | 'worsened' | 'different';
  before: string; after: string;    // result labels
  remaining: Obstruction[];         // obstructions still present in the hypothetical result
}

export function hypotheticalRows(house: House, structural: Structural, assumptions: Assumptions, recordedChairWidth: number | null): WidthRow[] {
  const rows: WidthRow[] = [];
  for (const o of house.openings) {
    if (o.kind === 'window') continue;
    const w = effectiveOpeningWidth(o, structural);
    if (w !== o.width) rows.push({ label: o.label, recorded: o.width, hypothetical: w });
  }
  if (assumptions.wheelchairWidth != null && recordedChairWidth != null && assumptions.wheelchairWidth !== recordedChairWidth)
    rows.push({ label: 'Wheelchair width', recorded: recordedChairWidth, hypothetical: assumptions.wheelchairWidth });
  if (structural.stepHeight != null && house.step && structural.stepHeight !== house.step.height) rows.push({ label: 'Entrance step height', recorded: house.step.height, hypothetical: structural.stepHeight });
  return rows;
}

const blocked = (r: RouteResult) => r.status === 'obstructed' || r.status === 'noroute';

/** Recorded result versus hypothetical result for one journey. A hypothetical never forces success: remaining obstructions are listed. */
export function summarizeWhatIf(rows: WidthRow[], before: RouteResult | undefined, after: RouteResult | undefined): WhatIfSummary {
  if (!before || !after) return { active: rows.length > 0, rows, outcome: 'same', before: before?.label ?? '', after: after?.label ?? '', remaining: [] };
  const sig = (r: RouteResult) => `${r.status}|${r.obstructions.map((o) => `${o.kind}:${o.clearCm}:${o.requiredCm}`).join(',')}`;
  const outcome = sig(before) === sig(after) ? 'same' : blocked(before) && !blocked(after) ? 'improved' : !blocked(before) && blocked(after) ? 'worsened' : 'different';
  return { active: rows.length > 0, rows, outcome, before: before.label, after: after.label, remaining: after.obstructions.filter((o) => o.kind !== 'start' && o.kind !== 'destination') };
}

import type { Assumptions, Layout, Structural, Wheelchair } from './types';
import { baselineLayout, defaultAssumptions, defaultStructural } from './house';
import type { Scenario } from './obstacles';
import { equipmentState } from './equipment';
import type { Household } from '@/store/model';
import { houseOf } from '@/store/model';

/** A nominal wheelchair footprint used ONLY to draw a ghost glyph when no real dimensions exist. It is never used to plan a route. */
export const TEMPLATE_CHAIR: Wheelchair = { width: 66, length: 104, margin: 0, maxThreshold: 2 };
// Kept for tests and for the Reyes demonstration inputs (recorded width 68 cm, length 105 cm).
export const DEFAULT_CHAIR: Wheelchair = { width: 68, length: 105, margin: 0, maxThreshold: 2 };

export function makeScenario(layout: Layout = baselineLayout(), structural: Structural = defaultStructural(), assumptions: Assumptions = defaultAssumptions(), chair: Wheelchair = DEFAULT_CHAIR): Scenario {
  const c = assumptions.wheelchairWidth ? { ...chair, width: assumptions.wheelchairWidth } : chair;
  return { layout, structural, assumptions, chair: c };
}

/** The scenario for a household. Geometry comes from the household's own plan; equipment from its recorded profile. */
export function scenarioOf(h: Household): Scenario {
  const st = equipmentState(h.profile.equipment, h.assumptions);
  return { layout: h.layout, structural: h.structural, assumptions: h.assumptions, chair: st.kind === 'ok' ? st.chair : TEMPLATE_CHAIR };
}
export { houseOf };

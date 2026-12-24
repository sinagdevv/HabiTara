// Pure proportions for the passage-width diagram. Inputs are real centimetres from the route planner.
// A null opening means the planner found no narrow spot on the route: the bar is then drawn at the wheelchair width and marked "at least".
export interface PassageBar { cm: number | null; atLeast: boolean; w: number; shortW: number; fits: boolean }
export interface Passage { scale: number; need: number; original: PassageBar; proposed: PassageBar }

const bar = (cm: number | null, need: number, scale: number): PassageBar => {
  const shown = cm ?? need, w = shown * scale;
  return { cm, atLeast: cm == null, w, shortW: Math.max(0, need - shown) * scale, fits: cm == null || cm >= need };
};

/** `span` is the drawing width given to the widest of the three numbers. */
export function passageBars(originalCm: number | null, proposedCm: number | null, needCm: number, span = 260): Passage {
  const scale = span / Math.max(originalCm ?? 0, proposedCm ?? 0, needCm, 1);
  return { scale, need: needCm * scale, original: bar(originalCm, needCm, scale), proposed: bar(proposedCm, needCm, scale) };
}

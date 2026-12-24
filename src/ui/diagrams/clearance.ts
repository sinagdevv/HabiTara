// Pure geometry for the clearance diagrams. Everything is derived from two real numbers (opening and chair width, cm);
// nothing here knows about a particular household.
export interface Clearance {
  scale: number;          // drawing units per cm
  gap: number;            // opening width, drawing units
  chair: number;          // chair width, drawing units
  overhang: number;       // chair beyond the opening on EACH side when centred, drawing units
  diffCm: number;         // chair - opening (positive = too narrow); rounded to 0.5 cm like the engine
  fits: boolean;          // width comparison only: a passing width never means a passing route
}

const half = (n: number) => Math.round(n * 2) / 2;

/** `span` is the drawing width (units) that the larger of the two widths may occupy. */
export function clearance(clearCm: number, requiredCm: number, span = 200): Clearance {
  const big = Math.max(clearCm, requiredCm, 1);
  const scale = span / big;
  const diffCm = half(requiredCm - clearCm);
  return { scale, gap: clearCm * scale, chair: requiredCm * scale, overhang: Math.max(0, (requiredCm - clearCm) / 2) * scale, diffCm, fits: diffCm <= 0 };
}

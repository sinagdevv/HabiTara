import { describe, expect, it } from 'vitest';
import { clearance } from './clearance';

describe('clearance geometry', () => {
  it('uses the real widths: 60 cm door, 68 cm chair', () => {
    const c = clearance(60, 68, 204);
    expect(c.diffCm).toBe(8);
    expect(c.fits).toBe(false);
    expect(c.chair / c.scale).toBeCloseTo(68);
    expect(c.gap / c.scale).toBeCloseTo(60);
    // the two overhangs together equal the whole mismatch
    expect((c.overhang * 2) / c.scale).toBeCloseTo(8);
  });
  it('furniture gap: 57.5 vs 62 is 4.5 cm', () => { expect(clearance(57.5, 62).diffCm).toBe(4.5); });
  it('a wider opening fits on width alone and has no overhang', () => {
    const c = clearance(80, 68); expect(c.fits).toBe(true); expect(c.overhang).toBe(0); expect(c.diffCm).toBe(-12);
  });
});

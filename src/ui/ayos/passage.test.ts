import { describe, expect, it } from 'vitest';
import { passageBars } from './passage';

describe('passageBars', () => {
  it('scales the widest number to the span and marks the shortfall', () => {
    const p = passageBars(57.5, null, 62, 310);
    expect(p.scale).toBe(5);
    expect(p.need).toBe(310);
    expect(p.original.w).toBe(287.5);
    expect(p.original.shortW).toBe(22.5);
    expect(p.original.fits).toBe(false);
  });
  it('draws an unobstructed side at the wheelchair width with no shortfall', () => {
    const p = passageBars(57.5, null, 62);
    expect(p.proposed).toMatchObject({ cm: null, atLeast: true, shortW: 0, fits: true });
    expect(p.proposed.w).toBeCloseTo(p.need);
  });
  it('a wider-than-chair opening fits and sets the scale', () => {
    const p = passageBars(40, 80, 62, 160);
    expect(p.scale).toBe(2);
    expect(p.proposed.fits).toBe(true);
    expect(p.original.shortW).toBe(44);
  });
});

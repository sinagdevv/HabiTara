import { describe, expect, it } from 'vitest';
import type { Obstruction } from '@/domain/types';
import { compareWidth, endpointsOf, figureOf } from './derive';

const base = { id: 'x', at: { x: 0, y: 0 }, a: { x: 0, y: 0 }, b: { x: 0, y: 0 }, obstacleIds: [], furnitureIds: [], permanent: true, message: '' };
describe('lakbay derive', () => {
  it('door 60 vs chair 68 is 8 cm', () => {
    const f = figureOf({ ...base, kind: 'doorway', clearCm: 60, requiredCm: 68, shortfallCm: 8 });
    expect(f).toEqual({ type: 'gap', kind: 'doorway', clearCm: 60, chairCm: 68, diffCm: 8 });
  });
  it('furniture gap 57.5 vs 62 is 4.5 cm', () => {
    const f = figureOf({ ...base, kind: 'furniture-gap', clearCm: 57.5, requiredCm: 62, shortfallCm: 4.5 } as Obstruction);
    expect(f).toMatchObject({ type: 'gap', kind: 'furniture', diffCm: 4.5 });
  });
  it('turning uses engine numbers only; start has no figure', () => {
    expect(figureOf({ ...base, kind: 'turning', clearCm: 120, requiredCm: 150, shortfallCm: 30 })).toEqual({ type: 'turn', availableCm: 120, neededCm: 150, diffCm: 30 });
    expect(figureOf({ ...base, kind: 'start', clearCm: 0, requiredCm: 0, shortfallCm: 0 })).toBeNull();
  });
  it('a passing width is only a width result', () => {
    expect(compareWidth(80, 68)).toEqual({ diffCm: -12, widthFits: true });
    expect(compareWidth(60, 68).widthFits).toBe(false);
  });
  it('splits route ids', () => { expect(endpointsOf('bedroom-bathroom')).toEqual(['bedroom', 'bathroom']); expect(endpointsOf('journey')).toBeNull(); });
});

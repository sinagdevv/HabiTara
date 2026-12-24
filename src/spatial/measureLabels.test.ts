import { describe, it, expect } from 'vitest';
import { uniqueMeasurements, relevantObstructions } from './measureLabels';
import type { Obstruction } from '@/domain/types';

const ob = (id: string, over: Partial<Obstruction> = {}): Obstruction => ({ id, kind: 'furniture-gap', at: { x: 0, y: 0 }, a: { x: 0, y: 0 }, b: { x: 0, y: 0 }, clearCm: 57.5, requiredCm: 62, shortfallCm: 4.5, obstacleIds: [], furnitureIds: [], permanent: false, message: '', ...over });

describe('measurement labels', () => {
  it('the Santos table gap found at two pinch points is labelled once', () => {
    const list = [ob('a', { furnitureIds: ['dining-set'] }), ob('b', { furnitureIds: ['dining-set', 'sofa'] })];
    expect(uniqueMeasurements(list).map((o) => o.id)).toEqual(['a']);
  });
  it('different numbers or kinds are kept', () => {
    expect(uniqueMeasurements([ob('a'), ob('b', { clearCm: 60 }), ob('c', { kind: 'doorway' })])).toHaveLength(3);
  });
  it('only the selection is annotated', () => {
    const list = [ob('a', { furnitureIds: ['dining-set'], at: { x: 260, y: 110 } }), ob('d', { kind: 'doorway', openingId: 'bath', at: { x: 50, y: 50 } })];
    expect(relevantObstructions(list, { object: 'sofa', door: null, room: null })).toEqual([]);
    expect(relevantObstructions(list, { object: 'dining-set', door: null, room: null }).map((o) => o.id)).toEqual(['a']);
    expect(relevantObstructions(list, { object: null, door: 'bath', room: null }).map((o) => o.id)).toEqual(['d']);
    expect(relevantObstructions(list, { object: null, door: null, room: { x: 0, y: 0, w: 100, h: 100 } }).map((o) => o.id)).toEqual(['d']);
    expect(relevantObstructions(list, { object: null, door: null, room: null })).toEqual([]);
  });
});

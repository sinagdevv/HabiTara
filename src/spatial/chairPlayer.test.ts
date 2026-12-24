import { describe, it, expect } from 'vitest';
import { buildTimeline, sample } from './chairPlayer';
import type { PathKey } from '@/domain/types';

const keys: PathKey[] = [
  { x: 0, y: 0, h: 0, s: 0, move: 'fwd' }, { x: 100, y: 0, h: 0, s: 100, move: 'fwd' },
  { x: 100, y: 0, h: Math.PI / 2, s: 100, move: 'turn' }, { x: 100, y: 100, h: Math.PI / 2, s: 200, move: 'fwd' },
];

describe('chair playback', () => {
  const tl = buildTimeline(keys);
  it('starts at the first key and ends on the last', () => {
    const a = sample(tl, 0), z = sample(tl, tl.total + 1);
    expect([a.x, a.y]).toEqual([0, 0]);
    expect(z.x).toBeCloseTo(100); expect(z.y).toBeCloseTo(100); expect(z.done).toBe(true);
  });
  it('wheel roll is integrated: 200 cm driven in total, and the wheels counter-rotate by the turn', () => {
    const z = sample(tl, tl.total);
    expect((z.rollL + z.rollR) / 2).toBeCloseTo(200, 3);
    expect(z.rollL - z.rollR).toBeCloseTo(Math.PI / 2 * 62, 3);       // 90 degree turn across a 62 cm track
    const early = sample(tl, tl.total * 0.1);
    expect(early.rollL).toBeCloseTo(early.rollR); expect(early.rollL).toBeGreaterThan(0);
  });
  it('heading only changes while turning', () => {
    expect(sample(tl, tl.total * 0.1).h).toBe(0);
    expect(sample(tl, tl.total).h).toBeCloseTo(Math.PI / 2);
  });
  it('never moves backwards along a forward path', () => {
    let last = -1;
    for (let t = 0; t <= tl.total; t += tl.total / 50) { const s = sample(tl, t); expect(s.x + s.y).toBeGreaterThanOrEqual(last - 1e-6); last = s.x + s.y; }
  });
  it('a single key (nothing to move) is a stationary, finished pose', () => {
    const one = buildTimeline([keys[0]]);
    expect(sample(one, 5).done).toBe(true);
  });
});

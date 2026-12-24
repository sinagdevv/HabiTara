import { describe, it, expect } from 'vitest';
import { arrowsAlong, fitLines, footprintBox, placeLabel, scaleBarCm } from './geometry';

describe('plan2d geometry', () => {
  const room = { x: 0, y: 0, w: 300, h: 200 };
  it('footprintBox swaps width and depth for quarter turns', () => {
    const b = footprintBox(100, 100, 80, 40, 90);
    expect(Math.round(b.w)).toBe(40); expect(Math.round(b.h)).toBe(80);
  });
  it('label takes the top centre when it is free and stays inside the room', () => {
    const p = placeLabel(room, 100, 20, []);
    expect(p.clear).toBe(true); expect(p.x).toBe(150); expect(p.y).toBeGreaterThanOrEqual(10);
  });
  it('label moves off furniture', () => {
    const p = placeLabel(room, 100, 20, [{ x: 90, y: 0, w: 120, h: 40 }]);
    expect(p.clear).toBe(true); expect(p.y).toBeGreaterThan(40);
  });
  it('wraps long names to two lines and truncates a single long word', () => {
    expect(fitLines('Dining room', 50, 13).lines).toEqual(['Dining', 'room']);
    expect(fitLines('Kitchen', 200, 13).lines).toEqual(['Kitchen']);
    expect(fitLines('Pamamahinga', 40, 13).lines[0].endsWith('\u2026')).toBe(true);
  });
  it('arrows follow the path direction', () => {
    const a = arrowsAlong([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }], 50);
    expect(a.length).toBe(4); expect(a[0].deg).toBe(0); expect(a[a.length - 1].deg).toBe(90);
    expect(arrowsAlong([{ x: 0, y: 0 }], 50)).toEqual([]);
  });
  it('scale bar is a round length of a readable width', () => {
    expect(scaleBarCm(0.4)).toBe(200); expect(scaleBarCm(2)).toBe(50);
  });
});

import { describe, expect, it } from 'vitest';
import { mobilityKeyOf, mobilityPatch, toggleAssist, stepsFor } from './mapping';

describe('profile mapping', () => {
  it('derives the choice from stored data', () => {
    expect(mobilityKeyOf('unsure', 'unsure')).toBeNull();
    expect(mobilityKeyOf('wheelchair', 'wheelchair')).toBe('wheelchair');
    expect(mobilityKeyOf('assisted', 'walker')).toBe('walker');
    expect(mobilityKeyOf('independent', 'none')).toBe('independent');
    expect(mobilityKeyOf('unsure', 'cane')).toBe('other');
  });
  it('does not rewrite data when the implied choice is re-picked', () => {
    expect(mobilityPatch('other', 'other', 'cane')).toBeNull();
    expect(mobilityPatch('crutches', 'unsure', 'unsure')).toEqual({ movement: 'crutches', equipment: 'crutches' });
  });
  it('toggles help areas, with unknown exclusive', () => {
    expect(toggleAssist([], 'bed')).toEqual(['bed']);
    expect(toggleAssist(['bed'], 'bed')).toEqual([]);
    expect(toggleAssist(['bed'], 'unknown')).toEqual(['unknown']);
    expect(toggleAssist(['unknown'], 'meals')).toEqual(['meals']);
  });
  it('shows the measurement step only for a wheelchair', () => {
    expect(stepsFor('wheelchair')).toContain(3);
    expect(stepsFor('walker')).not.toContain(3);
  });
});

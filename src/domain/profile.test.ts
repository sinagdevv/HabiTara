import { describe, it, expect } from 'vitest';
import { parseMeasure, unconfirmed, summarize, daysUntil } from './profile';
import { emptyProfile, emptyPlanning, freshDemo } from '@/store/model';

describe('parseMeasure', () => {
  it('blank is unknown, never zero', () => { expect(parseMeasure('  ', 'cm')).toEqual({ ok: true, cm: null }); });
  it('rejects zero, text and implausible values', () => {
    expect(parseMeasure('0', 'cm')).toEqual({ ok: false, reason: 'zero' });
    expect(parseMeasure('abc', 'cm')).toEqual({ ok: false, reason: 'nan' });
    expect(parseMeasure('5', 'cm')).toEqual({ ok: false, reason: 'range' });
    expect(parseMeasure('250', 'cm')).toEqual({ ok: false, reason: 'range' });
  });
  it('converts metres and accepts a decimal comma', () => { expect(parseMeasure('0,68', 'm')).toEqual({ ok: true, cm: 68 }); expect(parseMeasure('68', 'cm')).toEqual({ ok: true, cm: 68 }); });
});

describe('unconfirmed and summary', () => {
  it('an empty profile lists its gaps and a diagnosis changes nothing', () => {
    const p = emptyProfile(), a = unconfirmed(p);
    expect(a).toContain('movement'); expect(a).toContain('equipment-type');
    expect(unconfirmed({ ...p, condition: 'stroke' })).toEqual(a);
  });
  it('wheelchair with unknown width is a missing measurement', () => {
    const p = { ...emptyProfile(), equipment: { ...emptyProfile().equipment, type: 'wheelchair' as const, length: 100 } };
    expect(unconfirmed(p)).toContain('equipment-width');
    expect(summarize(p, emptyPlanning()).equipment.state).toBe('missing');
  });
  it('walker is unsupported, not a wheelchair', () => {
    const p = { ...emptyProfile(), equipment: { ...emptyProfile().equipment, type: 'walker' as const, width: 60, length: 60 } };
    expect(summarize(p, emptyPlanning()).equipment.state).toBe('unsupported');
  });
  it('Reyes demo: recorded wheelchair, budget 5000', () => {
    const h = freshDemo('reyes'), s = summarize(h.profile, h.planning);
    expect(s.equipment).toMatchObject({ state: 'ok', width: 68 }); expect(s.constraints.budget).toBe(5000);
  });
});

describe('daysUntil', () => {
  it('handles unset, simulated and real dates', () => {
    expect(daysUntil('')).toBeNull(); expect(daysUntil('simulated:+1')).toBe(1);
    expect(daysUntil('2026-12-21', new Date(2026, 11, 20, 15))).toBe(1);
  });
});

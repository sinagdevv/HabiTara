import { describe, it, expect } from 'vitest';
import { budgetSummary, structuralNote, purchaseStatement } from './budget';
import { emptyPlanning, type Planning } from '@/store/model';

const P = (o: Partial<Planning>): Planning => ({ ...emptyPlanning(), ...o });
const line = (id: string, kind: Planning['costs'][number]['kind'], amount: number | null) => ({ id, label: id, kind, amount, note: '' });

describe('budget integrity', () => {
  it('a zero budget stays zero and any known purchase is over budget', () => {
    expect(budgetSummary(P({ budget: '0' })).remaining).toBe(0);
    const s = budgetSummary(P({ budget: '0', costs: [line('a', 'purchase', 100)] }));
    expect(s.remaining).toBe(-100); expect(s.overBudget).toBe(true);
  });
  it('unknown costs are listed and never counted as zero', () => {
    const s = budgetSummary(P({ budget: '2000', costs: [line('a', 'labor', null), line('b', 'purchase', 500)] }));
    expect(s.unknown.map((c) => c.id)).toEqual(['a']); expect(s.unknownByKind.labor).toBe(1);
    expect(s.knownTotal).toBe(500); expect(s.remaining).toBe(1500);
  });
  it('separates purchases from labor and transport (manual entry)', () => {
    const s = budgetSummary(P({ budget: 'custom', budgetCustom: 1500, costs: [line('p', 'purchase', 300), line('l', 'labor', 200), line('t', 'transport', 100)] }));
    expect(s.purchaseKnown).toBe(300); expect(s.otherKnown).toBe(300); expect(s.remaining).toBe(900);
  });
  it('prefer not to specify gives no remaining figure and is never over budget', () => {
    const s = budgetSummary(P({ budget: 'unspecified', costs: [line('p', 'purchase', 99999)] }));
    expect(s.remaining).toBeNull(); expect(s.overBudget).toBe(false);
  });
  it('furniture-only plans record no purchases', () => {
    expect(purchaseStatement(P({}))).toBe('none-recorded'); expect(purchaseStatement(P({ costs: [line('x', 'purchase', null)] }))).toBe('recorded');
  });
  it('rental restrictions: not-permitted forbids, unknown needs asking', () => {
    expect(structuralNote('not-permitted').allowed).toBe(false);
    expect(structuralNote('unknown').allowed).toBeNull(); expect(structuralNote('unknown').needsPermission).toBe(true);
    expect(structuralNote('permitted').needsPermission).toBe(false);
  });
});

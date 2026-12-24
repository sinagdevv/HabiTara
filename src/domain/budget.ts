import type { CostKind, Planning, StructuralRule } from '@/store/model';
import { budgetAmount } from '@/store/model';

// Ayos budget arithmetic. Every figure is the family's own estimate. An unknown cost is null and is never counted as zero;
// nothing here invents a price, quotes construction, or ranks options by price.
export interface BudgetSummary {
  budget: number | null;                 // null = not specified
  purchaseKnown: number;                 // planned purchase total (known amounts of kind 'purchase')
  otherKnown: number;                    // known labor, transport and other amounts
  knownTotal: number;
  remaining: number | null;              // null when no budget is specified
  overBudget: boolean;
  unknown: Planning['costs'];            // lines whose cost is not known
  unknownByKind: Record<CostKind, number>;
  hasPurchases: boolean;                 // any purchase line recorded (known or not)
}

export function budgetSummary(p: Planning): BudgetSummary {
  const budget = budgetAmount(p);
  let purchaseKnown = 0, otherKnown = 0;
  const unknownByKind: Record<CostKind, number> = { purchase: 0, labor: 0, transport: 0, other: 0 };
  const unknown: Planning['costs'] = [];
  for (const c of p.costs) {
    if (c.amount == null || !Number.isFinite(c.amount)) { unknown.push(c); unknownByKind[c.kind]++; continue; }
    if (c.kind === 'purchase') purchaseKnown += c.amount; else otherKnown += c.amount;
  }
  const knownTotal = purchaseKnown + otherKnown;
  const remaining = budget == null ? null : budget - knownTotal;
  return { budget, purchaseKnown, otherKnown, knownTotal, remaining, overBudget: remaining != null && remaining < 0, unknown, unknownByKind, hasPurchases: p.costs.some((c) => c.kind === 'purchase') };
}

export const peso = (n: number) => `₱${Math.round(n).toLocaleString('en-PH')}`;

/** What a furniture-only proposal can honestly say about purchases. Labor, transport and unknowns are reported separately. */
export function purchaseStatement(p: Planning): 'none-recorded' | 'recorded' {
  return p.costs.some((c) => c.kind === 'purchase') ? 'recorded' : 'none-recorded';
}

export type StructuralNote = { rule: StructuralRule; needsPermission: boolean; allowed: boolean | null };
/** Whether a structural change could even be considered. Furniture moves are never gated by this. */
export function structuralNote(rule: StructuralRule): StructuralNote {
  return { rule, allowed: rule === 'permitted' ? true : rule === 'not-permitted' ? false : null, needsPermission: rule !== 'permitted' };
}

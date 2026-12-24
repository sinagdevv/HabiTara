import type { House, Layout, Placement } from '@/domain/types';
import type { Proposal } from '@/store/model';

// Pure helpers for the Gaan plan. Geometry comes from the compiled House; nothing here simulates anything.
export const viewBoxOf = (h: House) => { const b = h.bounds; return `${b.x0 - 20} ${b.y0 - 20} ${b.x1 - b.x0 + 40} ${b.y1 - b.y0 + 40}`; };
export const placeTransform = (p: Placement) => `translate(${p.x} ${p.y}) rotate(${p.rot})`;
/** The layout shown on the plan: the previewed proposal when one is active, else the current layout. Never mutates either. */
export const shownLayout = (layout: Layout, proposals: Proposal[], activeId: string | null): Layout => {
  const p = proposals.find((x) => x.id === activeId);
  return p ? { ...layout, ...p.layout } : layout;
};
export const NUDGE = [10, 1] as const;   // cm per press: normal, fine

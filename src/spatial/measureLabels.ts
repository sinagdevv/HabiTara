import type { Obstruction } from '@/domain/types';

/** One measurement is drawn once. A table pinched against a wall and again against a sofa reports the same "57.5 cm vs 62 cm"
 *  twice (two pinch points on one path); the first, nearest the start of the journey, represents both. Callers still draw each
 *  gap segment; only the number is not repeated. Used by the 3D labels and available to the 2D plan. */
export const measureKey = (o: Pick<Obstruction, 'kind' | 'clearCm' | 'requiredCm'>) => `${o.kind}|${o.clearCm}|${o.requiredCm}`;
export function uniqueMeasurements<T extends Pick<Obstruction, 'kind' | 'clearCm' | 'requiredCm'>>(list: T[]): T[] {
  const seen = new Set<string>();
  return list.filter((o) => { const k = measureKey(o); if (seen.has(k)) return false; seen.add(k); return true; });
}

export interface EditSelection { object: string | null; door: string | null; room: { x: number; y: number; w: number; h: number } | null }
/** While editing, only measurements that belong to the current selection are shown: the object's own gaps, the doorway's opening, or what lies inside the room. */
export function relevantObstructions(list: Obstruction[], s: EditSelection): Obstruction[] {
  const real = list.filter((o) => o.kind !== 'destination' && o.kind !== 'start');
  if (s.object) return real.filter((o) => o.furnitureIds.includes(s.object!));
  if (s.door) return real.filter((o) => o.openingId === s.door);
  const r = s.room;
  if (r) return real.filter((o) => o.at.x >= r.x && o.at.x <= r.x + r.w && o.at.y >= r.y && o.at.y <= r.y + r.h);
  return [];
}

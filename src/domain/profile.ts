import type { Profile, Planning } from '@/store/model';
import { budgetAmount } from '@/store/model';
import { equipmentState, type Equipment } from './equipment';

// Pure helpers for Kalagayan. The diagnosis is context only: nothing here reads `condition` to derive needs or restrictions.
export const MIN_CM = 30, MAX_CM = 200;

export type Measure = { ok: true; cm: number | null } | { ok: false; reason: 'zero' | 'nan' | 'range' };
/** Parse a width/length typed in cm or m. Blank means unknown (null), never zero. */
export function parseMeasure(raw: string, unit: 'cm' | 'm'): Measure {
  const s = raw.trim().replace(',', '.');
  if (!s) return { ok: true, cm: null };
  const n = Number(s);
  if (!Number.isFinite(n)) return { ok: false, reason: 'nan' };
  if (n <= 0) return { ok: false, reason: 'zero' };
  const cm = Math.round((unit === 'm' ? n * 100 : n) * 10) / 10;
  return cm < MIN_CM || cm > MAX_CM ? { ok: false, reason: 'range' } : { ok: true, cm };
}

export type ProfileGap = 'name' | 'homecoming' | 'movement' | 'assist' | 'stairs' | 'equipment-type' | 'equipment-width' | 'equipment-length' | 'equipment-status';
/** What is still unconfirmed. Unknown is a legitimate answer, but it is listed so the family and care team can resolve it. */
export function unconfirmed(p: Profile): ProfileGap[] {
  const g: ProfileGap[] = [];
  if (!p.preferredName.trim()) g.push('name');
  if (!p.homecoming) g.push('homecoming');
  if (p.movement === 'unsure') g.push('movement');
  if (!p.assistWith.length || p.assistWith.includes('unknown')) g.push('assist');
  if (p.stairs === 'unknown') g.push('stairs');
  const e = p.equipment;
  if (e.type === 'unsure') g.push('equipment-type');
  if (e.type === 'wheelchair') {
    if (e.width == null) g.push('equipment-width');
    if (e.length == null) g.push('equipment-length');
    if (e.status === 'unknown' || e.status === 'estimated' || e.status === 'template') g.push('equipment-status');
  }
  return g;
}

export interface ProfileSummary {
  movement: Profile['movement']; assistWith: Profile['assistWith']; stairs: Profile['stairs'];
  equipment: { type: Equipment['type']; state: 'ok' | 'missing' | 'unsupported'; width: number | null; length: number | null; status: Equipment['status'] };
  gaps: ProfileGap[];
  constraints: { budget: number | null; residence: Planning['residence']; structural: Planning['structural'] };
}
export function summarize(p: Profile, pl: Planning): ProfileSummary {
  const e = p.equipment, st = equipmentState(e);
  return {
    movement: p.movement, assistWith: p.assistWith, stairs: p.stairs,
    equipment: { type: e.type, state: st.kind, width: e.width, length: e.length, status: e.status },
    gaps: unconfirmed(p),
    constraints: { budget: budgetAmount(pl), residence: pl.residence, structural: pl.structural },
  };
}

/** Today at local midnight vs a stored homecoming ('YYYY-MM-DD' or 'simulated:+N'): whole days until, null if unset. */
export function daysUntil(homecoming: string, now = new Date()): number | null {
  if (!homecoming) return null;
  if (homecoming.startsWith('simulated:')) return Number(homecoming.slice(10)) || 0;
  const t = new Date(homecoming + 'T00:00:00');
  if (Number.isNaN(t.getTime())) return null;
  return Math.round((t.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
}

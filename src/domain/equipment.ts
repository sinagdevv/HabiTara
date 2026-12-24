import type { Assumptions, Wheelchair } from './types';

// Recorded mobility equipment. Advanced geometric rehearsal exists for wheelchair footprints only. Any other equipment is
// disclosed as unsupported; wheelchair geometry is never substituted for it, and a missing dimension is never treated as zero.
export type EquipmentType = 'wheelchair' | 'walker' | 'crutches' | 'cane' | 'none' | 'other' | 'unsure';
export type MeasureStatus = 'recorded' | 'estimated' | 'template' | 'unknown';

export interface Equipment {
  type: EquipmentType;
  width: number | null;      // overall width, cm. null = unknown
  length: number | null;     // overall length, cm. null = unknown
  status: MeasureStatus;
  source: string;            // who or what the measurement came from (free text, e.g. "Tape measure, family")
  notes: string;
  margin: number;            // extra clearance each side the family wants modeled, cm
  maxThreshold: number;      // recorded maximum threshold the chair is modeled to cross, cm
}

export const defaultEquipment = (over: Partial<Equipment> = {}): Equipment =>
  ({ type: 'unsure', width: null, length: null, status: 'unknown', source: '', notes: '', margin: 0, maxThreshold: 2, ...over });

export const EQUIPMENT_LABEL: Record<EquipmentType, string> = {
  wheelchair: 'Wheelchair', walker: 'Walker', crutches: 'Crutches', cane: 'Cane', none: 'No equipment', other: 'Other equipment', unsure: 'Not sure yet',
};

export type EquipmentState =
  | { kind: 'ok'; chair: Wheelchair }
  | { kind: 'missing'; missing: ('width' | 'length')[] }
  | { kind: 'unsupported'; type: EquipmentType };

/** The engine input, or the plain reason there is none. A what-if width overrides the recorded width without changing it. */
export function equipmentState(e: Equipment, a?: Pick<Assumptions, 'wheelchairWidth'>): EquipmentState {
  if (e.type !== 'wheelchair') return { kind: 'unsupported', type: e.type };
  const width = a?.wheelchairWidth ?? e.width;
  const missing: ('width' | 'length')[] = [];
  if (!(width != null && width > 0)) missing.push('width');
  if (!(e.length != null && e.length > 0)) missing.push('length');
  if (missing.length) return { kind: 'missing', missing };
  return { kind: 'ok', chair: { width: width as number, length: e.length as number, margin: e.margin, maxThreshold: e.maxThreshold } };
}

export const chairOf = (e: Equipment, a?: Pick<Assumptions, 'wheelchairWidth'>): Wheelchair | null => { const s = equipmentState(e, a); return s.kind === 'ok' ? s.chair : null; };

export const STATUS_LABEL: Record<MeasureStatus, string> = { recorded: 'Recorded', estimated: 'Estimated', template: 'Template example', unknown: 'Unknown' };

export function unsupportedMessage(t: EquipmentType): string {
  const name = EQUIPMENT_LABEL[t].toLowerCase();
  return t === 'none' || t === 'unsure'
    ? 'No equipment is recorded for the journey checks. Choose the equipment this person uses in the recovery profile.'
    : `HabiTara can check the spatial fit of a wheelchair only. There is no movement model for ${name}, so no journey has been checked. Planning, home editing, care coordination and review still work.`;
}
export const MISSING_MESSAGE = 'We need this measurement before checking this journey.';

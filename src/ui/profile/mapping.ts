import type { AssistArea, Movement } from '@/store/model';
import type { EquipmentType } from '@/domain/equipment';
import type { MobilityKey, NeedKey } from '@/ui/diagrams';

// Maps the six illustrated choices onto the two existing persisted fields (profile.movement + equipment.type). No new persisted data.
export const MOVEMENT_OF: Record<MobilityKey, { movement: Movement; equipment: EquipmentType }> = {
  independent: { movement: 'independent', equipment: 'none' },
  assisted: { movement: 'assisted', equipment: 'none' },
  wheelchair: { movement: 'wheelchair', equipment: 'wheelchair' },
  walker: { movement: 'walker', equipment: 'walker' },
  crutches: { movement: 'crutches', equipment: 'crutches' },
  other: { movement: 'other', equipment: 'other' },
};

/** The illustrated choice implied by stored data, or null while nothing has been chosen (unsure + unsure). */
export function mobilityKeyOf(movement: Movement, equipment: EquipmentType): MobilityKey | null {
  if (equipment === 'wheelchair' || equipment === 'walker' || equipment === 'crutches') return equipment;
  if (movement === 'wheelchair' || movement === 'walker' || movement === 'crutches') return movement;
  if (movement === 'independent' || movement === 'assisted') return movement;
  if (movement === 'other' || equipment === 'other' || equipment === 'cane') return 'other';
  return null;
}

/** Picking the choice already implied by the data changes nothing (keeps e.g. a recorded cane). */
export function mobilityPatch(key: MobilityKey, movement: Movement, equipment: EquipmentType) {
  return mobilityKeyOf(movement, equipment) === key ? null : MOVEMENT_OF[key];
}

export const NEED_AREA: Record<NeedKey, AssistArea> = { bed: 'bed', moving: 'rooms', bathroom: 'bathroom', meals: 'meals', transport: 'transport', care: 'scheduled' };

/** Toggle one help area. "unknown" excludes the rest, and picking anything else clears "unknown". */
export function toggleAssist(list: AssistArea[], a: AssistArea): AssistArea[] {
  if (a === 'unknown') return list.includes('unknown') ? [] : ['unknown'];
  const rest = list.filter((x) => x !== 'unknown');
  return rest.includes(a) ? rest.filter((x) => x !== a) : [...rest, a];
}

/** Which wizard/flow steps apply: the measurement step exists only for a wheelchair. */
export const stepsFor = (key: MobilityKey | null): number[] => (key === 'wheelchair' ? [1, 2, 3, 4, 5] : [1, 2, 4, 5]);

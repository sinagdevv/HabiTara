// Fictional seed data for a local prototype. Not real care-plan content.
/** A room id of the household, or 'clinic' / 'away' for activities that take place outside the home. */
export type PlaceId = string;
export type AssistLevel = 'none' | 'standby' | 'hands-on'; // ordered none < standby < hands-on
export interface TimeWindow { start: number; end: number } // minutes after midnight, end exclusive. end may exceed 1440 for a window that crosses midnight
export interface Caregiver {
  id: string;
  name: string;
  relation: string;
  age: number;
  maxAssist: AssistLevel;
  windows: TimeWindow[];
  blocked?: TimeWindow[];   // unavailable periods inside the windows (appointments, work meetings)
  note: string;
  color: string;
}
export interface CareTask {
  id: string;
  title: string;
  start: number;
  duration: number;
  place: PlaceId;
  assist: AssistLevel;
  transport: boolean;
  ref: string;
  refLabel: string;
  detail: string;
  linkedRoute?: string;     // a journey of the household this activity depends on
  note?: string;
}

const h = (hh: number, mm = 0): number => hh * 60 + mm;

export const CAREGIVERS: Caregiver[] = [
  {
    id: 'andrea',
    name: 'Andrea Reyes',
    relation: 'Daughter',
    age: 24,
    maxAssist: 'hands-on',
    windows: [{ start: h(6, 30), end: h(9, 30) }, { start: h(11, 30), end: h(19) }],
    note: 'Primary caregiver. Works from home on weekdays; in work meetings 9:30 AM–11:30 AM.',
    color: '#527568',
  },
  {
    id: 'liza',
    name: 'Liza Reyes',
    relation: 'Wife',
    age: 58,
    maxAssist: 'standby',
    windows: [{ start: h(8), end: h(13) }, { start: h(17), end: h(20, 30) }],
    note: 'Can stay nearby and supervise; cannot provide hands-on assistance.',
    color: '#C86C4F',
  },
  {
    id: 'marco',
    name: 'Marco Reyes',
    relation: 'Son',
    age: 29,
    maxAssist: 'hands-on',
    windows: [{ start: h(18), end: h(22) }],
    note: 'Works outside the home; available mainly in the evenings.',
    color: '#E6B968',
  },
];

export const CARE_TASKS: CareTask[] = [
  {
    id: 'morning-assist', title: 'Morning assistance', start: h(7), duration: 45, place: 'bedroom',
    assist: 'hands-on', transport: false, ref: 'care-plan-1', refLabel: 'Care plan, item 1 (Therapist Miguel)',
    detail: 'Fictional entry: a family member is listed for hands-on help at the start of the day.',
  },
  {
    id: 'breakfast', title: 'Breakfast', start: h(8), duration: 45, place: 'dining',
    assist: 'standby', transport: false, ref: 'care-plan-1', refLabel: 'Care plan, item 1 (Therapist Miguel)',
    detail: 'Fictional entry: a family member stays nearby during the meal.',
  },
  {
    id: 'rehab', title: 'Scheduled rehabilitation activity', start: h(10), duration: 60, place: 'living',
    assist: 'standby', transport: false, ref: 'care-plan-2', refLabel: 'Care plan, item 2 (Therapist Miguel)',
    detail: 'Fictional entry: someone stays nearby while the scheduled activity takes place.',
  },
  {
    id: 'lunch', title: 'Lunch', start: h(12), duration: 45, place: 'dining',
    assist: 'standby', transport: false, ref: 'care-plan-1', refLabel: 'Care plan, item 1 (Therapist Miguel)',
    detail: 'Fictional entry: a family member stays nearby during the meal.',
  },
  {
    id: 'followup', title: 'Follow-up appointment', start: h(15), duration: 120, place: 'clinic',
    assist: 'hands-on', transport: true, ref: 'care-plan-3', refLabel: 'Care plan, item 3 (Nurse Bea)',
    detail: 'Fictional entry: a follow-up visit that includes travel to and from the clinic.',
  },
  {
    id: 'dinner', title: 'Dinner', start: h(18), duration: 45, place: 'dining',
    assist: 'standby', transport: false, ref: 'care-plan-1', refLabel: 'Care plan, item 1 (Therapist Miguel)',
    detail: 'Fictional entry: a family member stays nearby during the meal.',
  },
  {
    id: 'evening-assist', title: 'Evening assistance', start: h(20), duration: 45, place: 'bedroom',
    assist: 'hands-on', transport: false, ref: 'care-plan-1', refLabel: 'Care plan, item 1 (Therapist Miguel)',
    detail: 'Fictional entry: a family member is listed for hands-on help at the end of the day.',
  },
];

// rehab is left unassigned on purpose.
export const DEFAULT_ASSIGNMENTS: Record<string, string | null> = {
  'morning-assist': 'andrea',
  breakfast: 'liza',
  rehab: null,
  lunch: 'liza',
  followup: 'andrea',
  dinner: 'liza',
  'evening-assist': 'marco',
};

export function fmtTime(min: number): string {
  const h24 = Math.floor(min / 60) % 24;
  const m = min % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
}

export function fmtRange(start: number, end: number): string {
  return `${fmtTime(start)}–${fmtTime(end)}`;
}

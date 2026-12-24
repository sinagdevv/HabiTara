import type { Household, Planning, Profile } from '@/store/model';
import { emptyPlanning, emptyProfile } from '@/store/model';
import { defaultEquipment } from './equipment';
import { CAREGIVERS, CARE_TASKS, DEFAULT_ASSIGNMENTS, type CareTask, type Caregiver } from './care-seed';
import type { DemoKey } from './demos';

// Fictional people, schedules and constraints for the three demonstration households. Nothing here is real or clinical.
const h = (hh: number, mm = 0) => hh * 60 + mm;
const task = (id: string, title: string, start: number, duration: number, place: string, assist: CareTask['assist'], transport = false, over: Partial<CareTask> = {}): CareTask =>
  ({ id, title, start, duration, place, assist, transport, ref: '', refLabel: 'Family plan (fictional)', detail: '', ...over });
const person = (id: string, name: string, relation: string, age: number, maxAssist: Caregiver['maxAssist'], windows: [number, number][], note: string, color: string, blocked: [number, number][] = []): Caregiver =>
  ({ id, name, relation, age, maxAssist, windows: windows.map(([start, end]) => ({ start, end })), blocked: blocked.map(([start, end]) => ({ start, end })), note, color });

type Care = { name: string; profile: Profile; planning: Planning; routeId: string; state: Pick<Household, 'caregivers' | 'tasks' | 'assignments' | 'requests' | 'transportArranged' | 'minute'> };

export function demoCare(key: DemoKey): Care {
  if (key === 'reyes') {
    return {
      name: 'Reyes family', routeId: 'bedroom-bathroom',
      profile: { ...emptyProfile(), preferredName: 'Ernesto', age: 62, homecoming: 'simulated:+1', homecomingMinute: h(7), condition: 'stroke',
        circumstances: 'Returning home after a hospital stay following a stroke. Fictional demonstration.', professionalInstructions: 'See the care plan items shared by Therapist Miguel and Nurse Bea.',
        familyNotes: 'The family would like to check the bathroom first.', movement: 'wheelchair', assistWith: ['rooms', 'bed', 'bathroom', 'meals', 'transport', 'scheduled'], stairs: 'restricted',
        restrictions: 'Documented in the care plan (fictional).', equipment: defaultEquipment({ type: 'wheelchair', width: 68, length: 105, status: 'recorded', source: 'Care team measurement (fictional)' }) },
      planning: { ...emptyPlanning(), budget: '5000', residence: 'owned', structural: 'permitted', resources: ['Movable furniture', 'Available family assistance'] },
      state: { caregivers: CAREGIVERS.map((c) => ({ ...c, windows: c.windows.map((w) => ({ ...w })) })), tasks: CARE_TASKS.map((t) => ({ ...t })), assignments: { ...DEFAULT_ASSIGNMENTS }, requests: {}, transportArranged: true, minute: h(7) },
    };
  }
  if (key === 'santos') {
    const caregivers = [
      person('marisol', 'Marisol Santos', 'Daughter', 31, 'hands-on', [[h(9), h(14)], [h(18), h(22)]], 'Works a half day; can help in the morning and evening.', '#527568'),
      person('tomas', 'Tomas Santos', 'Husband', 57, 'standby', [[h(10), h(23)]], 'Can stay nearby. Back pain: no lifting.', '#C86C4F'),
      person('nena', 'Aling Nena', 'Neighbor', 63, 'standby', [[h(12), h(16)]], 'Offered to sit with Elena in the afternoon.', '#E6B968'),
    ];
    const tasks = [
      task('arrival', 'Arrival home', h(10), 60, 'living', 'hands-on', true, { linkedRoute: 'entrance-bed' }),
      task('lunch', 'Lunch', h(12, 30), 45, 'living', 'standby', false, { linkedRoute: 'bed-dining' }),
      task('care-pm', 'Personal care', h(15), 40, 'bathroom', 'hands-on', false, { linkedRoute: 'bed-bathroom' }),
      task('rest', 'Rest', h(16), 120, 'sleeping', 'none'),
      task('dinner', 'Dinner', h(18, 30), 45, 'living', 'standby', false, { linkedRoute: 'bed-dining' }),
      task('care-eve', 'Evening care', h(20, 30), 40, 'bathroom', 'hands-on', false, { linkedRoute: 'bed-bathroom' }),
      task('overnight', 'Overnight assistance', h(23), 420, 'sleeping', 'standby'),
    ];
    return {
      name: 'Santos family', routeId: 'bed-dining',
      profile: { ...emptyProfile(), preferredName: 'Elena', age: 54, homecoming: 'simulated:+1', homecomingMinute: h(10), condition: 'fracture',
        circumstances: 'Returning home after treatment for a leg fracture. Fictional demonstration.', movement: 'wheelchair', assistWith: ['rooms', 'bed', 'bathroom', 'transport'], stairs: 'restricted',
        familyNotes: 'Rented unit; the landlord does not allow structural changes.', equipment: defaultEquipment({ type: 'wheelchair', width: 62, length: 98, status: 'recorded', source: 'Tape measure, family (fictional)' }) },
      planning: { ...emptyPlanning(), budget: '0', residence: 'rented', structural: 'not-permitted', resources: ['Movable furniture', 'Available household space', 'Available family assistance'] },
      state: { caregivers, tasks, assignments: { arrival: 'marisol', lunch: 'tomas', 'care-pm': 'nena', rest: null, dinner: 'tomas', 'care-eve': 'marisol', overnight: 'tomas' }, requests: {}, transportArranged: true, minute: h(10) },
    };
  }
  const caregivers = [
    person('joy', 'Joy Dela Cruz', 'Daughter-in-law', 38, 'hands-on', [[h(8), h(22)]], 'Also looks after the children in the evening.', '#527568', [[h(15), h(17)]]),
    person('carlo', 'Carlo Dela Cruz', 'Son', 40, 'hands-on', [[h(6), h(9)], [h(17), h(23)]], 'Works days; drives on weekends.', '#C86C4F'),
    person('lita', 'Lita Dela Cruz', 'Wife', 65, 'standby', [[h(8), h(20)]], 'Can stay nearby; cannot lift.', '#E6B968'),
    person('migo', 'Migo Dela Cruz', 'Grandson', 17, 'standby', [[h(16), h(21)]], 'After school.', '#8B7355'),
  ];
  const tasks = [
    task('arrival', 'Arrival home', h(8), 60, 'living', 'hands-on', true, { linkedRoute: 'entrance-bed' }),
    task('breakfast', 'Breakfast', h(9, 30), 40, 'dining', 'standby', false, { linkedRoute: 'bed-dining' }),
    task('rehab', 'Scheduled rehabilitation activity', h(10, 30), 60, 'living', 'standby'),
    task('lunch', 'Lunch', h(12), 45, 'dining', 'standby', false, { linkedRoute: 'bed-dining' }),
    task('followup', 'Follow-up appointment', h(14), 150, 'clinic', 'hands-on', true),
    task('care-eve', 'Evening personal care', h(19, 30), 45, 'bathroom', 'hands-on', false, { linkedRoute: 'bed-bathroom' }),
    task('children', 'Children’s bedtime (family)', h(20), 60, 'kids', 'hands-on'),
    task('overnight', 'Overnight assistance', h(22, 30), 450, 'lolo', 'standby'),
  ];
  return {
    name: 'Dela Cruz family', routeId: 'bed-bathroom',
    profile: { ...emptyProfile(), preferredName: 'Ramon', age: 67, homecoming: 'simulated:+1', homecomingMinute: h(8), condition: 'post-surgical',
      circumstances: 'Returning home after surgery. Fictional demonstration.', movement: 'wheelchair', assistWith: ['rooms', 'bed', 'bathroom', 'meals', 'transport', 'scheduled'], stairs: 'unknown',
      familyNotes: 'Several people share the household, and their days overlap.', equipment: defaultEquipment({ type: 'wheelchair', width: 66, length: 104, status: 'estimated', source: 'Estimated from the hospital chair (fictional)' }) },
    planning: { ...emptyPlanning(), budget: 'custom', budgetCustom: 1500, residence: 'owned', structural: 'permission-required', resources: ['Movable furniture', 'Available family assistance'] },
    state: {
      caregivers, tasks, transportArranged: true, minute: h(8),
      // rehab is requested but not confirmed; evening care and the children's bedtime both depend on Joy at the same time
      assignments: { arrival: 'carlo', breakfast: 'lita', rehab: null, lunch: 'lita', followup: 'joy', 'care-eve': 'joy', children: 'joy', overnight: 'lita' },
      requests: { rehab: { caregiverId: 'joy', status: 'requested', at: 0 } },
    },
  };
}

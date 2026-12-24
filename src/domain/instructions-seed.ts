import type { Instruction } from './teachback';

// Fictional sample instructions for the prototype.
export const INSTRUCTIONS: Instruction[] = [
  {
    id: 'followup',
    title: 'Follow-up appointment',
    source: 'Nurse Bea, discharge sheet',
    text: 'Follow-up appointment on December 30 at 9 AM at the rehabilitation clinic. Please bring the discharge folder.',
    facts: [
      { id: 'date', kind: 'date', label: 'Appointment date', value: 'December 30', month: 12, day: 30 },
      { id: 'time', kind: 'time', label: 'Appointment time', value: '9:00 AM', minutes: 540 },
      {
        id: 'place', kind: 'place', label: 'Rehabilitation clinic', value: 'Rehabilitation clinic',
        synonyms: ['rehabilitation clinic', 'rehab clinic', 'clinic', 'klinika', 'rehab'],
      },
      {
        id: 'bring', kind: 'bring', label: 'Discharge folder', value: 'Discharge folder',
        synonyms: ['discharge folder', 'folder', 'discharge papers', 'papeles', 'dokumento', 'discharge sheet'],
      },
    ],
  },
  {
    id: 'rehab-visit',
    title: 'Scheduled activity time at home',
    source: 'Nurse Bea, discharge sheet',
    text: 'The scheduled rehabilitation activity is at 10 AM each morning. Someone should stay nearby during the activity.',
    facts: [
      { id: 'time', kind: 'time', label: 'Activity time', value: '10:00 AM', minutes: 600 },
      {
        id: 'who', kind: 'who', label: 'A family member stays nearby', value: 'A family member stays nearby',
        synonyms: ['stay nearby', 'nearby', 'nasa tabi', 'katabi', 'bantay', 'nandiyan', 'nandito', 'someone',
          'family member', 'kasama', 'samahan', 'tabi'],
      },
    ],
  },
  {
    id: 'questions',
    title: 'Who to ask',
    source: 'Nurse Bea, discharge sheet',
    text: 'If anything in the care plan is unclear, ask Nurse Bea before the day of the appointment.',
    facts: [
      {
        id: 'contact', kind: 'contact', label: 'Who to ask', value: 'Nurse Bea',
        synonyms: ['nurse bea', 'bea', 'nars bea', 'nurse'],
      },
    ],
  },
];

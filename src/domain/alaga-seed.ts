import { addDays, dateKey, type AlagaState, type Reminder } from './alaga';
// Fictional demonstration reminders. Medicines are deliberately unnamed ("Medicine A") so nothing reads as a recommendation;
// every entry names its fictional source. Dates are relative to the day the demo is (re)seeded, so the history is never empty.
type Seed = Pick<Reminder, 'title' | 'category' | 'instructions' | 'time' | 'room' | 'caregiverId'> & Partial<Reminder>;
const SRC = 'Fictional discharge sheet (demonstration)';
const SEEDS: Record<string, Seed[]> = {
  reyes: [
    { title: 'Medicine A (fictional)', category: 'medication', instructions: 'As written on the fictional label.', time: '08:00', room: 'dining', caregiverId: 'andrea', med: { name: 'Medicine A (fictional)', dose: 'As on label', how: 'With breakfast, as recorded', ref: SRC } },
    { title: 'Arm and hand exercises', category: 'rehab', instructions: 'Sheet from the fictional therapist.', time: '10:30', room: 'bedroom', caregiverId: 'andrea', repeat: 'weekdays', days: [1, 3, 5] },
    { title: 'Lunch', category: 'meal', instructions: 'Soft food, as the family recorded.', time: '12:00', room: 'dining', caregiverId: null },
    { title: 'Medicine A (fictional)', category: 'medication', instructions: 'As written on the fictional label.', time: '20:00', room: 'dining', caregiverId: 'andrea', med: { name: 'Medicine A (fictional)', dose: 'As on label', how: 'After dinner, as recorded', ref: SRC } },
    { title: 'Drinks', category: 'hydration', instructions: 'No fluid instruction recorded yet. Ask the care team.', time: '15:00', room: null, caregiverId: null, hydration: 'unknown' },
  ],
  santos: [
    { title: 'Walking practice with the walker', category: 'rehab', instructions: 'Short walks, as the fictional therapist wrote.', time: '09:30', room: 'living', caregiverId: 'marisol' },
    { title: 'Medicine B (fictional)', category: 'medication', instructions: 'As written on the fictional label.', time: '13:00', room: 'kitchen', caregiverId: 'nena', med: { name: 'Medicine B (fictional)', dose: 'As on label', how: 'As recorded', ref: SRC } },
  ],
  delacruz: [
    { title: 'Medicine C (fictional)', category: 'medication', instructions: 'As written on the fictional label.', time: '07:30', room: 'lolo', caregiverId: 'carlo', med: { name: 'Medicine C (fictional)', dose: 'As on label', how: 'As recorded', ref: SRC } },
    { title: 'Follow-up check-up', category: 'appointment', instructions: 'Fictional clinic visit. Bring the summary.', time: '14:00', room: null, caregiverId: 'joy', repeat: 'once' },
  ],
};

export function demoAlaga(key: string, today = dateKey(new Date())): AlagaState {
  const start = addDays(today, -3);
  const reminders: Reminder[] = (SEEDS[key] ?? []).map((s, i) => ({
    id: `demo-${key}-${i}`, source: SRC, notes: '', end: '', repeat: 'daily', days: [], paused: false, createdAt: 0, editedAt: 0, start, ...s,
    ...(s.repeat === 'once' ? { start: addDays(today, 2) } : {}),
  }));
  // a fictional, partly confirmed history for the previous two days (some entries left unconfirmed on purpose)
  const records: AlagaState['records'] = {};
  reminders.forEach((r, i) => [-2, -1].forEach((d) => {
    if ((i + d) % 3 === 0 || r.repeat !== 'daily') return;
    const date = addDays(today, d), key = `${r.id}@${date}`;
    const [hh, mm] = r.time.split(':').map(Number), at = new Date(`${date}T00:00:00`); at.setHours(hh, mm + 7);
    records[key] = { key, state: 'done', at: at.getTime(), by: r.caregiverId ?? 'Family', note: '', snoozeUntil: null, title: r.title, time: r.time, history: [{ state: 'done', at: at.getTime(), by: r.caregiverId ?? 'Family', recordedAt: at.getTime() }] };
  }));
  return { reminders, records };
}

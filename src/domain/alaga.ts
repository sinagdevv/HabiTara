// Alaga: daily care reminders. Every reminder is typed by a person or copied from a recorded schedule; nothing here creates a
// schedule, dose or amount. Time is the device's real local clock, never Araw's simulated minute.
// An occurrence is identified by `${reminderId}@${YYYY-MM-DD}`, so the same occurrence can never be listed or recorded twice.

export type AlagaCategory = 'medication' | 'hydration' | 'meal' | 'rehab' | 'appointment' | 'assist' | 'routine' | 'custom';
export const CATEGORIES: AlagaCategory[] = ['medication', 'hydration', 'meal', 'rehab', 'appointment', 'assist', 'routine', 'custom'];
export type Repeat = 'once' | 'daily' | 'weekdays';
/** Hydration follows a recorded plan only. 'restricted' = the care team recorded a fluid restriction; 'unknown' = no instruction recorded. */
export type HydrationPlan = 'recorded' | 'restricted' | 'unknown';

export interface Reminder {
  id: string; title: string; category: AlagaCategory;
  instructions: string;            // as recorded (prescription label, discharge sheet); never generated
  source: string;                  // where it came from: "Discharge sheet, Dr. ...", "Family"
  notes: string;
  room: string | null; caregiverId: string | null;
  med?: { name: string; dose: string; how: string; ref: string };
  hydration?: HydrationPlan;
  time: string;                    // 'HH:MM' local
  start: string; end: string;      // 'YYYY-MM-DD'; end '' = no end
  repeat: Repeat; days: number[];  // days: 0 = Sunday … 6, used when repeat = 'weekdays'
  paused: boolean;
  createdAt: number; editedAt: number;
}

/** What a person reported. Absence of a record never means "done". */
export type Reported = 'done' | 'not-done';
export interface CareRecord {
  key: string; state: Reported | null;   // null = a correction removed the report; the occurrence is unconfirmed again
  at: number; by: string; note: string;  // at = when it was reported as happening (editable), not when the button was pressed
  snoozeUntil: number | null;
  title: string; time: string;           // snapshot so history stays readable after the reminder changes
  history: { state: Reported | null; at: number; by: string; recordedAt: number }[];
}
export interface AlagaState { reminders: Reminder[]; records: Record<string, CareRecord> }
export const emptyAlaga = (): AlagaState => ({ reminders: [], records: {} });

export type OccStatus = 'upcoming' | 'due' | 'done' | 'not-done' | 'snoozed' | 'unconfirmed';
export interface Occurrence { key: string; reminder: Reminder; date: string; when: number; status: OccStatus; record: CareRecord | null }

export const DUE_WINDOW_MIN = 60;   // "due" for an hour after its time, then "unconfirmed" until someone records what happened

// ---- local dates (never UTC: a 23:30 reminder belongs to the local day)
const pad = (n: number) => String(n).padStart(2, '0');
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDate = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (k: string, n: number) => { const d = parseDate(k); d.setDate(d.getDate() + n); return dateKey(d); };
export const atTime = (date: string, time: string) => { const d = parseDate(date); const [h, m] = time.split(':').map(Number); d.setHours(h, m, 0, 0); return d.getTime(); };

export function occursOn(r: Reminder, date: string): boolean {
  if (date < r.start || (r.end && date > r.end)) return false;
  if (r.repeat === 'once') return date === r.start;
  if (r.repeat === 'weekdays') return r.days.includes(parseDate(date).getDay());
  return true;
}

export function statusOf(rec: CareRecord | null, when: number, now: number): OccStatus {
  if (rec?.state) return rec.state;
  if (rec?.snoozeUntil && rec.snoozeUntil > now) return 'snoozed';
  if (now < when) return 'upcoming';
  if (now < Math.max(when, rec?.snoozeUntil ?? 0) + DUE_WINDOW_MIN * 60_000) return 'due';
  return 'unconfirmed';
}

/** Occurrences on one local day, in time order. Paused reminders still show what was already recorded, nothing new. */
export function occurrencesOn(s: AlagaState, date: string, now: number): Occurrence[] {
  const out: Occurrence[] = [];
  for (const r of s.reminders) {
    if (!occursOn(r, date)) continue;
    const key = `${r.id}@${date}`, rec = s.records[key] ?? null;
    if (r.paused && !rec?.state) continue;
    const when = atTime(date, r.time);
    out.push({ key, reminder: r, date, when, status: statusOf(rec, when, now), record: rec });
  }
  return out.sort((a, b) => a.when - b.when || a.reminder.title.localeCompare(b.reminder.title));
}

/** Record what happened. Requires an explicit state: dismissing or snoozing never records "done". */
export function report(s: AlagaState, o: Occurrence, state: Reported | null, by: string, at: number, recordedAt: number, note = ''): AlagaState {
  const prev = s.records[o.key];
  const rec: CareRecord = {
    key: o.key, state, at, by, note: note || prev?.note || '', snoozeUntil: null, title: o.reminder.title, time: o.reminder.time,
    history: [...(prev?.history ?? []), { state, at, by, recordedAt }],
  };
  return { ...s, records: { ...s.records, [o.key]: rec } };
}

export function snooze(s: AlagaState, o: Occurrence, minutes: number, now: number): AlagaState {
  const prev = s.records[o.key];
  if (prev?.state) return s;  // already reported: snoozing makes no sense
  const rec: CareRecord = prev ? { ...prev, snoozeUntil: now + minutes * 60_000 } : { key: o.key, state: null, at: 0, by: '', note: '', snoozeUntil: now + minutes * 60_000, title: o.reminder.title, time: o.reminder.time, history: [] };
  return { ...s, records: { ...s.records, [o.key]: rec } };
}

/** Edit a reminder from `today` on. Occurrences before today keep the old version (history stays as it was scheduled). */
export function editFrom(s: AlagaState, id: string, patch: Partial<Reminder>, today: string, newId: string, now: number): AlagaState {
  const r = s.reminders.find((x) => x.id === id); if (!r) return s;
  if (r.start >= today) return { ...s, reminders: s.reminders.map((x) => (x.id === id ? { ...x, ...patch, editedAt: now } : x)) };
  const ended: Reminder = { ...r, end: addDays(today, -1), editedAt: now };
  const next: Reminder = { ...r, ...patch, id: newId, start: patch.start && patch.start > today ? patch.start : today, createdAt: now, editedAt: now };
  // records already made today move to the new version so today's history does not split in two
  const records = { ...s.records };
  for (const k of Object.keys(records)) if (k === `${id}@${today}`) { records[`${newId}@${today}`] = { ...records[k], key: `${newId}@${today}` }; delete records[k]; }
  return { reminders: s.reminders.map((x) => (x.id === id ? ended : x)).concat(next), records };
}

/** Reminders that came due and have not been alerted yet (for the in-app banner / optional notification). */
export function dueToAlert(s: AlagaState, now: number, alerted: Set<string>): Occurrence[] {
  return occurrencesOn(s, dateKey(new Date(now)), now).filter((o) => o.status === 'due' && !alerted.has(o.key + ':' + (o.record?.snoozeUntil ?? 0)));
}
export const alertId = (o: Occurrence) => o.key + ':' + (o.record?.snoozeUntil ?? 0);

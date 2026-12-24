import { describe, expect, it } from 'vitest';
import { atTime, dateKey, dueToAlert, alertId, editFrom, emptyAlaga, occurrencesOn, report, snooze, type AlagaState, type Reminder } from './alaga';

const R = (p: Partial<Reminder> = {}): Reminder => ({
  id: 'r1', title: 'Losartan', category: 'medication', instructions: 'as on label', source: 'Discharge sheet', notes: '', room: null, caregiverId: null,
  time: '08:00', start: '2026-12-20', end: '', repeat: 'daily', days: [], paused: false, createdAt: 0, editedAt: 0, ...p,
});
const S = (...r: Reminder[]): AlagaState => ({ ...emptyAlaga(), reminders: r });

describe('alaga recurrence', () => {
  it('daily, once, selected weekdays, start and end dates', () => {
    const s = S(R(), R({ id: 'o', repeat: 'once', start: '2026-12-22' }), R({ id: 'w', repeat: 'weekdays', days: [1, 3] }), R({ id: 'e', end: '2026-12-21' }));
    const ids = (d: string) => occurrencesOn(s, d, 0).map((o) => o.reminder.id).sort();
    expect(ids('2026-12-19')).toEqual([]);
    expect(ids('2026-12-21')).toEqual(['e', 'r1', 'w']);      // Monday
    expect(ids('2026-12-22')).toEqual(['o', 'r1']);           // Tuesday, after e ended
    expect(ids('2026-12-23')).toEqual(['r1', 'w']);           // Wednesday
  });
  it('uses the local day: a 23:30 reminder and a 00:15 reminder fall on their own dates', () => {
    const s = S(R({ id: 'late', time: '23:30' }), R({ id: 'early', time: '00:15' }));
    const occ = occurrencesOn(s, '2026-12-23', 0);
    expect(occ.map((o) => o.reminder.id)).toEqual(['early', 'late']);
    expect(dateKey(new Date(occ[1].when))).toBe('2026-12-23');
    expect(dateKey(new Date(atTime('2026-12-23', '23:59') + 60_000))).toBe('2026-12-24');
  });
  it('one key per reminder per day: no duplicate occurrences or alerts', () => {
    const s = S(R());
    const now = atTime('2026-12-23', '08:05');
    const due = dueToAlert(s, now, new Set());
    expect(due).toHaveLength(1);
    expect(dueToAlert(s, now + 60_000, new Set([alertId(due[0])]))).toHaveLength(0);
  });
});

describe('alaga states', () => {
  const s = S(R());
  const occ = (st: AlagaState, now: number) => occurrencesOn(st, '2026-12-23', now)[0];
  it('upcoming -> due -> unconfirmed; nothing becomes done without an explicit report', () => {
    expect(occ(s, atTime('2026-12-23', '07:00')).status).toBe('upcoming');
    expect(occ(s, atTime('2026-12-23', '08:30')).status).toBe('due');
    expect(occ(s, atTime('2026-12-23', '12:00')).status).toBe('unconfirmed');
  });
  it('snooze is not completion, and comes due again', () => {
    const now = atTime('2026-12-23', '08:10');
    const s2 = snooze(s, occ(s, now), 10, now);
    expect(occ(s2, now).status).toBe('snoozed');
    expect(occ(s2, now + 11 * 60_000).status).toBe('due');
    expect(Object.values(s2.records)[0].state).toBeNull();
  });
  it('explicit report keeps the reported time; a correction keeps history', () => {
    const now = atTime('2026-12-23', '08:20'), took = atTime('2026-12-23', '08:05');
    const s2 = report(s, occ(s, now), 'done', 'Andrea', took, now);
    expect(occ(s2, now).status).toBe('done');
    expect(occ(s2, now).record!.at).toBe(took);
    const s3 = report(s2, occ(s2, now), null, 'Andrea', now, now + 1000);
    expect(occ(s3, now).status).toBe('due');
    expect(occ(s3, now).record!.history.map((h) => h.state)).toEqual(['done', null]);
  });
});

describe('editing future occurrences', () => {
  it('keeps past days on the old version and moves today to the new one', () => {
    const today = '2026-12-23';
    let s = S(R());
    s = report(s, occurrencesOn(s, '2026-12-22', 0)[0], 'done', 'A', 1, 1);
    s = editFrom(s, 'r1', { time: '09:00' }, today, 'r2', 5);
    expect(occurrencesOn(s, '2026-12-22', 0).map((o) => [o.reminder.id, o.reminder.time, o.status])).toEqual([['r1', '08:00', 'done']]);
    expect(occurrencesOn(s, today, 0).map((o) => [o.reminder.id, o.reminder.time])).toEqual([['r2', '09:00']]);
  });
});

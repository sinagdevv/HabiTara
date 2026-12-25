'use client';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useApp, useHousehold } from '@/store/app';
import { houseOf, newId } from '@/store/model';
import { useUi } from '@/store/ui';
import { usePrefs } from '@/store/prefs';
import { useT, type T } from '@/i18n';
import {
  CATEGORIES, addDays, dateKey, editFrom, emptyAlaga, occurrencesOn, report, snooze,
  type AlagaState, type Occurrence, type Reminder, type Repeat, type HydrationPlan, type AlagaCategory,
} from '@/domain/alaga';
import { Icon } from '../Icon';
import { useNow, fmtClock } from './clock';
import '../araw.css';
import './alaga.css';

/** Change the active household's real care records. The simulated day has no path to this function. */
export const alagaDo = (fn: (s: AlagaState) => AlagaState) => useApp.getState().patch((h) => ({ ...h, alaga: fn(h.alaga ?? emptyAlaga()) }));

const STATUS_TONE: Record<string, string> = { upcoming: '', due: 'warn', done: 'ok', 'not-done': 'bad', snoozed: '', unconfirmed: 'bad' };

export function AlagaPage() {
  const t = useT();
  const now = useNow();
  const today = dateKey(new Date(now));
  const [day, setDay] = useState(today);
  const h = useHousehold((x) => x);
  const s = h.alaga ?? emptyAlaga();
  const demo = h.meta.kind === 'demo';
  const [editing, setEditing] = useState<Reminder | 'new' | null>(null);
  const [recording, setRecording] = useState<Occurrence | null>(null);
  const occ = useMemo(() => occurrencesOn(s, day, now), [s, day, now]);
  const rooms = houseOf(h).rooms;
  const roomName = (id: string | null) => rooms.find((r) => r.id === id)?.name ?? '';
  const who = (id: string | null) => h.caregivers.find((c) => c.id === id)?.name ?? (id || '');
  useEffect(() => () => useUi.getState().setCareRoom(null), []);

  const router = useRouter();
  const show = (r: Reminder) => {
    if (!r.room) return;
    useApp.getState().selectRoom(r.room);          // Home frames the selected room
    router.push('/workspace');
  };

  if (editing) return <ReminderForm t={t} init={editing === 'new' ? null : editing} today={today} rooms={rooms} caregivers={h.caregivers} onDone={() => setEditing(null)} />;

  return (
    <div className="al" data-testid="alaga">
      <header className="al-head">
        <h1 className="h2">{t('al.title')}</h1>
        <span className="al-clock" data-testid="alaga-clock"><Icon name="day" size={16} />{t('al.real', { time: fmtClock(now) })}</span>
      </header>
      <p className="al-note">{demo ? t('al.demoNote') : t('al.realNote')}</p>

      <nav className="al-days" aria-label={t('al.title')}>
        <button className="ibtn" aria-label={t('al.prev')} onClick={() => setDay(addDays(day, -1))}><Icon name="left" size={18} /></button>
        <b aria-live="polite">{day === today ? t('al.today') : new Date(`${day}T12:00`).toLocaleDateString(usePrefs.getState().lang === 'fil' ? 'fil-PH' : 'en-PH', { weekday: 'short', month: 'short', day: 'numeric' })}</b>
        <button className="ibtn" aria-label={t('al.next')} onClick={() => setDay(addDays(day, 1))}><span style={{ display: 'inline-flex', transform: 'scaleX(-1)' }}><Icon name="left" size={18} /></span></button>
        {day !== today && <button className="btn link sm" onClick={() => setDay(today)}>{t('al.today')}</button>}
        <span className="grow" />
        <button className="btn sm" onClick={() => setEditing('new')} data-testid="alaga-add"><Icon name="plus" size={16} />{t('al.add')}</button>
      </nav>

      {occ.length === 0 ? <p className="al-empty">{s.reminders.length ? t('al.empty') : t('al.emptyAll')}</p> : (
        <ol className="al-list" data-testid="alaga-list">
          {occ.map((o) => {
            const r = o.reminder, med = r.category === 'medication', rec = o.record;
            const canAct = day <= today && !rec?.state;
            return (
              <li key={o.key} className="al-item" data-status={o.status} data-testid="alaga-item">
                <time className="al-time">{r.time}</time>
                <div className="al-body">
                  <b>{r.title}</b>
                  <span className="al-meta">{t(`al.cat.${r.category}`)}{r.room ? ` · ${roomName(r.room)}` : ''}{r.caregiverId ? ` · ${who(r.caregiverId)}` : ''}</span>
                  {med && r.med && <span className="al-meta">{r.med.dose} · {r.med.how}</span>}
                  {r.instructions && <span className="al-instr">{r.instructions}</span>}
                  <span className={`dy-state ${STATUS_TONE[o.status]}`} data-testid="alaga-status">{t(`al.st.${o.status}`)}{rec?.state ? ` · ${t('al.reportedAt', { time: fmtClock(rec.at), who: who(rec.by) || rec.by })}` : ''}</span>
                  {rec?.note && <span className="al-instr">“{rec.note}”</span>}
                  {med && (o.status === 'unconfirmed' || o.status === 'not-done') && <span className="al-warn" role="note">{t('al.missedNote')}</span>}
                  <div className="al-acts">
                    {canAct && <button className="btn sm" onClick={() => setRecording(o)} data-testid="alaga-record">{med ? t('al.taken') : t('al.doneBtn')}</button>}
                    {rec?.state && <button className="btn link sm" onClick={() => setRecording(o)} data-testid="alaga-correct">{t('al.correct')}</button>}
                    {(canAct || r.room) && (
                      <details className="al-more">
                        <summary className="btn link sm" data-testid="alaga-more">{t('al.more')}</summary>
                        <div className="al-acts">
                          {canAct && <button className="btn quiet sm" onClick={() => alagaDo((x) => report(x, o, 'not-done', '', Date.now(), Date.now()))}>{t('al.notDone')}</button>}
                          {canAct && day === today && o.status !== 'upcoming' && <button className="btn quiet sm" onClick={() => alagaDo((x) => snooze(x, o, 10, Date.now()))} data-testid="alaga-snooze">{t('al.snooze')}</button>}
                          {r.room && <button className="btn quiet sm" onClick={() => show(r)} data-testid="alaga-show">{t('al.show')}</button>}
                        </div>
                      </details>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <p className="al-fine">{t('al.selfReport')}</p>

      {recording && <RecordDialog t={t} o={recording} caregivers={h.caregivers} onClose={() => setRecording(null)} />}

      <History t={t} s={s} today={today} now={now} who={who} />

      <details className="al-sect">
        <summary>{t('al.all')} ({s.reminders.filter((r) => !r.end || r.end >= today).length})</summary>
        <ul className="al-all">
          {s.reminders.filter((r) => !r.end || r.end >= today).map((r) => (
            <li key={r.id}>
              <span><b>{r.title}</b> · {r.time} · {r.repeat === 'weekdays' ? r.days.map((d) => t(`al.day.${d}`)).join(' ') : t(`al.rep.${r.repeat}`)}{r.paused ? ` · ${t('al.paused')}` : ''}</span>
              <span className="al-acts">
                <button className="btn quiet sm" onClick={() => setEditing(r)}>{t('al.edit')}</button>
                <button className="btn quiet sm" onClick={() => alagaDo((x) => ({ ...x, reminders: x.reminders.map((y) => (y.id === r.id ? { ...y, paused: !y.paused } : y)) }))}>{r.paused ? t('al.resume') : t('al.pause')}</button>
                <button className="btn link sm" onClick={() => useUi.getState().ask({ title: t('al.delete') + '?', body: `<p>${t('al.deleteBody')}</p>`, action: t('al.delete'),
                  run: () => alagaDo((x) => ({ ...x, reminders: x.reminders.map((y) => (y.id === r.id ? { ...y, end: addDays(today, -1) } : y)).filter((y) => y.end === '' || y.end >= y.start) })) })}>{t('al.delete')}</button>
              </span>
            </li>
          ))}
        </ul>
      </details>

      <AlertSettings t={t} demo={demo} />
    </div>
  );
}

function RecordDialog({ t, o, caregivers, onClose }: { t: T; o: Occurrence; caregivers: { id: string; name: string }[]; onClose: () => void }) {
  const rec = o.record?.state ? o.record : null;
  const [time, setTime] = useState(() => { const d = new Date(rec?.at ?? Math.min(Date.now(), Math.max(o.when, Date.now()))); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; });
  const [by, setBy] = useState(rec?.by ?? o.reminder.caregiverId ?? '');
  const [note, setNote] = useState(rec?.note ?? '');
  const med = o.reminder.category === 'medication';
  const at = () => { const d = new Date(`${o.date}T00:00`); const [hh, mm] = time.split(':').map(Number); d.setHours(hh, mm); return d.getTime(); };
  const save = (state: 'done' | 'not-done' | null) => { alagaDo((x) => report(x, o, state, by || t('al.family'), at(), Date.now(), note)); onClose(); };
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="al-rec" onClick={(e) => e.stopPropagation()} data-testid="alaga-dialog">
        <h2 className="h2" id="al-rec">{o.reminder.title} · {o.reminder.time}</h2>
        {rec && <p className="al-note">{t('al.correctNote')}</p>}
        <label className="field">{t('al.when')}<input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        <label className="field">{t('al.by')}<select value={by} onChange={(e) => setBy(e.target.value)}><option value="">{t('al.family')}</option>{caregivers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="field">{t('al.note')}<textarea rows={2} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} /></label>
        <div className="row">
          <button className="btn" autoFocus onClick={() => save('done')} data-testid="alaga-save-record">{med ? t('al.taken') : t('al.doneBtn')}</button>
          <button className="btn quiet" onClick={() => save('not-done')}>{t('al.notDone')}</button>
          {rec && <button className="btn quiet" onClick={() => save(null)} data-testid="alaga-clear">{t('al.clear')}</button>}
          <button className="btn link" onClick={onClose}>{t('al.cancel')}</button>
        </div>
      </div>
    </div>
  );
}

function History({ t, s, today, now, who }: { t: T; s: AlagaState; today: string; now: number; who: (id: string | null) => string }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  return (
    <details className="al-sect" data-testid="alaga-history">
      <summary>{t('al.history')} <small>· {t('al.history.sub')}</small></summary>
      {days.map((d) => {
        const list = occurrencesOn(s, d, now).filter((o) => o.status !== 'upcoming');
        if (!list.length) return null;
        return (
          <section key={d} className="al-hday">
            <h3>{d === today ? t('al.today') : new Date(`${d}T12:00`).toLocaleDateString(usePrefs.getState().lang === 'fil' ? 'fil-PH' : 'en-PH', { weekday: 'long', month: 'short', day: 'numeric' })}</h3>
            <ul>{list.map((o) => (
              <li key={o.key} data-status={o.status}>
                <time>{o.reminder.time}</time> <b>{o.record?.title ?? o.reminder.title}</b> <span className={`dy-state ${STATUS_TONE[o.status]}`}>{t(`al.st.${o.status}`)}</span>
                {o.record?.state && <small> {t('al.reportedAt', { time: fmtClock(o.record.at), who: who(o.record.by) || o.record.by })}</small>}
                {o.record?.note && <small> · “{o.record.note}”</small>}
                {o.record && o.record.history.length > 1 && <small> · {o.record.history.length - 1}× {t('al.correct').toLowerCase()}</small>}
              </li>
            ))}</ul>
          </section>
        );
      })}
    </details>
  );
}

function AlertSettings({ t, demo }: { t: T; demo: boolean }) {
  const p = usePrefs();
  const supported = typeof window !== 'undefined' && 'Notification' in window;
  const [perm, setPerm] = useState<string>(supported ? Notification.permission : 'unsupported');
  const toggleNotify = async (on: boolean) => {
    if (on && supported && Notification.permission === 'default') setPerm(await Notification.requestPermission());   // asked only here, when the person turns it on
    p.set({ alagaNotify: on });
  };
  return (
    <details className="al-sect" data-testid="alaga-alerts">
      <summary>{t('al.n.title')}</summary>
      <p>{t('al.n.inapp')} <b>{t('al.n.closed')}</b></p>
      <label className="al-check"><input type="checkbox" checked={p.alagaSound} onChange={(e) => p.set({ alagaSound: e.target.checked })} />{t('al.n.sound')}</label>
      <label className="al-check"><input type="checkbox" checked={p.alagaNotify} disabled={!supported || perm === 'denied'} onChange={(e) => toggleNotify(e.target.checked)} data-testid="alaga-notify" />{t('al.n.browser')}</label>
      {!supported ? <p className="al-note">{t('al.n.unsupported')}</p> : perm === 'denied' ? <p className="al-note" data-testid="alaga-denied">{t('al.n.denied')}</p> : null}
      {demo && <p className="al-note">{t('al.n.demo')}</p>}
    </details>
  );
}

function ReminderForm({ t, init, today, rooms, caregivers, onDone }: { t: T; init: Reminder | null; today: string; rooms: { id: string; name: string }[]; caregivers: { id: string; name: string }[]; onDone: () => void }) {
  const [d, setD] = useState<Reminder>(() => init ?? {
    id: newId('al'), title: '', category: 'custom', instructions: '', source: '', notes: '', room: null, caregiverId: null,
    time: '08:00', start: today, end: '', repeat: 'daily', days: [1, 2, 3, 4, 5], paused: false, createdAt: Date.now(), editedAt: Date.now(),
  });
  const [err, setErr] = useState(false);
  const set = (p: Partial<Reminder>) => setD((x) => ({ ...x, ...p }));
  const med = d.med ?? { name: '', dose: '', how: '', ref: '' };
  const save = (e: FormEvent) => {
    e.preventDefault();
    const title = d.title.trim() || (d.category === 'medication' ? med.name.trim() : '');
    if (!title || !/^\d\d:\d\d$/.test(d.time) || (d.repeat === 'weekdays' && !d.days.length)) { setErr(true); return; }
    const r: Reminder = { ...d, title, med: d.category === 'medication' ? med : undefined, hydration: d.category === 'hydration' ? d.hydration ?? 'unknown' : undefined, end: d.end && d.end < d.start ? d.start : d.end };
    if (!init) alagaDo((x) => ({ ...x, reminders: [...x.reminders, r] }));
    else alagaDo((x) => editFrom(x, init.id, r, today, newId('al'), Date.now()));
    onDone();
  };
  return (
    <form className="al al-form" onSubmit={save} noValidate data-testid="alaga-form" aria-label={init ? t('al.edit') : t('al.add')}>
      <h1 className="h2">{init ? t('al.edit') : t('al.add')}</h1>
      {err && <p className="al-warn" role="alert">{t('al.f.required')}</p>}
      <label className="field">{t('al.f.category')}<select value={d.category} onChange={(e) => set({ category: e.target.value as AlagaCategory })} data-testid="alaga-f-category">{CATEGORIES.map((c) => <option key={c} value={c}>{t(`al.cat.${c}`)}</option>)}</select></label>
      <label className="field">{t('al.f.title')}<input type="text" value={d.title} maxLength={80} onChange={(e) => set({ title: e.target.value })} data-testid="alaga-f-title" aria-invalid={err && !d.title.trim()} /></label>
      {d.category === 'medication' && (
        <fieldset className="al-med">
          <p className="al-note">{t('al.f.medNote')}</p>
          <label className="field">{t('al.f.medName')}<input type="text" value={med.name} onChange={(e) => set({ med: { ...med, name: e.target.value } })} data-testid="alaga-f-med" /></label>
          <label className="field">{t('al.f.dose')}<input type="text" value={med.dose} onChange={(e) => set({ med: { ...med, dose: e.target.value } })} /></label>
          <label className="field">{t('al.f.how')}<input type="text" value={med.how} onChange={(e) => set({ med: { ...med, how: e.target.value } })} /></label>
          <label className="field">{t('al.f.ref')}<input type="text" value={med.ref} onChange={(e) => set({ med: { ...med, ref: e.target.value } })} /></label>
        </fieldset>
      )}
      {d.category === 'hydration' && (
        <fieldset className="al-med">
          <p className="al-note">{t('al.hyd.note')}</p>
          <label className="field">{t('al.f.hyd')}<select value={d.hydration ?? 'unknown'} onChange={(e) => set({ hydration: e.target.value as HydrationPlan })}>{(['recorded', 'restricted', 'unknown'] as const).map((k) => <option key={k} value={k}>{t(`al.hyd.${k}`)}</option>)}</select></label>
        </fieldset>
      )}
      <label className="field">{t('al.f.instructions')}<textarea rows={2} value={d.instructions} maxLength={400} onChange={(e) => set({ instructions: e.target.value })} /></label>
      <label className="field">{t('al.f.source')}<input type="text" value={d.source} placeholder={t('al.f.sourceHint')} onChange={(e) => set({ source: e.target.value })} /></label>
      <div className="al-grid">
        <label className="field">{t('al.f.time')}<input type="time" value={d.time} onChange={(e) => set({ time: e.target.value })} data-testid="alaga-f-time" /></label>
        <label className="field">{t('al.f.repeat')}<select value={d.repeat} onChange={(e) => set({ repeat: e.target.value as Repeat })} data-testid="alaga-f-repeat">{(['once', 'daily', 'weekdays'] as const).map((k) => <option key={k} value={k}>{t(`al.rep.${k}`)}</option>)}</select></label>
        <label className="field">{t('al.f.start')}<input type="date" value={d.start} onChange={(e) => set({ start: e.target.value || today })} /></label>
        {d.repeat !== 'once' && <label className="field">{t('al.f.end')}<input type="date" value={d.end} min={d.start} onChange={(e) => set({ end: e.target.value })} /></label>}
      </div>
      {d.repeat === 'weekdays' && (
        <fieldset className="al-wk"><legend className="sr">{t('al.rep.weekdays')}</legend>
          {[1, 2, 3, 4, 5, 6, 0].map((n) => <label key={n}><input type="checkbox" checked={d.days.includes(n)} onChange={(e) => set({ days: e.target.checked ? [...d.days, n] : d.days.filter((x) => x !== n) })} />{t(`al.day.${n}`)}</label>)}
        </fieldset>
      )}
      <div className="al-grid">
        <label className="field">{t('al.f.room')}<select value={d.room ?? ''} onChange={(e) => set({ room: e.target.value || null })}><option value="">{t('al.f.none')}</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
        <label className="field">{t('al.f.who')}<select value={d.caregiverId ?? ''} onChange={(e) => set({ caregiverId: e.target.value || null })}><option value="">{t('al.f.none')}</option>{caregivers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      </div>
      <label className="field">{t('al.f.notes')}<textarea rows={2} value={d.notes} maxLength={300} onChange={(e) => set({ notes: e.target.value })} /></label>
      {init && <p className="al-note">{t('al.f.editFuture')}</p>}
      <div className="row"><button className="btn" type="submit" data-testid="alaga-f-save">{t('al.save')}</button><button className="btn quiet" type="button" onClick={onDone}>{t('al.cancel')}</button></div>
    </form>
  );
}

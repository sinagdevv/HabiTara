'use client';
import { useState } from 'react';
import { useApp, useHousehold } from '@/store/app';
import { newId } from '@/store/model';
import { useHouse } from '@/store/useHouse';
import { useUi } from '@/store/ui';
import { fmtRange, type AssistLevel, type CareTask } from '@/domain/care-seed';
import { useT } from '@/i18n';
import { useName } from '@/i18n/useName';
import { placeName } from '../care';
import { fromHM, spanBetween, toHM } from './time';
import '../araw.css';

interface Draft { id: string | null; title: string; start: string; end: string; place: string; assist: AssistLevel; transport: boolean; linkedRoute: string; note: string; who: string }
const blank = (): Draft => ({ id: null, title: '', start: '09:00', end: '10:00', place: '', assist: 'standby', transport: false, linkedRoute: '', note: '', who: '' });

/** Create, edit and remove activities of the active household. The care-plan note is the family's own text and is never translated. */
export function ActivityEditor() {
  const t = useT(), st = useApp.getState(), house = useHouse(); const N = useName();
  const tasks = useHousehold((h) => h.tasks), caregivers = useHousehold((h) => h.caregivers), assignments = useHousehold((h) => h.assignments);
  const [d, setD] = useState<Draft | null>(null);
  const [err, setErr] = useState('');
  const places = [...house.rooms.map((r) => r.id), 'away', 'clinic'];

  const edit = (k: CareTask) => { setErr(''); setD({ id: k.id, title: k.title, start: toHM(k.start), end: toHM(k.start + k.duration), place: k.place, assist: k.assist, transport: k.transport, linkedRoute: k.linkedRoute ?? '', note: k.note ?? '', who: assignments[k.id] ?? '' }); };
  const save = (e: React.FormEvent) => {
    e.preventDefault(); if (!d) return;
    const s = fromHM(d.start), en = fromHM(d.end);
    if (!d.title.trim()) return setErr(t('araw.err.title'));
    if (s == null || en == null) return setErr(t('araw.err.time'));
    const dur = spanBetween(s, en);
    if (dur === 0) return setErr(t('araw.err.sameTime'));
    const id = d.id ?? newId('t');
    const base = tasks.find((x) => x.id === id);
    const task: CareTask = { ref: '', refLabel: t('araw.familyPlan'), detail: '', ...base, id, title: d.title.trim().slice(0, 80), start: s, duration: dur, place: d.place || places[0], assist: d.assist, transport: d.transport, linkedRoute: d.linkedRoute || undefined, note: d.note.trim() || undefined };
    if (d.id) st.updateTask(id, task); else st.addTask(task);
    const prev = assignments[id] ?? '';
    if (d.who !== prev) {
      // choosing a person here records that they have already said yes; the checks in assign() still apply
      const r = st.assign(id, d.who || null);
      if (!r.ok) return setErr(r.reason ?? '');
    }
    setErr(''); setD(null);
  };
  const remove = (k: CareTask) => useUi.getState().ask({ title: t('araw.removeActivity'), body: `<p>${t('araw.removeActivityBody')}</p>`, action: t('common.remove'), run: () => { st.removeTask(k.id); if (d?.id === k.id) setD(null); } });

  return (
    <div className="araw-edit" data-testid="activity-editor">
      <ul className="araw-list">
        {tasks.map((k) => (
          <li key={k.id}>
            <span className="what"><b>{N(k.title)}</b><br /><span className="small muted">{fmtRange(k.start, k.start + k.duration)} · {placeName(k.place)}</span></span>
            <span className="acts"><button className="btn quiet sm" onClick={() => edit(k)} aria-label={`${t('common.edit')}: ${N(k.title)}`}>{t('common.edit')}</button><button className="btn link sm" onClick={() => remove(k)} aria-label={`${t('common.remove')}: ${N(k.title)}`}>{t('common.remove')}</button></span>
          </li>
        ))}
        {!tasks.length && <li><span className="muted small">{t('araw.noActivities')}</span></li>}
      </ul>
      {!d && <button className="btn sm" style={{ justifySelf: 'start' }} onClick={() => { setErr(''); setD({ ...blank(), place: house.rooms[0]?.id ?? '' }); }}>{t('araw.addActivity')}</button>}
      {d && (
        <form onSubmit={save} className="araw-edit" aria-label={d.id ? t('araw.editActivity') : t('araw.addActivity')} noValidate>
          <h3 className="h3">{d.id ? t('araw.editActivity') : t('araw.addActivity')}</h3>
          <label className="field">{t('araw.f.title')}<input type="text" value={d.title} maxLength={80} onChange={(e) => setD({ ...d, title: e.target.value })} aria-invalid={!!err && !d.title.trim()} /></label>
          <div className="grid2">
            <label className="field">{t('araw.f.start')}<input type="time" value={d.start} onChange={(e) => setD({ ...d, start: e.target.value })} /></label>
            <label className="field">{t('araw.f.end')}<input type="time" value={d.end} onChange={(e) => setD({ ...d, end: e.target.value })} /></label>
          </div>
          {fromHM(d.start) != null && fromHM(d.end) != null && fromHM(d.end)! < fromHM(d.start)! && <p className="araw-note">{t('araw.crossesMidnight')}</p>}
          <div className="grid2">
            <label className="field">{t('araw.f.where')}<select value={d.place} onChange={(e) => setD({ ...d, place: e.target.value })}>{places.map((p) => <option key={p} value={p}>{placeName(p)}</option>)}</select></label>
            <label className="field">{t('araw.f.help')}<select value={d.assist} onChange={(e) => setD({ ...d, assist: e.target.value as AssistLevel })}><option value="none">{t('araw.assist.none')}</option><option value="standby">{t('araw.assist.standby')}</option><option value="hands-on">{t('araw.assist.handsOn')}</option></select></label>
          </div>
          <div className="grid2">
            <label className="field">{t('araw.f.journey')}<select value={d.linkedRoute} onChange={(e) => setD({ ...d, linkedRoute: e.target.value })}><option value="">{t('araw.f.noJourney')}</option>{house.routes.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></label>
            <label className="field">{t('araw.f.who')}<select value={d.who} onChange={(e) => setD({ ...d, who: e.target.value })}><option value="">{t('araw.f.nobodyConfirmed')}</option>{caregivers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          </div>
          <label className="check"><input type="checkbox" checked={d.transport} onChange={(e) => setD({ ...d, transport: e.target.checked })} /><span>{t('araw.f.transport')}</span></label>
          <label className="field">{t('araw.f.note')}<textarea rows={2} value={d.note} maxLength={400} onChange={(e) => setD({ ...d, note: e.target.value })} /></label>
          {err && <p role="alert" className="small" style={{ color: 'var(--terra-ink)' }}>{err}</p>}
          <div className="row"><button className="btn" type="submit">{t('common.save')}</button><button className="btn quiet" type="button" onClick={() => { setD(null); setErr(''); }}>{t('common.cancel')}</button></div>
        </form>
      )}
    </div>
  );
}

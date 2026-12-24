'use client';
import { useState } from 'react';
import { useApp } from '@/store/app';
import { scheduleStateOf } from '@/store/model';
import { useUi } from '@/store/ui';
import { fmtRange, fmtTime, type Caregiver } from '@/domain/care-seed';
import { useT } from '@/i18n';
import { useName } from '@/i18n/useName';
import { Avatar, PeriodIcon } from '../diagrams';
import type { Model } from '../useModel';
import { conflictText } from '../araw/conflicts';
import { matrixCells, PERIODS, type Cell } from './periods';
import '../araw.css';

type Key = NonNullable<Cell['mark']> | Cell['avail'];
const GLYPH: Record<Key, React.ReactNode> = {
  available: <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2" />,
  partial: <><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.7" /><path d="M8 2.5a5.5 5.5 0 0 0 0 11z" fill="currentColor" /></>,
  unavailable: <><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.7" /><path d="M4.5 11.5l7-7" stroke="currentColor" strokeWidth="1.7" /></>,
  unknown: <><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeDasharray="1.5 2" /><path d="M6.4 6.4a1.7 1.7 0 1 1 2.3 1.6c-.5.3-.7.6-.7 1.1M8 11.3v.3" fill="none" stroke="currentColor" strokeWidth="1.6" /></>,
  requested: <><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeDasharray="3 2" /><path d="M8 5v3.4l2 1.2" fill="none" stroke="currentColor" strokeWidth="1.6" /></>,
  confirmed: <><circle cx="8" cy="8" r="6.5" fill="currentColor" /><path d="M4.8 8.3l2.2 2.2 4-4.4" fill="none" stroke="var(--paper)" strokeWidth="1.8" /></>,
  conflict: <><path d="M8 2 14.5 13.5h-13z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /><path d="M8 6.5v3.2M8 11.4v.4" stroke="currentColor" strokeWidth="1.8" /></>,
};
export const Glyph = ({ k }: { k: Key }) => <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">{GLYPH[k]}</svg>;

/** "6:30–9:30 AM": drop the first AM/PM when both ends share it. */
export function shortRange(a: number, b: number): string {
  const x = fmtTime(a).replace(':00', ''), y = fmtTime(b).replace(':00', '');
  return x.slice(-2) === y.slice(-2) ? `${x.slice(0, -3)}–${y}` : `${x}–${y}`;
}

function CellView({ cell, times, tasks }: { cell: Cell; times: boolean; tasks: string }) {
  const t = useT();
  const key: Key = cell.mark ?? cell.avail;
  const showRanges = cell.avail !== 'unavailable' && cell.avail !== 'unknown' && (times || cell.avail === 'partial');
  return (
    <div className={`kw-c ${key}`}>
      <span className="kw-l"><Glyph k={key} />{t(`v4.dy.cell.${key}`)}</span>
      {cell.mark && cell.avail !== 'available' && <span className="kw-s">{t(`v4.dy.cell.${cell.avail}`)}</span>}
      {showRanges && cell.ranges.map(([a, b]) => <span key={a} className="kw-s num">{shortRange(a, b)}</span>)}
      {tasks && <span className="sr">{tasks}</span>}
    </div>
  );
}

/** Who is free, by part of the day. Every cell says its state in words, with a glyph and a pattern. Partial availability is shown as partial. */
export function CaregiverAvailabilityMatrix({ m, conflicts, selectedId, onSelect, onAdd }: { m: Model; conflicts: Model['conflicts']; selectedId: string | null; onSelect: (id: string | null) => void; onAdd: () => void }) {
  const t = useT(); const N = useName();
  const { h } = m, state = scheduleStateOf(h);
  const [times, setTimes] = useState(false);
  const titleOf = (ids: string[]) => ids.map((i) => N(h.tasks.find((k) => k.id === i)?.title ?? '')).filter(Boolean).join(', ');
  return (
    <div>
      <ul className="kw-legend" aria-label={t('v4.dy.legend')}>
        {(['available', 'partial', 'requested', 'confirmed', 'unavailable', 'conflict'] as Key[]).map((k) => <li key={k} className={`kw-c ${k}`}><span className="kw-l"><Glyph k={k} />{t(`v4.dy.cell.${k}`)}</span></li>)}
      </ul>
      <div className="kw-bar">
        <button className="btn quiet sm" aria-pressed={times} onClick={() => setTimes((v) => !v)}>{times ? t('v4.dy.hideTimes') : t('v4.dy.showTimes')}</button>
        <button className="btn sm" onClick={onAdd}>{t('araw.addPerson')}</button>
      </div>
      {h.caregivers.length === 0 ? <p className="muted">{t('v4.dy.nobodyListed')}</p> : (
        <div className="kw-scroll">
          <table className="kw-matrix" data-testid="availability-matrix">
            <caption className="sr">{t('araw.availAria')}</caption>
            <thead>
              <tr>
                <th scope="col" className="kw-who">{t('v4.dy.member')}</th>
                {PERIODS.map((p) => <th key={p.key} scope="col"><span className="kw-ph"><PeriodIcon kind={p.key} size={20} />{t(`v4.dy.period.${p.key}`)}</span><span className="kw-pr num">{shortRange(p.start, p.end)}</span></th>)}
              </tr>
            </thead>
            <tbody>
              {h.caregivers.map((c) => {
                const cells = matrixCells(c, state, h.tasks, h.requests, conflicts), on = selectedId === c.id;
                return (
                  <tr key={c.id} className={on ? 'on' : ''}>
                    <th scope="row" className="kw-who">
                      <button className="kw-name" aria-expanded={on} aria-label={`${c.name}, ${c.relation}`} onClick={() => onSelect(on ? null : c.id)}>
                        <Avatar name={c.name} size={32} /><span><b>{c.name.split(' ')[0]}</b><small>{c.relation}</small></span>
                      </button>
                    </th>
                    {cells.map((cell) => <td key={cell.period}><CellView cell={cell} times={times} tasks={titleOf(cell.taskIds)} /></td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** What one person can do, what they have said yes to, what they have been asked, and where it clashes. */
export function MemberDetail({ m, c, conflicts, onEdit, onClose }: { m: Model; c: Caregiver; conflicts: Model['conflicts']; onEdit: () => void; onClose: () => void }) {
  const t = useT(), st = useApp.getState(); const N = useName();
  const { h } = m, state = scheduleStateOf(h);
  const mine = h.tasks.filter((k) => h.assignments[k.id] === c.id);
  const asked = h.tasks.filter((k) => !h.assignments[k.id] && h.requests[k.id]?.caregiverId === c.id && h.requests[k.id].status === 'requested');
  const clashes = conflicts.filter((x) => x.caregiverId === c.id && mine.some((k) => k.id === x.taskId) && ['unavailable', 'unsuitable', 'double-booked'].includes(x.kind));
  const w = state.unavailableAllDay.includes(c.id) ? [] : c.windows;
  const remove = () => useUi.getState().ask({ title: t('araw.removePerson'), body: `<p>${t('araw.removePersonBody')}</p>`, action: t('common.remove'), run: () => { st.removeCaregiver(c.id); onClose(); } });
  const list = (rows: string[]) => rows.length ? <ul className="kw-ul">{rows.map((r) => <li key={r}>{r}</li>)}</ul> : <span className="muted">–</span>;
  return (
    <section className="kw-detail" aria-label={c.name} data-testid="member-detail">
      <div className="kw-dh">
        <Avatar name={c.name} size={48} />
        <div><h3 className="dy-title">{c.name}</h3><p className="muted">{c.relation}{c.age ? ` · ${c.age}` : ''} · {t(`v4.dy.can.${c.maxAssist}`)}</p></div>
        <div className="kw-acts">
          <button className="btn sm" onClick={onEdit}>{t('v4.dy.editAvail')}</button>
          <button className="btn quiet sm" onClick={remove} aria-label={`${t('common.remove')}: ${c.name}`}>{t('common.remove')}</button>
          <button className="btn link sm" onClick={onClose}>{t('v4.dy.close')}</button>
        </div>
      </div>
      <dl className="kw-dl">
        <dt>{t('araw.f.available')}</dt><dd>{list(w.map((x) => fmtRange(x.start, x.end)))}</dd>
        {(c.blocked ?? []).length > 0 && <><dt>{t('araw.f.unavailable')}</dt><dd>{list((c.blocked ?? []).map((x) => fmtRange(x.start, x.end)))}</dd></>}
        <dt>{t('araw.confirmedFor')}</dt><dd>{list(mine.map((k) => `${fmtRange(k.start, k.start + k.duration)} ${N(k.title)}`))}</dd>
        {asked.length > 0 && <><dt>{t('v4.dy.requests')}</dt><dd>{list(asked.map((k) => `${fmtRange(k.start, k.start + k.duration)} ${N(k.title)}`))}</dd></>}
        {clashes.length > 0 && <><dt>{t('v4.dy.conflicts')}</dt><dd>{list(clashes.map((x) => { const k = h.tasks.find((y) => y.id === x.taskId)!; return `${k.title}: ${conflictText(t, x, k, h.caregivers)}`; }))}</dd></>}
        {c.note && <><dt>{t('araw.f.note').replace(/ \(.*\)$/, '')}</dt><dd>{c.note}</dd></>}
      </dl>
    </section>
  );
}

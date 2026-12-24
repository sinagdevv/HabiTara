'use client';
import Link from 'next/link';
import { useApp } from '@/store/app';
import { HOUSE } from '@/domain/house';
import { fmtRange, fmtTime } from '@/domain/care-seed';
import { tasksAt } from '@/domain/schedule';
import { useModel } from './useModel';
import { AssignControl, assistHelp, assistName, placeName } from './care';
import { Disclaimer } from './kit';
import { WhatIf } from './WhatIf';
import { useT, useLang } from '@/i18n';
import { trMsg } from '@/i18n/names';
import { useName } from '@/i18n/useName';
import { useConflicts, conflictText } from './araw/conflicts';
import { ActivityEditor } from './araw/ActivityEditor';
import { useDaySel, useSelectedTask } from './araw/selection';
import { TodayReal } from './alaga/TodayReal';
import './araw.css';

const houseRouteLabel = (id: string) => HOUSE.routes.find((r) => r.id === id)?.label ?? id;
const SHOWN = ['unassigned', 'no-responsible', 'unavailable', 'unsuitable', 'double-booked', 'transport', 'journey'];

export function DayPanel() {
  const tr = useT(); const N = useName(); const lang = useLang();
  const m = useModel(), { h } = m, st = useApp.getState();
  const conflicts = useConflicts(m);
  const t = useSelectedTask(m);
  const conflict = t ? conflicts.filter((c) => c.taskId === t.id && SHOWN.includes(c.kind)) : [];
  const who = t ? h.caregivers.find((c) => c.id === h.assignments[t.id]) : null;
  const isNow = !!t && tasksAt(h.tasks, h.minute).some((k) => k.id === t.id);
  const transportOk = h.transportArranged && !h.assumptions.transportUnavailable;
  const pick = (id: string, start: number) => { useDaySel.getState().set(id); st.setMinute(start % 1440); };

  return (
    <>
      <h2 className="h2">{tr('araw.title')}</h2>

      <section className="sect dy-card" aria-live="polite" data-testid="task-card" data-tour="task">
        {t ? (
          <>
            <p className="dy-when"><span className={`dy-now${isNow ? ' on' : ''}`}>{isNow ? tr('v4.dy.now') : tr('v4.dy.next')}</span> <span className="num">{fmtRange(t.start, t.start + t.duration)}</span></p>
            <h3 className="dy-title">{N(t.title)}</h3>
            <p className="muted">{placeName(t.place)} · {tr('v4.dy.minutes', { n: t.duration })}</p>
            <div className="dy-flags">
              {conflict.map((c) => (
                <p key={c.kind} className="dy-flag" data-testid={`conflict-${c.kind}`}>
                  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 2 14.5 13.5h-13z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /><path d="M8 6.5v3.2M8 11.4v.4" stroke="currentColor" strokeWidth="1.8" /></svg>
                  <span>{conflictText(tr, c, t, h.caregivers)}</span><span className="sr">{tr(`araw.c.${c.kind === 'double-booked' ? 'double' : c.kind === 'no-responsible' ? 'noResponsible' : c.kind}`)}</span>
                </p>
              ))}
            </div>
            <AssignControl m={m} task={t} />
            <details className="dy-more">
              <summary>{tr('v4.dy.details')}</summary>
              <dl className="kv">
                <dt>{tr('v4.dy.helpNeeded')}</dt><dd>{assistName(t.assist)}</dd>
                {t.transport && <><dt>{tr('v4.dy.transport')}</dt><dd>{transportOk ? tr('v4.dy.arranged') : tr('v4.dy.notArranged')}</dd></>}
                {t.linkedRoute && <><dt>{tr('araw.f.journey')}</dt><dd>{N(houseRouteLabel(t.linkedRoute))}</dd></>}
                {t.refLabel && <><dt>{tr('v4.dy.team')}</dt><dd>{trMsg(t.refLabel, lang)}</dd></>}
              </dl>
              <p className="small muted">{assistHelp(t.assist)} {t.detail}</p>
              {t.note && <p className="small">{t.note}</p>}
              {!conflict.length && t.assist !== 'none' && who && <p className="small">{tr('v4.dy.markedOk', { name: who.name.split(' ')[0] })}</p>}
              {t.transport && (
                <label className="check">
                  <input type="checkbox" checked={transportOk} disabled={h.assumptions.transportUnavailable} onChange={(e) => st.setTransport(e.target.checked)} />
                  <span>{tr('araw.transportArranged')}{h.assumptions.transportUnavailable && <small>{tr('v4.dy.whatIfOff')}</small>}</span>
                </label>
              )}
            </details>
          </>
        ) : <p className="muted">{tr('araw.quiet')}</p>}
      </section>

      <section className="sect">
        <h3 className="h3">{tr('v4.dy.theDay')}</h3>
        <ul className="dy-list" data-tour="tasklist">
          {h.tasks.map((k) => {
            const bad = conflicts.some((c) => c.taskId === k.id), a = h.caregivers.find((c) => c.id === h.assignments[k.id]);
            return (
              <li key={k.id}>
                <button className="dy-item" aria-current={t?.id === k.id} onClick={() => pick(k.id, k.start)}>
                  <b className="num">{fmtTime(k.start)}</b>
                  <span>{N(k.title)}</span>
                  <small className={bad ? 'bad' : ''}>{bad ? tr('v4.dy.needs') : a ? a.name.split(' ')[0] : tr('v4.dy.noHelp')}</small>
                </button>
              </li>
            );
          })}
        </ul>
        {!h.tasks.length && <p className="small muted">{tr('araw.noActivities')} <Link href="/care">{tr('nav.katuwang')}</Link></p>}
        <p className="dy-links"><Link href="/care">{tr('v4.dy.seeFree')}</Link></p>
      </section>

      <details className="sect dy-more">
        <summary>{tr('araw.editSummary')}</summary>
        <div style={{ paddingTop: '.8rem' }}><ActivityEditor /></div>
      </details>

      <WhatIf />
      <TodayReal />
      <Disclaimer>{tr('v4.dy.disclaimer')}</Disclaimer>
    </>
  );
}

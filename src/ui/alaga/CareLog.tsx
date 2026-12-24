'use client';
import { useApp, useHousehold } from '@/store/app';
import { addDays, dateKey, emptyAlaga, occurrencesOn } from '@/domain/alaga';
import { useT } from '@/i18n';
import { fmtClock } from './clock';

/** Review / printed summary: the last 7 days of Alaga, as reported. Unconfirmed and not-done entries and observations first. */
export function CareLog({ print }: { print?: boolean }) {
  const t = useT();
  const h = useHousehold((x) => x);
  const s = h.alaga ?? emptyAlaga();
  const hydrated = useApp((x) => x.hydrated);   // the clock and saved records exist only in the browser: never prerender this
  const now = Date.now(), today = dateKey(new Date(now));
  const who = (id: string) => h.caregivers.find((c) => c.id === id)?.name ?? id;
  const rows = Array.from({ length: 7 }, (_, i) => addDays(today, -i)).flatMap((d) => occurrencesOn(s, d, now).filter((o) => o.status !== 'upcoming' && o.status !== 'due' && o.status !== 'snoozed'));
  const attention = rows.filter((o) => o.status !== 'done' || o.record?.note);
  if (!hydrated) return null;
  if (!s.reminders.length) return print ? null : <p className="muted small">{t('al.emptyAll')}</p>;
  return (
    <section className="carelog" data-testid="care-log">
      <h3 className="h3">{t('v5.rv.care')}</h3>
      <p className="small muted">{t('v5.rv.careNote', { done: rows.filter((o) => o.status === 'done').length, total: rows.length })}</p>
      {attention.length > 0 && (
        <ul className="list">
          {attention.slice(0, print ? 40 : 8).map((o) => (
            <li key={o.key}><b>{o.date.slice(5)} {o.reminder.time}</b> {o.record?.title ?? o.reminder.title} · {t(`al.st.${o.status}`)}
              {o.record?.state && <span className="small faint"> · {t('al.reportedAt', { time: fmtClock(o.record.at), who: who(o.record.by) })}</span>}
              {o.record?.note && <><br /><span className="small">“{o.record.note}”</span></>}
            </li>
          ))}
        </ul>
      )}
      <p className="small faint">{t('al.selfReport')}</p>
    </section>
  );
}

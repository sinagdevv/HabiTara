'use client';
import Link from 'next/link';
import { useApp, useHousehold } from '@/store/app';
import { dateKey, emptyAlaga, occurrencesOn } from '@/domain/alaga';
import { useT } from '@/i18n';
import { useNow } from './clock';

/** Inside Araw: today's real Alaga reminders, read-only and set apart. The simulated clock is not used here and nothing here can be recorded from the simulation. */
export function TodayReal() {
  const t = useT();
  const now = useNow(60_000);
  const s = useHousehold((h) => h.alaga) ?? emptyAlaga();
  const hydrated = useApp((x) => x.hydrated);   // the clock and saved records exist only in the browser: never prerender this
  const list = occurrencesOn(s, dateKey(new Date(now)), now);
  if (!hydrated || !list.length) return null;
  return (
    <section className="today-real" data-testid="today-real" aria-label={t('al.today.real')}>
      <b>{t('al.today.real')}</b>
      <span className="al-note">{t('al.today.realNote')}</span>
      <ul>{list.slice(0, 5).map((o) => <li key={o.key}><span className="num">{o.reminder.time}</span> {o.reminder.title} · {t(`al.st.${o.status}`)}</li>)}</ul>
      <Link className="btn quiet sm" href="/alaga">{t('v5.tab.alaga')}</Link>
    </section>
  );
}

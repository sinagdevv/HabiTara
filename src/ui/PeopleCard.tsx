'use client';
import Link from 'next/link';
import { useHousehold } from '@/store/app';
import { useUi } from '@/store/ui';
import { fmtRange } from '@/domain/care-seed';
import { dateKey, emptyAlaga, occurrencesOn } from '@/domain/alaga';
import { useT } from '@/i18n';
import { useNow } from './alaga/clock';
import { Icon } from './Icon';

/** People in the house: chips that open a card (the 3D wheelchair and the family markers open the same card).
 *  Patient: what the family recorded and today's real reminders. Family member: recorded availability and responsibilities.
 *  Availability is what the family typed; it is never taken as consent. */
export function PeopleCard() {
  const t = useT();
  const person = useUi((s) => s.person), setPerson = useUi((s) => s.setPerson);
  const h = useHousehold((x) => x);
  const now = useNow(60_000);
  const patient = h.profile.preferredName.trim() || t('v5.pp.patient');
  const cg = person && person !== 'patient' ? h.caregivers.find((c) => c.id === person) : null;
  return (
    <div className="pp" data-testid="people">
      <div className="pp-chips" role="group" aria-label={t('v5.pp.people')}>
        <button className="pp-chip" aria-pressed={person === 'patient'} onClick={() => setPerson(person === 'patient' ? null : 'patient')} data-testid="person-patient"><Icon name="rehearse" size={16} />{patient}</button>
        {h.caregivers.slice(0, 4).map((c) => (
          <button key={c.id} className="pp-chip" aria-pressed={person === c.id} onClick={() => setPerson(person === c.id ? null : c.id)}><i style={{ background: c.color }} aria-hidden="true" />{c.name.split(' ')[0]}</button>
        ))}
      </div>
      {person && (
        <section className="pp-card" aria-label={person === 'patient' ? patient : cg?.name} data-testid="person-card">
          <button className="ibtn pp-x" aria-label={t('common.close')} onClick={() => setPerson(null)}><Icon name="x" size={16} /></button>
          {person === 'patient' ? (() => {
            const list = occurrencesOn(h.alaga ?? emptyAlaga(), dateKey(new Date(now)), now).filter((o) => o.status !== 'done');
            return (
              <>
                <h2>{patient}</h2>
                <p className="pp-meta">{t(`v5.pp.move.${h.profile.movement}`)}</p>
                {h.profile.restrictions && <p className="pp-meta">{t('v5.pp.restrictions')}: {h.profile.restrictions}</p>}
                <h3>{t('al.today.real')}</h3>
                {list.length ? <ul>{list.slice(0, 4).map((o) => <li key={o.key}><span className="num">{o.reminder.time}</span> {o.reminder.title} · {t(`al.st.${o.status}`)}</li>)}</ul> : <p className="pp-meta">{t('al.empty')}</p>}
                <div className="pp-acts"><Link className="btn sm" href="/alaga">{t('v5.tab.alaga')}</Link><Link className="btn quiet sm" href="/profile">{t('v5.tab.profile')}</Link></div>
              </>
            );
          })() : cg ? (
            <>
              <h2>{cg.name}</h2>
              <p className="pp-meta">{cg.relation}</p>
              <p className="pp-meta">{t('v5.pp.available')}: {cg.windows.map((w) => fmtRange(w.start, w.end)).join(', ') || '—'}</p>
              <h3>{t('v5.pp.resp')}</h3>
              {(() => {
                const mine = h.tasks.filter((k) => h.assignments[k.id] === cg.id);
                const asked = h.tasks.filter((k) => h.requests[k.id]?.caregiverId === cg.id && h.requests[k.id]?.status === 'requested');
                return (
                  <ul>
                    {mine.map((k) => <li key={k.id}><span className="num">{fmtRange(k.start, k.start + k.duration)}</span> {k.title} · {t('v5.pp.confirmed')}</li>)}
                    {asked.map((k) => <li key={k.id}><span className="num">{fmtRange(k.start, k.start + k.duration)}</span> {k.title} · {t('v5.pp.requested')}</li>)}
                    {!mine.length && !asked.length && <li>{t('v5.pp.none')}</li>}
                  </ul>
                );
              })()}
              <p className="pp-meta">{t('v5.pp.consent')}</p>
              <div className="pp-acts"><Link className="btn sm" href="/care">{t('v5.tab.family')}</Link></div>
            </>
          ) : null}
        </section>
      )}
    </div>
  );
}

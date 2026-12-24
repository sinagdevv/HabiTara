'use client';
import { useHousehold } from '@/store/app';
import { fmtRange } from '@/domain/care-seed';
import { overlappingAssignments } from '@/domain/schedule';
import { useT } from '@/i18n';
import { useName } from '@/i18n/useName';
import '../araw.css';

/** The text alternative to the availability chart, plus overlapping responsibilities. */
export function AvailabilityTable() {
  const t = useT(); const N = useName();
  const caregivers = useHousehold((h) => h.caregivers), tasks = useHousehold((h) => h.tasks), assignments = useHousehold((h) => h.assignments);
  const overlaps = overlappingAssignments(tasks, assignments);
  return (
    <div>
      <div className="araw-scroll"><table className="araw-table" data-testid="availability-table">
        <caption className="sr">{t('araw.availAria')}</caption>
        <thead><tr><th scope="col">{t('araw.f.name')}</th><th scope="col">{t('araw.f.available')}</th><th scope="col">{t('araw.f.unavailable')}</th><th scope="col">{t('araw.confirmedFor')}</th></tr></thead>
        <tbody>{caregivers.map((c) => (
          <tr key={c.id}>
            <th scope="row">{c.name}<div className="small muted">{c.relation}</div></th>
            <td>{c.windows.map((w) => fmtRange(w.start, w.end)).join(', ') || '–'}</td>
            <td>{(c.blocked ?? []).map((w) => fmtRange(w.start, w.end)).join(', ') || '–'}</td>
            <td>{tasks.filter((k) => assignments[k.id] === c.id).map((k) => `${N(k.title)} (${fmtRange(k.start, k.start + k.duration)})`).join('; ') || '–'}</td>
          </tr>))}</tbody>
      </table></div>
      <div role="status" style={{ marginTop: '.8rem' }} data-testid="overlaps">
        {overlaps.length ? overlaps.map((o) => <p key={o.a.id + o.b.id} className="small"><span className="tag bad">{t('araw.overlap')}</span> {t('araw.overlapText', { name: caregivers.find((c) => c.id === o.caregiverId)?.name ?? '', a: o.a.title, b: o.b.title })}</p>) : <p className="small muted">{t('araw.noOverlap')}</p>}
      </div>
    </div>
  );
}

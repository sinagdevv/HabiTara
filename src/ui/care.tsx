'use client';
import { useApp } from '@/store/app';
import { usePrefs } from '@/store/prefs';
import { scheduleStateOf } from '@/store/model';
import { HOUSE } from '@/domain/house';
import { can, whyNot } from '@/domain/permissions';
import { assignmentState, eligibleCaregivers, isAvailable, isSuitable, caregiverWindows } from '@/domain/schedule';
import { fmtRange, type CareTask, type Caregiver } from '@/domain/care-seed';
import { translate, useT } from '@/i18n';
import { trName } from '@/i18n/names';
import { Avatar } from './diagrams';
import type { Model } from './useModel';
import './araw.css';

const tr = (key: string, vars?: Record<string, string | number>) => translate(usePrefs.getState().lang, key, vars);

/** A room of the active household, or an away place. Reads the live active house, so it follows household switches. */
export const placeName = (p: string) => (p === 'clinic' ? tr('v4.dy.place.clinic') : p === 'away' ? tr('v4.dy.place.away') : trName(HOUSE.rooms.find((r) => r.id === p)?.name ?? p, usePrefs.getState().lang));
export const assistName = (a: string) => tr(`v4.dy.assist.${a}`);
export const assistHelp = (a: string) => tr(`v4.dy.assistHelp.${a}`);

/** Why someone cannot be assigned, in plain words. */
export function whyNotEligible(m: Model, task: CareTask, c: Caregiver): string | null {
  const { h } = m, state = scheduleStateOf(h);
  if (eligibleCaregivers(task, h.tasks, h.caregivers, state).some((e) => e.id === c.id)) return null;
  if (!isAvailable(c, state, task.start, task.start + task.duration)) {
    const w = caregiverWindows(c, state);
    if (!w.length) return tr('v4.dy.why.allDay');
    const blocked = (c.blocked ?? []).find((b) => task.start < b.end && b.start < task.start + task.duration);
    return blocked ? tr('v4.dy.why.blocked', { range: fmtRange(blocked.start, blocked.end) }) : tr('v4.dy.why.notAvail', { range: fmtRange(task.start, task.start + task.duration), free: w.map((x) => fmtRange(x.start, x.end)).join(', ') });
  }
  if (!isSuitable(c, task)) return tr('v4.dy.why.unsuitable', { level: tr(`v4.dy.level.${task.assist}`) });
  const other = h.tasks.find((t) => t.id !== task.id && h.assignments[t.id] === c.id && t.start < task.start + task.duration && task.start < t.start + t.duration);
  return other ? tr('v4.dy.why.double', { title: other.title }) : tr('v4.dy.why.other');
}

/** State as words, a glyph and a border pattern: never colour alone. */
export function StateTag({ kind, children }: { kind: 'ok' | 'warn' | 'bad' | ''; children: React.ReactNode }) {
  return <span className={`dy-state ${kind}`}>{children}</span>;
}

/** Who can take this activity. A confirmed person is shown alone. Otherwise: the pending request, then people who can be asked, and the rest behind an expander. */
export function AssignControl({ m, task }: { m: Model; task: CareTask }) {
  const t = useT();
  const { h } = m, role = useApp((s) => s.role), st = useApp.getState();
  const cur = h.assignments[task.id], req = h.requests[task.id];
  const ok = can(role, 'assign-caregiver');
  if (task.assist === 'none') return <p className="small muted">{t('v4.dy.noHelpNeeded')}</p>;
  const rows = h.caregivers.map((c) => ({ c, why: whyNotEligible(m, task, c), first: c.name.split(' ')[0], asked: req?.caregiverId === c.id ? req.status : null }));
  const confirmed = rows.find((r) => r.c.id === cur);
  const pending = confirmed ? [] : rows.filter((r) => r.asked === 'requested');
  const rest = confirmed ? [] : rows.filter((r) => r.asked !== 'requested');
  const free = rest.filter((r) => !r.why), blocked = rest.filter((r) => r.why);
  const who = (r: (typeof rows)[number]) => <span className="dy-who"><Avatar name={r.c.name} size={36} /><span><b>{r.first}</b> <span className="muted">{r.c.relation}</span></span></span>;
  const ask = (r: (typeof rows)[number], enabled: boolean) => (
    <button className="btn sm" onClick={() => st.requestHelp(task.id, r.c.id)} disabled={!enabled || !ok} data-testid={`assign-${task.id}-${r.c.id}`} aria-label={t('araw.askAria', { name: r.first, task: trName(task.title, usePrefs.getState().lang) })}>
      {enabled ? (r.asked === 'declined' || r.asked === 'cancelled' ? t('araw.askAgain') : t('araw.ask', { name: r.first })) : t('v4.dy.cantAsk')}
    </button>
  );
  return (
    <div className="dy-assign" data-testid={`assign-${task.id}`}>
      {confirmed && (
        <div className="dy-person" data-state="Confirmed">
          <span className="dy-who"><Avatar name={confirmed.c.name} size={40} /><span><b>{confirmed.c.name}</b> <span className="muted">{confirmed.c.relation}</span>
            <span className="dy-line"><StateTag kind="ok"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2" /></svg>{t('araw.state.confirmed')}</StateTag> <span className="num">{fmtRange(task.start, task.start + task.duration)}</span></span></span></span>
          <button className="btn quiet sm" onClick={() => st.assign(task.id, null)} disabled={!ok}>{t('araw.unassign')}</button>
        </div>
      )}
      {pending.map((r) => (
        <div key={r.c.id} className="dy-person" data-state="Requested">
          {who(r)}
          <span className="dy-line"><StateTag kind="warn"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeDasharray="3 2" /><path d="M8 5v3.4l2 1.2" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>{t('araw.state.requested')}</StateTag> <span data-testid="requested-note">{t('araw.waiting')}</span></span>
          <span className="dy-acts" role="group" aria-label={t('araw.simulatedReply', { name: r.first })}>
            <span className="small muted">{t('v4.dy.demoReply')}</span>
            <button className="btn sm" onClick={() => st.reply(task.id, true)} data-testid={`reply-yes-${task.id}`}>{t('araw.saysYes', { name: r.first })}</button>
            <button className="btn quiet sm" onClick={() => st.reply(task.id, false)} data-testid={`reply-no-${task.id}`}>{t('v4.dy.saysNo', { name: r.first })}</button>
            <button className="btn link sm" onClick={() => st.cancelRequest(task.id)} disabled={!ok}>{t('araw.cancelRequest')}</button>
          </span>
        </div>
      ))}
      {free.length > 0 && <>
        <h4 className="dy-sub">{pending.length ? t('v4.dy.orAsk') : t('v4.dy.whoCanHelp')}</h4>
        {free.map((r) => (
          <div key={r.c.id} className="dy-person" data-state={r.asked === 'declined' ? 'Declined' : r.asked === 'cancelled' ? 'Cancelled' : 'Available'}>
            {who(r)}
            {(r.asked === 'declined' || r.asked === 'cancelled') && <StateTag kind="bad">{t(`araw.state.${r.asked}`)}</StateTag>}
            {ask(r, true)}
          </div>
        ))}
      </>}
      {!confirmed && !free.length && !pending.length && <p className="small dy-warn">{t('v4.dy.nobodyFree')}</p>}
      {blocked.length > 0 && (
        <details className="dy-more">
          <summary>{t('v4.dy.notAvailable', { n: blocked.length })}</summary>
          {blocked.map((r) => (
            <div key={r.c.id} className="dy-person" data-state={r.asked === 'declined' ? 'Declined' : 'Unavailable'}>
              {who(r)}
              <span className="small muted dy-why">{r.why}</span>
              {ask(r, false)}
            </div>
          ))}
        </details>
      )}
      {!ok && <p className="small muted">{whyNot(role, 'assign-caregiver')}</p>}
      <span className="sr" data-testid={`astate-${task.id}`}>{usePrefs.getState().lang === 'fil' ? tr(`araw.state.${assignmentState(task.id, h.assignments, h.requests)}`) : assignmentState(task.id, h.assignments, h.requests)}</span>
    </div>
  );
}

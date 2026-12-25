'use client';
import { useState } from 'react';
import { useApp } from '@/store/app';
import { can } from '@/domain/permissions';
import { fmtRange, fmtTime, type CareTask } from '@/domain/care-seed';
import { assignmentState } from '@/domain/schedule';
import { useT } from '@/i18n';
import { Icon } from './Icon';
import { useName } from '@/i18n/useName';
import { useModel } from './useModel';
import { AssignControl, StateTag } from './care';
import { Disclaimer } from './kit';
import { useConflicts, conflictText } from './araw/conflicts';
import { MemberEditor } from './araw/MemberEditor';
import { ActivityEditor } from './araw/ActivityEditor';
import { AvailabilityTable } from './araw/AvailabilityTable';
import { CaregiverAvailabilityMatrix, MemberDetail } from './katuwang/CaregiverAvailabilityMatrix';
import './araw.css';

const MISSING = ['unassigned', 'no-responsible'];
/** What kind of unresolved thing an activity is, in priority order. One activity appears under one heading only. */
export type Need = 'nobody' | 'waiting' | 'declined' | 'unavailable' | 'double' | 'other';
export const NEED_ORDER: Need[] = ['nobody', 'waiting', 'declined', 'unavailable', 'double', 'other'];
export function needOf(kinds: string[], req?: string): Need {
  if (req === 'requested') return 'waiting';
  if (req === 'declined') return 'declined';
  if (kinds.some((k) => MISSING.includes(k))) return 'nobody';
  if (kinds.some((k) => k === 'unavailable' || k === 'unsuitable')) return 'unavailable';
  if (kinds.includes('double-booked')) return 'double';
  return 'other';
}
const GROUP_ICON: Record<string, string> = { nobody: 'question', waiting: 'retry', declined: 'x', unavailable: 'care', double: 'swap', other: 'flag' };
const OTHER = ['unavailable', 'unsuitable', 'double-booked', 'transport', 'journey'];

/** Katuwang, family side: what still needs someone first, then who is free and who has said yes. */
export function CarePage() {
  const t = useT(); const N = useName();
  const m = useModel(), { h } = m, st = useApp.getState(), role = useApp((s) => s.role);
  const conflicts = useConflicts(m);
  const [open, setOpen] = useState<string | null>(null);
  const [member, setMember] = useState<string | null>(null);
  const [editor, setEditor] = useState<string | 'new' | null>(null);
  const name = h.profile.preferredName || h.meta.name;
  const kinds = (id: string) => conflicts.filter((c) => c.taskId === id);
  const missing = h.tasks.filter((k) => kinds(k.id).some((c) => MISSING.includes(c.kind)));
  const other = h.tasks.filter((k) => !missing.includes(k) && kinds(k.id).some((c) => OTHER.includes(c.kind)));
  const sel = h.caregivers.find((c) => c.id === member), editing = editor === 'new' ? 'new' : h.caregivers.find((c) => c.id === editor);
  const total = missing.length + other.length;
  const heading = total ? t(total === 1 ? 'v4.dy.attn.one' : 'v4.dy.attn.many', { n: total }) : t('v4.dy.allCovered');

  const line = (k: CareTask) => {
    const req = h.requests[k.id], who = h.caregivers.find((c) => c.id === req?.caregiverId)?.name.split(' ')[0] ?? '';
    if (req?.status === 'requested') return <StateTag kind="warn">{t('v4.dy.askedWaiting', { name: who })}</StateTag>;
    if (req?.status === 'declined') return <StateTag kind="bad">{t('v4.dy.saidNo', { name: who })}</StateTag>;
    const c = kinds(k.id).find((x) => [...MISSING, ...OTHER].includes(x.kind))!;
    return <StateTag kind="bad">{conflictText(t, c, k, h.caregivers)}</StateTag>;
  };
  const attention = [...missing, ...other];
  const needOfTask = (k: CareTask) => needOf(kinds(k.id).map((c) => c.kind), h.requests[k.id]?.status);
  const rowButton = (k: CareTask) => <button className={`btn sm${open === k.id ? ' quiet' : ''}`} aria-expanded={open === k.id} onClick={() => setOpen(open === k.id ? null : k.id)}>{t(`v4.dy.act.${needOfTask(k)}`)}</button>;
  const groups = NEED_ORDER.map((n) => ({ n, items: attention.filter((k) => needOfTask(k) === n) })).filter((g) => g.items.length > 0);

  return (
    <div className="wrap kw-page">
      <header><h1 className="h1" style={{ fontSize: 'clamp(2rem,2.6vw + .8rem,3rem)' }}>{t('katuwang.family.title', { name })}</h1></header>

      <section aria-labelledby="needs" data-testid="needs-someone">
        <h2 id="needs" className="h2">{heading}</h2>
        {groups.map((g) => (
          <div key={g.n} className={`kw-grp g-${g.n}`}>
            <h3 className="kw-gh"><Icon name={GROUP_ICON[g.n]} size={18} />{t(`v4.dy.grp.${g.n}`)}<span className="kw-gn">{g.items.length}</span></h3>
            <ul className="kw-needs">
              {g.items.map((k) => (
                <li key={k.id}>
                  <div className="kw-row">
                    <b className="num kw-t">{fmtRange(k.start, k.start + k.duration)}</b>
                    <span className="kw-title">{N(k.title)}</span>
                    <span className="kw-st">{line(k)}</span>
                    {rowButton(k)}
                  </div>
                  {open === k.id && <div className="kw-open"><AssignControl m={m} task={k} /></div>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section aria-labelledby="free">
        <h2 id="free" className="h2">{t('v7.fam.day')}</h2>
        {/* V7: the day first (time · activity · who · status); everyone's hours are the detailed view */}
        <ol className="kw-day" data-testid="family-day">
          {[...h.tasks].filter((k) => k.place !== 'away').sort((a, b) => a.start - b.start).map((k) => {
            const who = h.caregivers.find((c) => c.id === h.assignments[k.id]), req = h.requests[k.id];
            const asked = req?.status === 'requested' ? h.caregivers.find((c) => c.id === req.caregiverId) : undefined;
            return (
              <li key={k.id} data-open={!who ? '1' : undefined}>
                <time>{fmtTime(k.start)}</time><span>{N(k.title)}</span>
                <b>{who ? who.name.split(' ')[0] : asked ? `${asked.name.split(' ')[0]} · ${t('st.5.asked')}` : t('st.5.nobody')}</b>
              </li>
            );
          })}
        </ol>
        <details className="dy-more" style={{ marginTop: '.8rem' }}>
          <summary>{t('v7.fam.hours')}</summary>
          <div style={{ paddingTop: '.8rem' }}>
            <CaregiverAvailabilityMatrix m={m} conflicts={conflicts} selectedId={member} onSelect={setMember} onAdd={() => { setEditor('new'); setMember(null); }} />
            {sel && !editing && <MemberDetail m={m} c={sel} conflicts={conflicts} onEdit={() => setEditor(sel.id)} onClose={() => setMember(null)} />}
            {editing && <div style={{ marginTop: '1rem' }}><MemberEditor key={editor} target={editing} onClose={() => setEditor(null)} /></div>}
            {h.caregivers.length > 0 && <div style={{ paddingTop: '1rem' }}><AvailabilityTable /></div>}
          </div>
        </details>
      </section>

      <section id="acts" aria-labelledby="actsh">
        <h2 id="actsh" className="h2">{t('katuwang.family.activities')}</h2>
        <div className="araw-scroll">
          <table className="araw-table kw-acts-table" data-testid="tasks-table">
            <thead><tr><th>{t('araw.f.start')}</th><th>{t('araw.f.activity')}</th><th>{t('araw.f.who')}</th></tr></thead>
            <tbody>
              {h.tasks.map((k) => {
                const who = h.caregivers.find((c) => c.id === h.assignments[k.id]), a = assignmentState(k.id, h.assignments, h.requests), inNeeds = attention.includes(k);
                return (
                  <tr key={k.id}>
                    <td className="num" style={{ whiteSpace: 'nowrap' }}>{fmtTime(k.start)}</td>
                    <td><button className="btn link kw-link" aria-expanded={open === k.id} onClick={() => setOpen(open === k.id ? null : k.id)}>{N(k.title)}</button>
                      {open === k.id && !inNeeds && <div className="kw-open"><AssignControl m={m} task={k} /></div>}</td>
                    <td>{who ? who.name.split(' ')[0] : <span className="muted">{k.assist === 'none' ? '–' : t(`araw.state.${a}`)}</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <label className="check" style={{ marginTop: '1rem' }}>
          <input type="checkbox" checked={h.transportArranged && !h.assumptions.transportUnavailable} disabled={!can(role, 'assign-caregiver') || h.assumptions.transportUnavailable} onChange={(e) => st.setTransport(e.target.checked)} />
          <span>{t('araw.transportArranged')}</span>
        </label>
        <details className="dy-more" style={{ marginTop: '1rem' }}><summary>{t('araw.editSummary')}</summary><div style={{ paddingTop: '1rem' }}><ActivityEditor /></div></details>
      </section>

      <Disclaimer>{t('v4.dy.kwDisclaimer')}</Disclaimer>
    </div>
  );
}

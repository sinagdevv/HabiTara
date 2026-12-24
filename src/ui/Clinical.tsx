'use client';
import { Fragment, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/store/app';
import { useUi } from '@/store/ui';
import { usePrefs, fmtLen } from '@/store/prefs';
import { useHouse } from '@/store/useHouse';
import { useT } from '@/i18n';
import { fmtRange, fmtTime } from '@/domain/care-seed';
import { INSTRUCTIONS } from '@/domain/instructions-seed';
import { EQUIPMENT_LABEL, STATUS_LABEL } from '@/domain/equipment';
import { compareLayouts, type Comparison } from '@/domain/proposals';
import { chairOf } from '@/domain/equipment';
import { useView } from '@/spatial/view';
import { emit } from '@/store/events';
import { useModel, type Model } from './useModel';
import { ItemCard, when } from './ItemCard';
import { Disclaimer, LabelTag, Sect } from './kit';
import { Icon } from './Icon';
import { assistName } from './care';
import { ConcernList } from './katuwang/Concerns';
import { HomegoingReview } from './katuwang/Homegoing';
import { AlalayPanel } from './Alalay';
import './review.css';

const counts = (m: Model) => ({
  obstructions: m.items.filter((i) => i.kind === 'route').length,
  measures: m.items.filter((i) => i.kind === 'measure').length,
  gaps: m.items.filter((i) => i.kind === 'schedule').length,
  instr: m.items.filter((i) => i.kind === 'instruction').length,
  proposals: m.items.filter((i) => i.kind === 'proposal').length,
});
const H1 = { fontSize: 'clamp(2.2rem,3vw+1rem,3.4rem)' } as const;
const CONDITION: Record<string, string> = { stroke: 'stroke recovery', fracture: 'fracture recovery', 'post-surgical': 'post-surgical recovery', 'long-term': 'long-term mobility limitations', other: 'another documented condition', unspecified: 'not specified' };

/** Read-only view of the recovery profile. The care team sees what the family recorded; nothing here is derived from the condition. */
function ProfileView({ h }: { h: Model['h'] }) {
  const t = useT(), p = h.profile, eq = p.equipment, units = usePrefs((s) => s.units);
  return (
    <Sect title={t('team.profile')}>
      <dl className="kv" data-testid="profile-readonly">
        <dt>Preferred name</dt><dd>{p.preferredName || t('team.unknown')}</dd>
        <dt>Age</dt><dd>{p.age ?? t('team.unknown')}</dd>
        <dt>Condition (context only)</dt><dd>{CONDITION[p.condition]}</dd>
        <dt>Moves around</dt><dd>{p.movement}</dd>
        <dt>Needs help with</dt><dd>{p.assistWith.length ? p.assistWith.join(', ') : t('team.unknown')}</dd>
        <dt>Stairs in the plan</dt><dd>{p.stairs}</dd>
        <dt>Equipment</dt><dd>{EQUIPMENT_LABEL[eq.type]}</dd>
        <dt>Width / length</dt><dd>{eq.width != null ? fmtLen(eq.width, units) : t('team.unknown')} / {eq.length != null ? fmtLen(eq.length, units) : t('team.unknown')}</dd>
        <dt>Measurement</dt><dd>{STATUS_LABEL[eq.status]}</dd>
      </dl>
      {p.restrictions && <p className="small" style={{ marginTop: '.5rem' }}><b>Documented restrictions (family’s words):</b> {p.restrictions}</p>}
      {p.professionalInstructions && <p className="small"><b>Instructions recorded:</b> {p.professionalInstructions}</p>}
    </Sect>
  );
}

export function CasesPage() {
  const t = useT(), m = useModel(), { h } = m, c = counts(m), shared = h.concerns.filter((x) => x.state !== 'draft' && x.state !== 'closed').length;
  return (
    <div className="wrap">
      <header><h1 className="h1" style={H1}>{t('team.cases')}</h1>
        <p className="lede" style={{ maxWidth: '46ch', marginTop: '.8rem' }}>{t('team.simulated')}</p></header>
      <article className="cols-2" aria-labelledby="case1" style={{ borderTop: '1px solid var(--ink)', paddingTop: '1.6rem' }}>
        <div>
          <h2 id="case1" className="h2" style={{ fontSize: '2rem' }}>{h.profile.preferredName || h.meta.name}</h2>
          <p className="muted">{h.meta.name}{h.profile.age != null ? `, ${h.profile.age}` : ''}. {h.meta.kind === 'demo' ? t('common.fictional') : ''}</p>
          <p className="small" style={{ margin: '.8rem 0' }}>{h.sharedAt ? <>Shared by the family {when(h.sharedAt)}.</> : <>The family has not pressed “Share” yet. You can still look; this is a local simulation.</>}</p>
          <div className="row" style={{ marginTop: '1.2rem' }}><Link className="btn" href="/clinical/assessment">{t('team.openCase')}</Link><Link className="btn quiet" href="/clinical/summary">{t('review.hg.title')}</Link></div>
        </div>
        <dl className="kv" style={{ alignContent: 'start' }}>
          <dt>Modeled obstructions</dt><dd>{c.obstructions}</dd><dt>Measurements needed</dt><dd>{c.measures}</dd><dt>Activities without help arranged</dt><dd>{c.gaps}</dd>
          <dt>Hypothetical changes</dt><dd>{c.proposals}</dd><dt>Family questions</dt><dd>{h.questions.length}</dd><dt>Open concerns</dt><dd>{shared}</dd><dt>Items reviewed</dt><dd>{Object.keys(h.reviewed).length} of {m.items.length}</dd>
        </dl>
      </article>
      <Disclaimer>Counts are open items, not a readiness measure. There is deliberately no score and no approval step: this space supports a conversation between a family and their care team.</Disclaimer>
    </div>
  );
}

/** Original versus a proposed layout, read-only. Runs the real planner on demand (a second or two), never on every render. */
function Proposals({ m }: { m: Model }) {
  const t = useT(), house = useHouse(), { h } = m;
  const [out, setOut] = useState<Record<string, Comparison>>({});
  const chair = chairOf(h.profile.equipment, h.assumptions);
  return (
    <Sect title={t('team.proposals')}>
      {!h.proposals.length && <p className="small muted">{t('team.proposals.none')}</p>}
      <ul className="list tight">{h.proposals.map((p) => {
        const c = out[p.id];
        return (
          <li key={p.id}><b>{p.title}</b> <span className="small faint">{when(p.createdAt)}</span>
            <div className="small">Moved: {p.moved.map((id) => house.furniture.find((f) => f.id === id)?.label ?? id).join(', ') || '—'}</div>
            {!c && <button className="btn link sm" disabled={!chair} onClick={() => setOut({ ...out, [p.id]: compareLayouts({ house, layout: h.layout, structural: h.structural, assumptions: h.assumptions, chair: chair! }, p.layout) })}>Calculate original vs proposed</button>}
            {c && <ul className="small">{house.routes.map((r) => <li key={r.id}>{r.label}: {c.before[r.id].label} → <b>{c.after[r.id].label}</b></li>)}{c.introduced.length > 0 && <li className="stale-note">New obstruction introduced on {c.introduced.length} journey(s).</li>}</ul>}
          </li>);
      })}</ul>
    </Sect>
  );
}

export function AssessmentPanel() {
  const t = useT(), m = useModel(), { h } = m, st = useApp.getState(), ui = useUi(), units = usePrefs((s) => s.units), house = useHouse();
  const items = m.items.filter((i) => i.kind === 'route' || i.kind === 'measure' || i.kind === 'proposal');
  const eq = h.profile.equipment;
  return (
    <>
      <div><h2 className="h2">Home assessment</h2>
        <p className="muted small measure">{h.profile.preferredName ? `${h.profile.preferredName}’s` : 'The'} home as modeled from the family’s measurements. Inspect a room, check the original numbers, and leave notes attributed to you.</p></div>
      <ProfileView h={h} />
      <Sect title={t('team.dims')}>
        <dl className="kv" data-testid="dims">
          <dt>Modeled chair width</dt><dd>{eq.width != null ? fmtLen(eq.width, units) : t('team.unknown')}</dd><dt>Modeled chair length</dt><dd>{eq.length != null ? fmtLen(eq.length, units) : t('team.unknown')}</dd>
          <dt>Extra clearance each side</dt><dd>{fmtLen(eq.margin, units)}</dd><dt>Recorded maximum threshold</dt><dd>{fmtLen(eq.maxThreshold, units)}</dd>
          {house.openings.filter((o) => o.kind === 'door').map((o) => <Fragment key={o.id}><dt>{o.label}</dt><dd>{fmtLen(h.structural.openingWidth[o.id] ?? o.width, units)}{h.structural.openingWidth[o.id] != null ? ' (what-if)' : ''}</dd></Fragment>)}
          {house.step && <><dt>{house.step.label}</dt><dd>{fmtLen(h.structural.stepHeight ?? house.step.height, units)}</dd></>}
        </dl>
        <p className="small muted" style={{ marginTop: '.5rem' }}>Inputs recorded by the family or supplied by the fictional scenario. A geometric model is not a measurement of the real home.</p>
      </Sect>
      <Sect title="Inspect a room">
        <div className="row" data-tour="inspect-rooms">{house.rooms.map((r) => <button key={r.id} className="btn quiet sm" aria-pressed={h.selectedRoom === r.id} onClick={() => st.selectRoom(r.id)}>{r.name}</button>)}</div>
        <div className="row" style={{ marginTop: '.8rem' }}>
          <button className="btn sm" onClick={() => { ui.setCompare(true); emit('compare-opened'); }}><Icon name="compare" size={16} />Compare layouts</button>
          <button className="btn quiet sm" onClick={() => useView.getState().send({ kind: 'reset' })}>Whole home</button>
        </div>
      </Sect>
      <Sect title={t('team.routes')}>
        <ul className="list tight">{house.routes.map((r) => <li key={r.id} className="row sp"><button className="btn link sm" onClick={() => { st.setRoute(r.id); }}>{r.label}</button>{m.routes[r.id] ? <LabelTag label={m.routes[r.id]!.label} /> : <span className="faint small">…</span>}</li>)}</ul>
      </Sect>
      <Proposals m={m} />
      <section aria-label="Items to review" data-tour="clin-items">
        <h3 className="h3" style={{ marginBottom: '.2rem' }}>For review ({items.length})</h3>
        <div className="stack-l">{items.map((i) => <ItemCard key={i.id} item={i} m={m} where="clinical" />)}</div>
        {!items.length && <p className="muted small">No open spatial items.</p>}
      </section>
      <ConcernList where="clinical" />
      <Disclaimer />
    </>
  );
}

export function PlanPage() {
  const t = useT(), m = useModel(), { h } = m, house = useHouse();
  const items = m.items.filter((i) => i.kind === 'schedule' || i.kind === 'instruction');
  const place = (p: string) => house.rooms.find((r) => r.id === p)?.name ?? (p === 'clinic' ? 'Away from home' : p);
  return (
    <div className="wrap">
      <header><h1 className="h1" style={H1}>Care plan review</h1>
        <p className="lede" style={{ maxWidth: '50ch', marginTop: '.8rem' }}>The first 24 hours as the family has arranged it.</p></header>
      <section><h2 className="h2" style={{ marginBottom: '.8rem' }}>{t('team.gaps')}</h2>
        {m.conflicts.length ? <ul className="list tight">{m.conflicts.map((c, i) => <li key={i}><b>{h.tasks.find((x) => x.id === c.taskId)?.title}</b>: {c.message} <span className="small faint">{c.detail}</span></li>)}</ul> : <p className="small muted">{t('team.gaps.none')}</p>}</section>
      <section><h2 className="h2" style={{ marginBottom: '.8rem' }}>The first day</h2>
        <table className="table"><thead><tr><th>Time</th><th>Activity</th><th>Help</th><th>Assigned</th><th>Finding</th></tr></thead><tbody>
          {h.tasks.map((k) => { const c = m.conflicts.filter((x) => x.taskId === k.id); const rq = h.requests[k.id]; return (
            <tr key={k.id}><td className="num">{fmtRange(k.start % 1440, (k.start + k.duration) % 1440)}</td><td><b>{k.title}</b><div className="small faint">{place(k.place)}{k.refLabel ? ` · ${k.refLabel}` : ''}</div></td><td>{assistName(k.assist)}</td>
              <td>{h.caregivers.find((x) => x.id === h.assignments[k.id])?.name ?? <span className="faint">{rq?.status === 'requested' ? 'Requested, not confirmed' : 'No one'}</span>}</td>
              <td>{c.length ? c.map((x) => <div key={x.kind} className="small" style={{ color: 'var(--terra-ink)' }}>{x.message}</div>) : <span className="faint small">No open finding</span>}</td></tr>); })}
        </tbody></table></section>
      {h.meta.demoKey === 'reyes' && <section><h2 className="h2" style={{ marginBottom: '.8rem' }}>Instructions as understood by the family</h2>
        <ul className="list">{INSTRUCTIONS.map((i) => { const r = m.results.find((x) => x.instructionId === i.id); return (
          <li key={i.id}><div className="row sp"><b>{i.title}</b>{r ? <span className={`tag ${r.status === 'matches' ? 'ok' : r.status === 'refer-to-professional' ? 'bad' : 'warn'}`}>{r.status === 'matches' ? 'Matches' : r.status === 'please-confirm' ? 'Please confirm' : r.status === 'incomplete' ? 'Details missing' : 'Refer to care team'}</span> : <span className="tag">Not yet answered</span>}</div>
            <p className="small muted">Recorded: {i.text}</p>{h.responses[i.id] && <p className="small">Family: “{h.responses[i.id].text}”</p>}{r?.findings.filter((f) => f.kind !== 'match').map((f, k) => <p key={k} className="small" style={{ color: 'var(--terra-ink)' }}>{f.message}</p>)}</li>); })}</ul></section>}
      <section><h2 className="h2" style={{ marginBottom: '.8rem' }}>Open items</h2><div className="cols-2">{items.map((i) => <ItemCard key={i.id} item={i} m={m} where="clinical" />)}</div>{!items.length && <p className="muted">Nothing open.</p>}</section>
      {m.conflicts.length > 0 && <section className="noprint"><AlalayPanel context="katuwang" /></section>}
      <Disclaimer />
    </div>
  );
}

export function QuestionsPage() {
  const m = useModel(), { h } = m;
  return (
    <div className="wrap">
      <header><h1 className="h1" style={H1}>Questions and concerns</h1>
        <p className="lede" style={{ maxWidth: '46ch', marginTop: '.8rem' }}>What the family has asked, and what the care team has asked back.</p></header>
      <section className="cols-2" style={{ alignItems: 'start' }}>
        <div><h2 className="h2" style={{ marginBottom: '.6rem' }}>From the family</h2>
          <ul className="list" data-testid="clin-questions">{[...h.profile.teamQuestions.map((q) => ({ id: q.id, text: q.text, by: 'Family', at: q.at })), ...h.questions].map((q) => <li key={q.id}>{q.text}<div className="small faint">{q.by} · {when(q.at)}</div></li>)}{!h.questions.length && !h.profile.teamQuestions.length && <li className="muted small">None yet.</li>}</ul>
          {Object.keys(h.flagged).length > 0 && <><h3 className="h3" style={{ margin: '1.4rem 0 .5rem' }}>Flagged by the family</h3><ul className="list tight">{m.items.filter((i) => h.flagged[i.id]).map((i) => <li key={i.id}>{i.title}</li>)}</ul></>}</div>
        <div><h2 className="h2" style={{ marginBottom: '.6rem' }}>Asked by the care team</h2>
          <ul className="list" data-testid="clarifications">{h.clarifications.map((c) => <li key={c.id}>{c.text}<div className="small faint">{c.by} · {when(c.at)} · about “{m.items.find((i) => i.id === c.itemId)?.title ?? c.itemId}”</div></li>)}{!h.clarifications.length && <li className="muted small">None yet. Request a clarification on any item in the home assessment.</li>}</ul></div>
      </section>
      <ConcernList where="clinical" />
    </div>
  );
}

export function SummaryPage() {
  const m = useModel(), { h } = m;
  return (
    <div className="wrap">
      <ProfileView h={h} />
      <HomegoingReview />
      <Disclaimer />
    </div>
  );
}
export { fmtTime };

'use client';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '@/store/app';
import { can, whyNot } from '@/domain/permissions';
import { INSTRUCTIONS } from '@/domain/instructions-seed';
import { useT } from '@/i18n';
import { useHouse } from '@/store/useHouse';
import { useModel } from './useModel';
import { when } from './ItemCard';
import { CareLog } from './alaga/CareLog';
import { Mark } from './brand/Mark';
import { Disclaimer } from './kit';
import { ConcernList } from './katuwang/Concerns';
import { HomegoingReview } from './katuwang/Homegoing';
import { AlalayPanel } from './Alalay';
import { FindingSummary } from './home-v4/FindingSummary';
import { ReviewPlan } from './home-v4/ReviewPlan';
import { buildFindings, type FindingGroup, type FindingView } from './home-v4/findings-view';
import './review.css';

/** "Let's review what remains." Findings in three groups, a plan with matching numbered markers, and the printable summary underneath. No score, no approval. */
export function ReviewPage() {
  const t = useT(), m = useModel(), { h } = m, house = useHouse(), st = useApp.getState(), role = useApp((s) => s.role);
  const [q, setQ] = useState(''), [sel, setSel] = useState<string | null>(null);
  const titles = useMemo(() => Object.fromEntries(INSTRUCTIONS.map((i) => [i.id, i.title])), []);
  const findings = useMemo(() => buildFindings(m.items, { t, house, routes: m.routes, tasks: h.tasks, instructionTitle: (id) => titles[id] }), [m.items, t, house, m.routes, h.tasks, titles]);
  const numbers = useMemo(() => { const n: Record<string, number> = {}; let k = 0; for (const f of findings) if (f.at) n[f.item.id] = ++k; return n; }, [findings]);
  const by = (g: FindingGroup) => findings.filter((f) => f.group === g);
  const pick = (id: string) => {
    setSel((c) => (c === id ? null : id));
    document.getElementById(`fd-${id}`)?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const list = (g: FindingGroup, empty: string) => {
    const fs = by(g);
    return fs.length ? fs.map((f: FindingView) => <FindingSummary key={f.item.id} f={f} n={numbers[f.item.id] ?? null} selected={sel === f.item.id} onSelect={() => pick(f.item.id)} m={m} />) : <p className="muted rv-empty">{empty}</p>;
  };
  const noRoutes = m.routesPending && !by('home').length;

  return (
    <div className="wrap rv">
      <header className="noprint rv-head">
        <h1 className="h1" style={{ fontSize: 'clamp(2.2rem,3vw+1rem,3.4rem)' }}>{t('review.title')}</h1>
        <div className="row">
          <button className="btn" disabled={!can(role, 'flag-item')} onClick={() => { st.markShared(); st.say('Shared with the care team (a local simulation). They can see this list in their workspace.'); }} data-testid="share">{h.sharedAt ? t('review.shareAgain') : t('review.share')}</button>
          {h.sharedAt && <span className="small muted">{t('v4.hm.rv.sharedShort', { when: when(h.sharedAt) })}</span>}
        </div>
        {!can(role, 'flag-item') && <p className="small muted">{whyNot(role, 'flag-item')}</p>}
      </header>

      <div className="rv-cols">
        <div className="rv-list noprint">
          <section aria-labelledby="rv-home" className="rv-group">
            <h2 id="rv-home" className="h2">{t('v4.hm.rv.group.home')}</h2>
            <p className="small muted">{t('v4.hm.rv.model')}</p>
            {noRoutes ? <p className="muted rv-empty">{t('v4.hm.rv.calc')}</p> : list('home', t('v4.hm.rv.empty'))}
          </section>

          <section aria-labelledby="rv-day" className="rv-group">
            <h2 id="rv-day" className="h2">{t('v4.hm.rv.group.day')}</h2>
            {list('day', t('v4.hm.rv.empty'))}
            <CareLog />
          </section>

          <section aria-labelledby="rv-team" className="rv-group">
            <h2 id="rv-team" className="h2">{t('v4.hm.rv.group.team')}</h2>
            {list('team', '')}
            {h.clarifications.length > 0 && (
              <div><h3 className="h3">{t('v4.hm.rv.team')}</h3>
                <ul className="list">{h.clarifications.map((c) => <li key={c.id}><b>{c.by}</b> <span className="faint small">{when(c.at)}</span><br />{c.text}</li>)}</ul></div>
            )}
            <ConcernList where="family" />
            <div>
              <h3 className="h3">{t('v4.hm.rv.questions')}</h3>
              <ul className="list" data-testid="family-questions">{h.questions.map((x) => <li key={x.id}>{x.text}<span className="small faint"> · {x.by}, {when(x.at)}</span></li>)}{!h.questions.length && <li className="muted small">{t('v4.hm.rv.noQuestions')}</li>}</ul>
              <form className="row rv-ask" onSubmit={(e) => { e.preventDefault(); st.addQuestion(q); setQ(''); }}>
                <label className="sr" htmlFor="newq">{t('v4.hm.rv.ask')}</label>
                <input id="newq" type="text" placeholder={t('v4.hm.rv.askPh')} value={q} onChange={(e) => setQ(e.target.value)} disabled={!can(role, 'ask-question')} />
                <button className="btn quiet" type="submit" disabled={!q.trim() || !can(role, 'ask-question')}>{t('common.add')}</button>
              </form>
            </div>
            <details className="rv-more">
              <summary>{t('v4.hm.rv.other')}</summary>
              <p className="small muted">{t('v4.hm.rv.otherNote')}</p>
              <AlalayPanel context="review" />
            </details>
          </section>
        </div>

        <aside className="rv-side noprint"><ReviewPlan findings={findings} numbers={numbers} layout={m.viewLayout} active={sel} onPick={pick} /></aside>
      </div>

      <PrintSummary label={t('v4.hm.rv.print')} />
      <Disclaimer />
    </div>
  );
}

/** The printable summary, folded away on screen and forced open while printing. */
function PrintSummary({ label }: { label: string }) {
  const t = useT();
  useEffect(() => {
    const d = () => document.querySelector<HTMLDetailsElement>('.rv-print');
    let was = false;
    const before = () => { const e = d(); if (e) { was = e.open; e.open = true; } };
    const after = () => { const e = d(); if (e) e.open = was; };
    window.addEventListener('beforeprint', before); window.addEventListener('afterprint', after);
    return () => { window.removeEventListener('beforeprint', before); window.removeEventListener('afterprint', after); };
  }, []);
  return (
    <details className="rv-print">
      <summary className="noprint">{label}</summary>
      <p className="print-brand"><Mark size={22} /> Habi<i>Tara</i></p>
      <HomegoingReview />
      <p className="small">{t('v5.rv.printIncludes')}</p>
      <CareLog print />
    </details>
  );
}

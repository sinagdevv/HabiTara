'use client';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { basisOf, useApp, useHousehold } from '@/store/app';
import { useHouse } from '@/store/useHouse';
import { newId } from '@/store/model';
import { useUi } from '@/store/ui';
import { equipmentState } from '@/domain/equipment';
import { checkPlacement } from '@/domain/obstacles';
import { scenarioOf } from '@/domain/scenario';
import type { Comparison, SearchInput, SearchResult } from '@/domain/proposals';
import type { Layout, Placement } from '@/domain/types';
import { runCompare, runSearch, SEARCH_BUDGET, type Job } from '@/store/search';
import { Summary, focusRoute, type Draft } from './Compare';
import { HouseCompare, type Mode } from './HouseCompare';
import { AlalayPanel } from '../Alalay';
import { useT } from '@/i18n';

type Found = SearchResult & { usedWorker: boolean; basis: string };

/** The Ayos workspace: the household on the left (original, or original against a previewed arrangement), the decisions on the right. */
export function Explore({ top }: { top?: ReactNode }) {
  const t = useT(), h = useHousehold((x) => x), house = useHouse(), st = useApp.getState();
  const eq = equipmentState(h.profile.equipment, h.assumptions);
  const [busy, setBusy] = useState(false), [progress, setProgress] = useState(0);
  const [found, setFound] = useState<Found | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [cmp, setCmp] = useState<Comparison | null>(null);
  const [problem, setProblem] = useState(''), [mode, setMode] = useState<Mode>('compare');
  const [item, setItem] = useState('');
  const searchJob = useRef<Job<unknown> | null>(null);
  const basis = basisOf(h), stale = !!found && found.basis !== basis;

  const input: SearchInput | null = useMemo(
    () => (eq.kind === 'ok' ? { house, layout: h.layout, structural: h.structural, assumptions: h.assumptions, chair: eq.chair } : null),
    [eq.kind === 'ok' ? eq.chair.width : 0, eq.kind === 'ok' ? eq.chair.length : 0, house, h.layout, h.structural, h.assumptions], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const movable = house.furniture.filter((f) => f.movable && f.collide);

  // immediate recalculation: every change to the draft re-runs the real planner (in a worker) against the original layout
  useEffect(() => {
    setCmp(null);
    if (!draft || !input) return;
    let live = true, job: Job<Comparison> | null = null;
    const tm = setTimeout(() => { job = runCompare(input, { ...h.layout, ...draft.layout }); job.promise.then((r) => { if (live && r) setCmp(r); }); }, 350);
    return () => { live = false; clearTimeout(tm); job?.cancel(); };
  }, [draft, input]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => searchJob.current?.cancel(), []);

  const explore = () => {
    if (!input) return;
    setBusy(true); setProgress(0); setFound(null); setDraft(null);
    const job = runSearch(input, setProgress); searchJob.current = job as Job<unknown>;
    job.promise.then((r) => { setBusy(false); if (r) setFound({ ...r, basis }); });
  };
  const cancel = () => { searchJob.current?.cancel(); setBusy(false); };

  const setMove = (id: string, p: Placement) => {
    if (!input) return;
    const full: Layout = { ...h.layout, ...(draft?.layout ?? {}) };
    const c = checkPlacement(id, p, full, scenarioOf(h), house);
    if (!c.ok) { setProblem(c.reason); return; }
    setProblem('');
    setDraft((d) => ({ id: d?.source === 'manual' ? d.id : newId('m'), source: 'manual', title: t('ayos.manual.title'), layout: { ...(d?.source === 'manual' ? d.layout : {}), [id]: p } }));
  };
  const cur = item ? (draft?.layout[item] ?? h.layout[item]) : null;
  const vis = useRef<HTMLDivElement>(null);
  // on a phone the household is above the list: bring it back into view when a preview is chosen
  const preview = (d: Draft) => { setDraft(d); setMode('compare'); if (matchMedia('(max-width: 900px)').matches) vis.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };

  const save = (d: Draft) => {
    const id = d.source === 'manual' ? newId('p') : d.id;
    st.addProposal({ id, title: d.title, createdAt: Date.now(), layout: d.layout, moved: Object.keys(d.layout), source: d.source, basis, note: '' });
    return id;
  };
  const apply = (d: Draft) => useUi.getState().ask({
    title: t('ayos.apply.title'), body: `<p>${t('ayos.apply.body')}</p>`, action: t('ayos.apply.action'),
    run: () => { const id = save(d); st.applyProposal(id); setDraft(null); st.say(t('ayos.apply.done')); },
  });

  const fid = focusRoute(cmp, house);

  if (eq.kind !== 'ok') {
    return (
      <div className="ay-grid">
        <div className="ay-visual"><HouseCompare h={h} house={house} proposed={null} mode={mode} setMode={setMode} chair={{ width: 0, length: 0, margin: 0 } as never} /></div>
        <div className="ay-side">
          {top}
          <section className="ay-block" aria-labelledby="ay-explore">
            <h2 className="h3" id="ay-explore">{t('v4.ay.explore')}</h2>
            <p className="callout warn"><strong>{eq.kind === 'missing' ? t('common.needMeasurement') : t('ayos.explore.unsupported')}</strong></p>
            <div className="row"><Link className="btn" href="/profile">{t('ayos.explore.addEquipment')}</Link><button className="btn quiet" onClick={() => st.addTeamQuestion(t('ayos.explore.question'))}>{t('common.askTeam')}</button></div>
          </section>
        </div>
      </div>
    );
  }

  const noCandidates = found && found.candidates.length === 0;
  return (
    <div className="ay-grid">
      <div className="ay-visual" ref={vis}>
        <HouseCompare h={h} house={house} proposed={draft?.layout ?? null} mode={mode} setMode={setMode} before={fid && cmp ? cmp.before[fid] : undefined} after={fid && cmp ? cmp.after[fid] : undefined} chair={eq.chair} />
        {draft && input && (
          <>
            <Summary h={h} house={house} draft={draft} cmp={cmp} chair={input.chair} />
            <div className="row noprint ay-actions">
              <button className="btn" onClick={() => apply(draft)} data-testid="apply-proposal">{t('ayos.cmp.apply')}</button>
              <button className="btn quiet" onClick={() => save(draft)}>{t('ayos.cmp.save')}</button>
              <button className="btn link" onClick={() => setDraft(null)}>{t('ayos.cmp.discard')}</button>
            </div>
            <p className="small muted">{t('v4.ay.applyNote')}</p>
          </>
        )}
      </div>

      <div className="ay-side">
        {top}
        <section className="ay-block" aria-labelledby="ay-explore">
          <h2 className="h3" id="ay-explore">{t('v4.ay.explore')}</h2>
          <div className="row">
            <button className="btn euc" onClick={explore} disabled={busy} data-testid="explore">{t('v4.ay.exploreAction')}</button>
            {busy && <button className="btn quiet" onClick={cancel}>{t('common.cancel')}</button>}
          </div>
          {!found && !busy && <p className="small muted">{t('v4.ay.exploreHint')}</p>}
          {busy && (
            <div role="status" aria-live="polite" className="ay-progress">
              <progress max={SEARCH_BUDGET} value={Math.min(progress, SEARCH_BUDGET)} aria-label={t('ayos.explore.progress', { n: progress })} />
              <span className="small muted">{t('ayos.explore.progress', { n: progress })}</span>
            </div>
          )}
          {stale && <p className="callout warn small" role="status"><strong>{t('ayos.explore.stale')}</strong></p>}

          {found && found.candidates.length > 0 && (
            <ol className="list ay-cands" data-testid="candidates">
              {found.candidates.map((c, i) => (
                <li key={c.id}>
                  <div className="row sp">
                    <div><strong>{t('ayos.cand.title', { n: i + 1 })}</strong>
                      <div className="small muted">{c.moves.map((m) => t('ayos.cand.move', { item: m.label, d: c.displacement })).join(' · ')}</div></div>
                    <button className="btn quiet sm" aria-pressed={draft?.id === c.id} onClick={() => preview({ id: c.id, source: 'search', title: c.moves.map((m) => m.label).join(', '), layout: Object.fromEntries(c.moves.map((m) => [m.id, m.to])) })}>{t('ayos.cand.preview')}</button>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {found && <p className="small faint" data-testid="search-note">{found.note}{!found.usedWorker && ` ${t('ayos.explore.fallback')}`}</p>}

          {noCandidates && found.limit !== 'nothing-to-fix' && (
            <div className="callout" data-testid="no-arrangement">
              <strong>{t('ayos.none.title')}</strong>
              <div className="row">
                <Link className="btn quiet sm" href="/home">{t('ayos.none.measure')}</Link>
                <a className="btn quiet sm" href="#ay-manual">{t('ayos.none.layout')}</a>
                <button className="btn quiet sm" onClick={() => { st.addConcern({ title: t('ayos.none.concernTitle'), detail: found.note }); st.say(t('ayos.none.concernAdded')); }}>{t('ayos.none.concern')}</button>
                <a className="btn quiet sm" href="#ay-alalay">{t('ayos.explore.assistance')}</a>
              </div>
            </div>
          )}
          {noCandidates && found.limit === 'nothing-to-fix' && <p className="callout ok small"><strong>{t('ayos.none.nothing')}</strong></p>}
        </section>

        <details className="ay-more" id="ay-manual" open={draft?.source === 'manual' || undefined}>
          <summary>{t('v4.ay.manual')}</summary>
          <label className="field ay-narrow">{t('ayos.manual.item')}
            <select value={item} onChange={(e) => { setItem(e.target.value); setProblem(''); }}>
              <option value="">{t('ayos.manual.choose')}</option>{movable.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
          </label>
          {item && cur && (
            <div className="ay-move">
              <label className="field">X (cm)<input type="number" step={1} value={cur.x} onChange={(e) => Number.isFinite(+e.target.value) && setMove(item, { ...cur, x: +e.target.value })} /></label>
              <label className="field">Y (cm)<input type="number" step={1} value={cur.y} onChange={(e) => Number.isFinite(+e.target.value) && setMove(item, { ...cur, y: +e.target.value })} /></label>
              <label className="field">{t('ayos.manual.rot')}
                <select value={cur.rot} onChange={(e) => setMove(item, { ...cur, rot: +e.target.value })}>{[0, 90, 180, 270].map((r) => <option key={r} value={r}>{r}°</option>)}</select></label>
              <div className="ay-nudge" role="group" aria-label={t('ayos.manual.nudge')}>
                <button className="btn quiet sm" onClick={() => setMove(item, { ...cur, y: cur.y - 10 })} aria-label={t('ayos.manual.up')}>↑</button>
                <button className="btn quiet sm" onClick={() => setMove(item, { ...cur, x: cur.x - 10 })} aria-label={t('ayos.manual.left')}>←</button>
                <button className="btn quiet sm" onClick={() => setMove(item, { ...cur, x: cur.x + 10 })} aria-label={t('ayos.manual.right')}>→</button>
                <button className="btn quiet sm" onClick={() => setMove(item, { ...cur, y: cur.y + 10 })} aria-label={t('ayos.manual.down')}>↓</button>
              </div>
            </div>
          )}
          {problem && <p className="small" role="alert" style={{ color: 'var(--terra-ink)' }}>{problem}</p>}
          {draft?.source === 'manual' && <button className="btn link sm" onClick={() => { setDraft(null); setProblem(''); }}>{t('ayos.manual.discard')}</button>}
        </details>

        {h.proposals.length > 0 && (
          <details className="ay-more">
            <summary>{t('ayos.saved.title')} ({h.proposals.length})</summary>
            <ul className="list tight">
              {h.proposals.map((p) => (
                <li key={p.id} className="row sp">
                  <span>{p.title}{p.basis !== basis && <span className="tag warn" style={{ marginLeft: '.5rem' }}>{t('ayos.saved.stale')}</span>}</span>
                  <span className="row">
                    <button className="btn quiet sm" onClick={() => { st.previewProposal(p.id); preview({ id: p.id, source: 'search', title: p.title, layout: p.layout }); }}>{t('ayos.cand.preview')}</button>
                    <button className="btn link sm" onClick={() => st.removeProposal(p.id)}>{t('common.remove')}</button>
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}

        <details id="ay-alalay" className="ay-more" open={!!noCandidates || (cmp?.remaining.length ?? 0) > 0}>
          <summary>{t('v4.ay.help')}</summary>
          <AlalayPanel context="ayos" />
        </details>
      </div>
    </div>
  );
}

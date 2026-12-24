'use client';
import { useState } from 'react';
import { basisOf, useApp, useHousehold } from '@/store/app';
import { useT } from '@/i18n';
import { STATE_ORDER, canAnnotate, isStale, nextStates, visibleTo } from '@/domain/concerns';
import type { Concern } from '@/store/model';
import { when } from '../ItemCard';
import '../review.css';

/** Concerns with their full history. The family drafts, shares, acknowledges and closes; the care team reviews, asks and responds. */
export function ConcernList({ where }: { where: 'family' | 'clinical' }) {
  const t = useT(), role = useApp((s) => s.role), h = useHousehold((x) => x), basis = basisOf(h);
  const list = h.concerns.filter((c) => visibleTo(role, c));
  return (
    <section className="concerns" aria-labelledby="concerns-h" data-testid="concerns">
      {where === 'family' ? <h3 id="concerns-h" className="h3">{t('team.concerns')}</h3> : <h2 id="concerns-h" className="h2">{t('team.concerns')}</h2>}
      {where === 'clinical' && <p className="small muted">{t('team.simulated')} {t('team.notApproval')}</p>}
      {where === 'family' && <NewConcern />}
      <ul className="list">
        {list.map((c) => <ConcernItem key={c.id} c={c} stale={isStale(c, basis)} />)}
        {!list.length && <li className="muted small">{t('team.concerns.empty')}</li>}
      </ul>
    </section>
  );
}

function NewConcern() {
  const t = useT(), add = useApp.getState().addConcern;
  const [title, setTitle] = useState(''), [detail, setDetail] = useState('');
  return (
    <form className="stack noprint" onSubmit={(e) => { e.preventDefault(); if (title.trim()) { add({ title, detail }); setTitle(''); setDetail(''); } }}>
      <label htmlFor="cn-t" className="small"><b>{t('team.concerns.add')}</b></label>
      <input id="cn-t" type="text" placeholder={t('team.concerns.title')} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
      <label htmlFor="cn-d" className="sr">{t('team.concerns.detail')}</label>
      <textarea id="cn-d" rows={2} placeholder={t('team.concerns.detail')} value={detail} onChange={(e) => setDetail(e.target.value)} />
      <div className="row"><button className="btn quiet sm" type="submit" disabled={!title.trim()}>{t('common.add')}</button></div>
    </form>
  );
}

function ConcernItem({ c, stale }: { c: Concern; stale: boolean }) {
  const t = useT(), st = useApp.getState(), role = useApp((s) => s.role);
  const [text, setText] = useState('');
  const moves = nextStates(role, c.state);
  const idx = STATE_ORDER.indexOf(c.state);
  const cls = c.state === 'closed' ? '' : c.state === 'response' || c.state === 'acknowledged' ? 'ok' : c.state === 'draft' ? '' : 'warn';
  return (
    <li className={`concern${stale ? ' stale' : ''}`} data-testid={`concern-${c.id}`}>
      <div className="row sp" style={{ alignItems: 'flex-start' }}>
        <h3 className="h3" style={{ flex: 1, minWidth: '12rem' }}>{c.title}</h3>
        <div className="row" style={{ gap: '.3rem' }}>
          <span className={`tag ${cls}`}>{t(`concern.${c.state}`)}</span>
          <span className="tag" aria-label={`${idx + 1} / ${STATE_ORDER.length}`}>{idx + 1}/{STATE_ORDER.length}</span>
        </div>
      </div>
      {c.detail && <p className="small">{c.detail}</p>}
      <p className={`small ${stale ? 'stale-note' : 'faint'}`}>{stale ? <><b>{t('team.concerns.stale')}.</b> {t('team.concerns.staleHelp')}</> : t('team.concerns.current')}</p>
      <details className="history" open={c.events.length <= 4}>
        <summary className="small">{t('team.history')} ({c.events.length})</summary>
        <ol className="small">
          {c.events.map((e) => <li key={e.id}><b>{e.by}</b> <span className="faint">{when(e.at)} · {e.kind === 'state' && e.state ? t(`concern.${e.state}`) : t(`team.kind.${e.kind}`)}</span>{e.text && <div>{e.text}</div>}</li>)}
        </ol>
      </details>
      <div className="stack noprint">
        {canAnnotate(role, c.state) && (
          <form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); if (text.trim()) { st.addConcernEvent(c.id, 'note', text); setText(''); } }}>
            <label className="sr" htmlFor={`ce-${c.id}`}>{t('team.note')}</label>
            <input id={`ce-${c.id}`} type="text" placeholder={t('team.note')} value={text} onChange={(e) => setText(e.target.value)} />
            <button className="btn quiet sm" type="submit" disabled={!text.trim()}>{t('team.send')}</button>
            {role === 'clinician' && <button className="btn quiet sm" type="button" disabled={!text.trim()} onClick={() => { st.addConcernEvent(c.id, 'question', text); setText(''); }}>{t('team.question')}</button>}
          </form>
        )}
        <div className="row">
          {moves.map((to) => (
            <button key={to} className="btn sm" onClick={() => {
              st.setConcernState(c.id, to, to === 'response' ? text.trim() : undefined); if (to === 'response') setText('');
            }}>{t(`concern.to.${to}`)}</button>
          ))}
        </div>
      </div>
    </li>
  );
}

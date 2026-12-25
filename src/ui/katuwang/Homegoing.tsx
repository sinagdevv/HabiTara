'use client';
import { useMemo } from 'react';
import { useApp } from '@/store/app';
import { useT, useLang } from '@/i18n';
import { useName } from '@/i18n/useName';
import { trMsg } from '@/i18n/names';
import { useHouse } from '@/store/useHouse';
import { assembleHomegoing, type Homegoing } from '@/domain/homegoing';
import { footprint, corners } from '@/domain/geometry';
import type { House, Layout, RouteResult } from '@/domain/types';
import { useModel } from '../useModel';
import { Icon } from '../Icon';
import { emit } from '@/store/events';
import '../review.css';

/** Plan diagram from the compiled house. Drawn with strokes and patterns only, so it reads in grayscale. */
export function PlanDiagram({ house, layout, route }: { house: House; layout: Layout; route?: RouteResult }) {
  const b = house.bounds, pad = 20, W = b.x1 - b.x0 + pad * 2, H = b.y1 - b.y0 + pad * 2;
  const wall = (id: string) => house.walls.find((w) => w.id === id);
  return (
    <svg className="hg-plan" viewBox={`${b.x0 - pad} ${b.y0 - pad} ${W} ${H}`} role="img" aria-label="Plan of the home with furniture and the modeled journey">
      {house.rooms.map((r) => <rect key={r.id} x={r.x} y={r.y} width={r.w} height={r.h} fill="none" stroke="#999" strokeWidth={0.6} strokeDasharray={r.illustrative ? '6 4' : undefined} />)}
      {house.walls.map((w) => <line key={w.id} x1={w.a.x} y1={w.a.y} x2={w.b.x} y2={w.b.y} stroke="#111" strokeWidth={w.t} strokeLinecap="square" />)}
      {house.openings.filter((o) => o.kind !== 'window').map((o) => {
        const w = wall(o.wallId); if (!w) return null;
        const vert = w.a.x === w.b.x, x = vert ? w.a.x : w.a.x + o.at, y = vert ? w.a.y + o.at : w.a.y;
        return <line key={o.id} x1={vert ? x : x - o.width / 2} x2={vert ? x : x + o.width / 2} y1={vert ? y - o.width / 2 : y} y2={vert ? y + o.width / 2 : y} stroke="#fff" strokeWidth={w.t + 2} />;
      })}
      {house.furniture.filter((f) => f.collide).map((f) => {
        const r = footprint(f.w, f.d, layout[f.id] ?? f.home);
        return <polygon key={f.id} points={corners(r).map((p) => `${p.x},${p.y}`).join(' ')} fill="#ddd" stroke="#444" strokeWidth={0.8} />;
      })}
      {route && route.path.length > 1 && <polyline points={route.path.slice(0, route.stopIndex + 1).map((k) => `${k.x},${k.y}`).join(' ')} fill="none" stroke="#000" strokeWidth={3} strokeDasharray="8 5" />}
      {route && <circle cx={route.from.x} cy={route.from.y} r={9} fill="#000" />}
      {route && <circle cx={route.to.x} cy={route.to.y} r={9} fill="#fff" stroke="#000" strokeWidth={2.5} />}
    </svg>
  );
}

const money = (n: number) => `₱${n.toLocaleString('en')}`;

export function HomegoingReview() {
  const t = useT(), m = useModel(), { h } = m, house = useHouse(); const lang = useLang(), N = useName(), M = (s: string) => trMsg(N(s), lang);
  const g: Homegoing = useMemo(() => assembleHomegoing({ h, house, routes: m.routes, baseline: m.baseline }), [h, house, m.routes, m.baseline]);
  const route = m.route;
  const hydrated = useApp((x) => x.hydrated);   // the summary is dated "generated today": never prerender it (a build from yesterday would disagree)
  if (!hydrated) return null;
  return (
    <article className="hg printable" data-testid="summary" aria-labelledby="hg-title">
      <header className="hg-head">
        <p className="hg-kicker">{t('review.hg.sub')} · {t('review.hg.generated', { date: g.generated })}</p>
        <h2 id="hg-title" className="hg-title">{t('review.hg.title')}</h2>
        <dl className="hg-kv">
          <dt>{t('review.hg.patient')}</dt><dd>{g.patient}</dd><dt>{t('review.hg.household')}</dt><dd>{g.household}</dd>
        </dl>
        <p className="callout info"><strong>{t('team.notApproval')}</strong></p>
        <div className="row noprint"><button className="btn" onClick={() => { window.print(); emit('summary-opened'); }}><Icon name="print" size={18} />{t('review.hg.print')}</button></div>
      </header>

      <section><h3>{t('review.hg.equipment')}</h3>
        <dl className="hg-kv"><dt>{g.equipment.type}</dt><dd>{g.equipment.dims}</dd><dt>{t('v4.hg.status')}</dt><dd>{g.equipment.status}{g.equipment.source && ` · ${g.equipment.source}`}</dd>{g.equipment.notes && <><dt>{t('v4.hg.notes')}</dt><dd>{g.equipment.notes}</dd></>}</dl></section>

      <section><h3>{t('review.hg.measurements')}</h3>
        <dl className="hg-kv">{g.measurements.map((x) => <div key={x.label} className="hg-row"><dt>{M(x.label)}</dt><dd>{x.value}{x.hypothetical && ` (${t('v4.hg.whatIf')})`}</dd></div>)}</dl></section>

      <section className="hg-keep"><h3>{t('review.hg.diagram')}</h3><PlanDiagram house={house} layout={h.layout} route={route} />
        {route && <p className="small faint">{M(house.routes.find((r) => r.id === route.routeId)?.label ?? '')}: {M(route.label)}.</p>}</section>

      <section><h3>{t('review.hg.routes')}</h3>
        <table className="table"><thead><tr><th>{t('v4.hg.journey')}</th><th>{t('v4.hg.now')}</th><th>{t('v4.hg.original')}</th></tr></thead><tbody>
          {g.routes.map((r) => <tr key={r.id}><td>{M(r.label)}{r.details.slice(0, 2).map((d, i) => <div key={i} className="small faint">{M(d)}</div>)}</td><td><b>{M(r.result)}</b></td><td>{M(r.original)}</td></tr>)}</tbody></table></section>

      <section><h3>{t('review.hg.moved')}</h3>
        {g.moved.length ? <ul className="list tight">{g.moved.map((f) => <li key={f.label}><b>{N(f.label)}</b> <span className="small">{f.from} → {f.to}</span></li>)}</ul> : <p className="small muted">{t('review.hg.noMoves')}</p>}
        {g.proposals.map((p) => <p key={p.title} className="small"><b>{p.title}</b>: {p.moved.join(', ')}{p.note && ` · ${p.note}`}</p>)}</section>

      <section><h3>{t('review.hg.costs')}</h3>
        <dl className="hg-kv">
          <dt>{t('review.hg.budget')}</dt><dd>{g.costs.budget == null ? t('review.hg.notSpecified') : money(g.costs.budget)}</dd>
          <dt>{t('review.hg.known')}</dt><dd>{money(g.costs.known)}</dd>
          <dt>{t('review.hg.remaining')}</dt><dd>{g.costs.remaining == null ? '—' : money(g.costs.remaining)}{g.costs.over && ` · ${t('review.hg.over')}`}</dd>
        </dl>
        {g.costs.purchaseNote && <p className="small">{M(g.costs.purchaseNote)}</p>}
        <ul className="list tight">{g.costs.items.map((c, i) => <li key={i} className="small">{c.label} · {c.kind} · {c.amount == null ? t('review.hg.unknownCosts') : money(c.amount)}</li>)}</ul>
        <p className="small muted">{M('Labor, transport and other costs are shown separately from purchases and may be unknown.')}</p></section>

      <section><h3>{t('review.hg.unconfirmed')}</h3>
        {g.unconfirmed.length ? <ul className="list tight">{g.unconfirmed.map((u, i) => <li key={i} className="small">{M(u)}</li>)}</ul> : <p className="small muted">{t('review.hg.none')}</p>}</section>

      <section><h3>{t('review.hg.assignments')}</h3>
        <table className="table"><tbody>{g.assignments.map((a, i) => <tr key={i}><td className="num">{a.time}</td><td>{N(a.title)}</td>
          <td>{a.status === 'confirmed' ? `${t('review.hg.confirmed')}: ${a.who}` : a.status === 'unassigned' ? t('review.hg.unassigned') : t('review.hg.noneNeeded')}</td></tr>)}</tbody></table></section>

      <section><h3>{t('review.hg.pending')}</h3>
        {g.pending.length ? <ul className="list tight">{g.pending.map((p, i) => <li key={i} className="small"><b>{N(p.title)}</b> · {p.who} · {p.status}</li>)}</ul> : <p className="small muted">{t('review.hg.none')}</p>}</section>

      <section><h3>{t('review.hg.questions')}</h3>
        {g.questions.length ? <ul className="list tight">{g.questions.map((q, i) => <li key={i} className="small">{q}</li>)}</ul> : <p className="small muted">{t('review.hg.none')}</p>}</section>

      <section><h3>{t('review.hg.notes')}</h3>
        {g.notes.length ? <ul className="list tight">{g.notes.map((n, i) => <li key={i} className="small"><b>{n.by}</b> {new Date(n.at).toLocaleDateString('en', { day: 'numeric', month: 'short' })}: {n.text}</li>)}</ul> : <p className="small muted">{t('review.hg.none')}</p>}
        {h.concerns.filter((c) => c.state !== 'draft').map((c) => <p key={c.id} className="small"><b>{c.title}</b> · {t(`concern.${c.state}`)}{c.events.filter((e) => e.role === 'clinician' && e.text).map((e) => ` · ${e.by}: ${e.text}`)}</p>)}</section>

      <section className="hg-keep"><h3>{t('review.hg.limits')}</h3><ul className="list tight">{g.limitations.map((l, i) => <li key={i} className="small">{M(l)}</li>)}</ul>
        <p className="disclaimer">{t('review.hg.disclaimer')}</p></section>
    </article>
  );
}

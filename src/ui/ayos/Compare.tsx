'use client';
import Link from 'next/link';
import type { Comparison } from '@/domain/proposals';
import type { House, Layout, Obstruction, RouteResult, Wheelchair } from '@/domain/types';
import type { Household } from '@/store/model';
import { structuralNote, purchaseStatement, budgetSummary, peso } from '@/domain/budget';
import { useT, type T } from '@/i18n';
import { useName } from '@/i18n/useName';
import { PassageComparison } from './PassageComparison';

export interface Draft { id: string; source: 'search' | 'manual'; layout: Layout; title: string }

const LABEL_KEY: Record<string, string> = {
  'No obstruction found in this model': 'state.ok', 'Modeled obstruction': 'state.obstruction', 'Missing measurements': 'state.missing',
  'Unsupported movement': 'state.unsupported', 'No modeled route found': 'state.noroute', 'Calculation requires review': 'state.review',
};
export function RouteTag({ r }: { r: RouteResult }) {
  const t = useT();
  const cls = r.status === 'available' ? 'ok' : r.status === 'obstructed' || r.status === 'noroute' ? 'bad' : 'warn';
  return <span className={`tag ${cls}`}>{labelOf(t, r)}</span>;
}
export const labelOf = (t: T, r: RouteResult) => t(LABEL_KEY[r.label] ?? r.label);
const gapOf = (r?: RouteResult) => r?.obstructions.find((o) => o.clearCm > 0);
const gapText = (t: T, r: RouteResult | undefined) => { const o = gapOf(r); return o ? t('ayos.cmp.gap', { clear: o.clearCm, need: o.requiredCm }) : ''; };
const pos = (p: { x: number; y: number; rot: number }) => `${Math.round(p.x * 10) / 10}, ${Math.round(p.y * 10) / 10} cm · ${p.rot}°`;
const num = (n: number) => Math.round(n * 10) / 10;

/** The route the comparison is about: one that changed, else one still blocked, else the first that was blocked before. */
export function focusRoute(cmp: Comparison | null, house: House): string | null {
  if (!cmp) return null;
  const blocked = (r?: RouteResult) => !!gapOf(r);
  return cmp.changed.find((id) => blocked(cmp.before[id]) || blocked(cmp.after[id])) ?? cmp.remaining[0] ?? house.routes.map((r) => r.id).find((id) => blocked(cmp.before[id])) ?? null;
}

/** Compact result of a preview: passages, purchases, remaining concerns. Tables sit behind "Details". */
export function Summary({ h, house, draft, cmp, chair }: { h: Household; house: House; draft: Draft; cmp: Comparison | null; chair: Wheelchair }) {
  const t = useT(); const N = useName();
  const moved = Object.keys(draft.layout).filter((id) => { const a = h.layout[id], b = draft.layout[id]; return !a || a.x !== b.x || a.y !== b.y || a.rot !== b.rot; });
  const name = (id: string) => N(house.furniture.find((f) => f.id === id)?.label ?? id);
  const route = (id: string) => house.routes.find((r) => r.id === id)?.label ?? id;
  const permanent = cmp?.remaining.some((id) => cmp.after[id].obstructions.some((o) => o.permanent)) ?? false;
  const sn = structuralNote(h.planning.structural), bs = budgetSummary(h.planning);
  const fid = focusRoute(cmp, house);
  const o0 = fid ? gapOf(cmp!.before[fid]) : undefined, o1 = fid ? gapOf(cmp!.after[fid]) : undefined;
  const need = num(o0?.requiredCm ?? o1?.requiredCm ?? chair.width + 2 * chair.margin);
  const passage = (o?: Obstruction) => (o ? t('v4.ay.tight', { c: num(o.clearCm), d: num(o.requiredCm - o.clearCm) }) : t('v4.ay.wide'));
  return (
    <section aria-labelledby="ay-cmp" className="ay-sumbox" data-testid="ayos-compare">
      <h2 className="h3" id="ay-cmp">{t('v4.ay.summary')}</h2>
      {!cmp ? <p className="small muted" role="status">{t('ayos.cmp.calculating')}</p> : (
        <>
          {fid && o0 && (
            <>
              <p className="small muted ay-rt">{route(fid)}</p>
              <PassageComparison originalCm={num(o0.clearCm)} proposedCm={o1 ? num(o1.clearCm) : null} needCm={need}
                labels={{ title: t('v4.ay.pw.title'), original: t('v4.ay.original'), proposed: t('v4.ay.proposed'), chair: t('v4.ay.pw.chair', { w: need }), short: t('v4.ay.pw.short', { d: num(need - o0.clearCm) }), fits: t('v4.ay.wideShort'),
                  desc: t('v4.ay.pw.desc', { a: num(o0.clearCm), b: o1 ? t('v4.ay.pw.cm', { n: num(o1.clearCm) }) : t('v4.ay.wide'), w: need }) }} />
            </>
          )}
          <dl className="ay-sum">
            <dt>{t('v4.ay.s.original')}</dt><dd>{o0 ? passage(o0) : t('v4.ay.none')}</dd>
            <dt>{t('v4.ay.s.proposed')}</dt><dd>{o0 || o1 ? passage(o1) : t('v4.ay.none')}</dd>
            <dt>{t('v4.ay.s.purchases')}</dt><dd>{purchaseStatement(h.planning) === 'none-recorded' ? t('ayos.cmp.noPurchases') : peso(bs.purchaseKnown) + (bs.unknownByKind.purchase ? ` + ${t('ayos.cmp.unknownLines', { n: bs.unknownByKind.purchase })}` : '')}</dd>
            <dt>{t('v4.ay.s.remaining')}</dt>
            <dd>{cmp.remaining.length ? <ul>{cmp.remaining.map((id) => <li key={id}>{route(id)}: {cmp.after[id].obstructions[0]?.message ?? labelOf(t, cmp.after[id])}</li>)}</ul> : t('v4.ay.noneLeft')}</dd>
          </dl>
          {cmp.introduced.length > 0 && <p className="callout warn small"><strong>{t('v4.ay.introduced')}</strong>{cmp.introduced.map((id) => `${route(id)}: ${labelOf(t, cmp.after[id])}`).join(' · ')}</p>}
          <p className="small muted">{t('v4.ay.model')} {t('v4.ay.otherCosts')}</p>
          {permanent && <p className="small"><strong>{sn.allowed === false ? t('v4.ay.structNot') : t('v4.ay.structAsk')}</strong> <Link href="/plan/assistance" className="btn link sm">{t('ayos.explore.assistance')}</Link></p>}
        </>
      )}
      <details className="ay-more">
        <summary>{t('v4.ay.details')}</summary>
        <h3 className="h3">{t('ayos.cmp.moved')}</h3>
        {moved.length === 0 ? <p className="small muted">{t('ayos.cmp.noMoves')}</p> : (
          <table className="table ay-table"><thead><tr><th>{t('ayos.cmp.item')}</th><th>{t('ayos.cmp.prev')}</th><th>{t('ayos.cmp.next')}</th></tr></thead>
            <tbody>{moved.map((id) => <tr key={id}><td>{name(id)}</td><td>{h.layout[id] ? pos(h.layout[id]) : '—'}</td><td>{pos(draft.layout[id])}</td></tr>)}</tbody></table>
        )}
        {cmp && (
          <>
            <h3 className="h3">{t('ayos.cmp.routes')}</h3>
            <p className="small muted">{t('ayos.cmp.width', { w: num(chair.width + 2 * chair.margin) })}</p>
            <table className="table ay-table" data-testid="ayos-routes"><thead><tr><th>{t('ayos.cmp.route')}</th><th>{t('ayos.cmp.before')}</th><th>{t('ayos.cmp.after')}</th></tr></thead>
              <tbody>{house.routes.map((r) => (
                <tr key={r.id}><td>{r.label}{cmp.changed.includes(r.id) && <span className="sr"> ({t('ayos.cmp.changed')})</span>}</td>
                  <td><RouteTag r={cmp.before[r.id]} /><br /><span className="small faint">{gapText(t, cmp.before[r.id])}</span></td>
                  <td><RouteTag r={cmp.after[r.id]} /><br /><span className="small faint">{gapText(t, cmp.after[r.id])}</span></td></tr>
              ))}</tbody></table>
            <p className="small faint">{t('ayos.cmp.limits')}</p>
          </>
        )}
      </details>
    </section>
  );
}

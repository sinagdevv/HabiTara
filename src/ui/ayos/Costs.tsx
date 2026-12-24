'use client';
import { useMemo } from 'react';
import { useApp, useHousehold } from '@/store/app';
import { newId, type CostKind } from '@/store/model';
import { budgetSummary, peso } from '@/domain/budget';
import { useT } from '@/i18n';

const KINDS: CostKind[] = ['purchase', 'labor', 'transport', 'other'];

/** One line that is always visible. Unknown costs are counted, never turned into zero. */
export function CostSummary() {
  const t = useT(), planning = useHousehold((h) => h.planning), s = useMemo(() => budgetSummary(planning), [planning]);
  return (
    <p className="small muted ay-line" data-testid="budget-summary" aria-live="polite">
      {t('v4.ay.sum', { b: s.budget == null ? t('v4.ay.notSet') : peso(s.budget), k: peso(s.knownTotal), n: s.unknown.length })}
      {s.overBudget && <strong> {t('ayos.costs.over')}</strong>}
    </p>
  );
}

/** The family's own cost estimates (inside the "Edit" expander). A blank amount is saved as unknown, never as zero. */
export function Costs() {
  const t = useT(), planning = useHousehold((h) => h.planning), st = useApp.getState();
  const s = useMemo(() => budgetSummary(planning), [planning]);
  return (
    <div aria-labelledby="ay-costs" role="group" className="ay-costs-box">
      <h3 className="h3" id="ay-costs">{t('ayos.costs.title')}</h3>
      <dl className="kv ay-kv">
        <dt>{t('ayos.costs.purchases')}</dt><dd>{peso(s.purchaseKnown)}</dd>
        <dt>{t('ayos.costs.remaining')}</dt><dd>{s.remaining == null ? t('ayos.costs.noFigure') : peso(s.remaining)}</dd>
        <dt>{t('ayos.costs.unknownCount')}</dt><dd>{s.unknown.length}</dd>
      </dl>
      {planning.costs.length === 0 && <p className="small muted">{t('ayos.costs.empty')}</p>}
      <ul className="list ay-costs">
        {planning.costs.map((c) => (
          <li key={c.id}>
            <div className="ay-cost">
              <label className="field">{t('ayos.costs.item')}<input type="text" value={c.label} onChange={(e) => st.updateCost(c.id, { label: e.target.value })} /></label>
              <label className="field">{t('ayos.costs.kind')}
                <select value={c.kind} onChange={(e) => st.updateCost(c.id, { kind: e.target.value as CostKind })}>{KINDS.map((k) => <option key={k} value={k}>{t(`ayos.kind.${k}`)}</option>)}</select>
              </label>
              <label className="field">{t('ayos.costs.amount')}
                <input type="number" min={0} inputMode="decimal" placeholder={t('ayos.costs.unknown')} value={c.amount ?? ''} onChange={(e) => st.updateCost(c.id, { amount: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) })} />
              </label>
              <button className="btn quiet sm" onClick={() => st.removeCost(c.id)} aria-label={`${t('common.remove')}: ${c.label || t('ayos.costs.item')}`}>{t('common.remove')}</button>
            </div>
            {c.amount == null && <p className="small faint">{t('ayos.costs.savedUnknown')}</p>}
          </li>
        ))}
      </ul>
      <div className="row">
        {KINDS.map((k) => <button key={k} className="btn quiet sm" onClick={() => st.addCost({ id: newId('c'), label: '', kind: k, amount: null, note: '' })}>{t('ayos.costs.add', { kind: t(`ayos.kind.${k}`).toLowerCase() })}</button>)}
      </div>
      <p className="small faint">{t('v4.ay.costsNote')}</p>
    </div>
  );
}

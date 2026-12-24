'use client';
import { useApp, useHousehold } from '@/store/app';
import type { Budget, Residence, StructuralRule } from '@/store/model';
import { useT } from '@/i18n';
import { Costs, CostSummary } from './Costs';

const BUDGETS: Budget[] = ['0', '500', '2000', '5000', 'custom', 'unspecified'];
const RESIDENCE: Residence[] = ['owned', 'rented', 'shared', 'other'];
const RULES: StructuralRule[] = ['permitted', 'not-permitted', 'permission-required', 'unknown'];
const RESOURCES = ['furniture', 'space', 'family', 'equipment', 'other'] as const;
// Stored in English so recorded data is stable across languages; the interface shows them translated.
const RES_STORED: Record<(typeof RESOURCES)[number], string> = { furniture: 'Movable furniture', space: 'Available household space', family: 'Available family assistance', equipment: 'Existing equipment', other: 'Other recorded resources' };

/** Budget chips, two plain sentences about the home, and one "Edit" expander holding every detailed input. */
export function Constraints() {
  const t = useT(), p = useHousehold((h) => h.planning), update = useApp.getState().updatePlanning;
  const toggle = (k: (typeof RESOURCES)[number]) => update({ resources: p.resources.includes(RES_STORED[k]) ? p.resources.filter((r) => r !== RES_STORED[k]) : [...p.resources, RES_STORED[k]] });
  return (
    <section aria-labelledby="ay-have" className="ay-have">
      <fieldset className="ay-fs">
        <legend className="h3" id="ay-have">{t('v4.ay.budget')}</legend>
        <div className="ay-opts" role="radiogroup" aria-labelledby="ay-have">
          {BUDGETS.map((b) => (
            <label key={b} className="ay-chip"><input type="radio" name="budget" checked={p.budget === b} onChange={() => update({ budget: b })} /><span>{t(`v4.ay.b.${b}`)}</span></label>
          ))}
        </div>
        {p.budget === 'custom' && (
          <label className="field ay-narrow">{t('ayos.budget.customLabel')}
            <input type="number" min={0} inputMode="numeric" value={p.budgetCustom ?? ''} onChange={(e) => update({ budgetCustom: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) })} />
          </label>
        )}
      </fieldset>
      <CostSummary />
      <ul className="ay-facts">
        <li>{t(`v4.ay.res.${p.residence}`)}</li>
        <li>{t(`v4.ay.st.${p.structural}`)}</li>
      </ul>

      <details className="ay-more">
        <summary>{t('v4.ay.edit')}</summary>
        <div className="ay-two">
          <label className="field">{t('ayos.residence.legend')}
            <select value={p.residence} onChange={(e) => update({ residence: e.target.value as Residence })}>{RESIDENCE.map((r) => <option key={r} value={r}>{t(`ayos.residence.${r}`)}</option>)}</select>
          </label>
          <label className="field">{t('ayos.structural.legend')}
            <select value={p.structural} onChange={(e) => update({ structural: e.target.value as StructuralRule })}>{RULES.map((r) => <option key={r} value={r}>{t(`ayos.structural.${r}`)}</option>)}</select>
          </label>
        </div>
        <fieldset className="ay-fs">
          <legend className="h3">{t('ayos.resources.legend')}</legend>
          <div className="ay-opts">
            {RESOURCES.map((k) => <label key={k} className="ay-opt"><input type="checkbox" checked={p.resources.includes(RES_STORED[k])} onChange={() => toggle(k)} />{t(`ayos.resources.${k}`)}</label>)}
          </div>
          <label className="field">{t('ayos.resources.note')}
            <textarea value={p.resourcesNote} onChange={(e) => update({ resourcesNote: e.target.value })} />
          </label>
        </fieldset>
        <p className="small muted">{t('v4.ay.budgetNote')}</p>
        <Costs />
      </details>
    </section>
  );
}

'use client';
import { useMemo, useState } from 'react';
import { useApp } from '@/store/app';
import { useUi } from '@/store/ui';
import { findConflicts } from '@/domain/schedule';
import { scheduleStateOf } from '@/store/model';
import { ROUTES } from '@/domain/route';
import { HOUSE, defaultAssumptions, effectiveOpeningWidth, supportsRelocation } from '@/domain/house';
import { equipmentState } from '@/domain/equipment';
import { setOpening } from '@/domain/plan';
import { hypotheticalRows, summarizeWhatIf } from '@/domain/whatif';
import type { Assumptions } from '@/domain/types';
import { useT } from '@/i18n';
import { useModel } from './useModel';
import { Icon } from './Icon';
import { LkFigure } from './lakbay/Figure';
import { compareWidth } from './lakbay/derive';
import { useRecordedRoutes } from './lakbay/useRecorded';
import { routeArrow, statusKey } from './lakbay/text';

type Key = 'none' | 'door' | 'width' | 'step' | 'assist' | 'bedroom' | 'transport' | 'hallway';
const keyOf = (a: Assumptions, doors: boolean, step: boolean): Key => doors ? 'door' : a.wheelchairWidth != null ? 'width' : step ? 'step' : a.andreaUnavailable ? 'assist' : a.bedroomRelocated ? 'bedroom' : a.transportUnavailable ? 'transport' : a.hallwayObstructed ? 'hallway' : 'none';

/** Slider + number box sharing one value. The box keeps a local draft so a half-typed number is never rejected mid-keystroke. */
function WidthField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const set = (raw: string) => { setDraft(raw); const v = Number(raw); if (raw !== '' && v >= min && v <= max) onChange(v); };
  return (
    <div className="lk-wf">
      <label className="lk-wf-l" htmlFor={`wf-${label}`}>{label}</label>
      <div className="lk-wf-r">
        <input type="range" aria-label={label} min={min} max={max} step={1} value={value} onChange={(e) => { setDraft(null); onChange(Number(e.target.value)); }} />
        <input id={`wf-${label}`} type="number" inputMode="decimal" min={min} max={max} step={0.5} value={draft ?? value} onChange={(e) => set(e.target.value)} onBlur={() => setDraft(null)} />
      </div>
    </div>
  );
}

/** One assumption at a time, so every change in the results can be traced to a single cause. Recorded values are never overwritten here. */
export function WhatIf() {
  const t = useT();
  const m = useModel(), { h } = m;
  const ui = useUi();
  const ref = useRecordedRoutes();
  const st = useApp.getState();
  const doorIds = HOUSE.openings.filter((o) => o.kind === 'door' || o.kind === 'arch').map((o) => o.id);
  const hasDoors = Object.keys(h.structural.openingWidth).length > 0;
  const cur = keyOf(h.assumptions, hasDoors, h.structural.stepHeight != null);
  const eq = equipmentState(h.profile.equipment, h.assumptions);
  const recordedW = h.profile.equipment.width;
  const [door, setDoor] = useState(() => HOUSE.openings.find((o) => o.id === 'bathroom-door')?.id ?? doorIds[0] ?? '');
  const [cmp, setCmp] = useState(false);
  const refConflicts = useMemo(() => findConflicts(h.tasks, h.caregivers, scheduleStateOf({ ...h, assumptions: defaultAssumptions() })), [h]);
  const clearAll = () => { Object.keys(h.structural.openingWidth).forEach((k) => st.setOpeningWidth(k, null)); };
  const pick = (k: Key) => {
    clearAll(); st.setStepHeight(null);
    const base = defaultAssumptions();
    const first = h.caregivers[0]?.id;
    st.setAssumption({ ...base, ...(k === 'assist' && first ? { andreaUnavailable: true } : k === 'width' ? { wheelchairWidth: (recordedW ?? 70) + 10 } : k === 'bedroom' ? { bedroomRelocated: true } : k === 'transport' ? { transportUnavailable: true } : k === 'hallway' ? { hallwayObstructed: true } : {}) });
    if (k === 'door' && door) { const o = HOUSE.openings.find((x) => x.id === door); if (o) st.setOpeningWidth(door, o.width + 15); }
    if (k === 'step') st.setStepHeight(0);
    setCmp(false);
  };
  const openDoor = HOUSE.openings.find((o) => o.id === (Object.keys(h.structural.openingWidth)[0] ?? door));
  const rows = hypotheticalRows(HOUSE, h.structural, h.assumptions, recordedW);
  const before = ref[h.routeId], after = m.routes[h.routeId];
  const sum = summarizeWhatIf(rows, before, after);
  const changedRoutes = ROUTES.filter((r) => { if (r.id === h.routeId) return false; const a = m.routes[r.id], b = ref[r.id]; return a && b && (a.status !== b.status || a.obstructions.length !== b.obstructions.length); });
  const changedTasks = m.conflicts.filter((c) => !refConflicts.some((r) => r.taskId === c.taskId && r.kind === c.kind));
  const label = (k: Key) => t(k === 'none' ? 'v4.lk.wi.none' : `v4.lk.wi.${k}`);
  const keys: Key[] = ['none', 'door', ...(eq.kind === 'ok' || recordedW != null ? (['width'] as Key[]) : []), ...(HOUSE.step ? (['step'] as Key[]) : []), ...(h.caregivers.length ? (['assist'] as Key[]) : []), ...(supportsRelocation() ? (['bedroom'] as Key[]) : []), 'transport', ...(Object.keys(HOUSE.scenarioOnly).length ? (['hallway'] as Key[]) : [])];
  const apply = () => {
    if (hasDoors) {
      for (const [id, w] of Object.entries(h.structural.openingWidth)) { const r = st.editPlan((p) => setOpening(p, id, { width: w })); if (r.ok) st.setOpeningWidth(id, null); }
    }
    if (h.assumptions.wheelchairWidth != null) { st.setEquipment({ width: h.assumptions.wheelchairWidth, status: 'estimated' }); st.setAssumption({ wheelchairWidth: null }); }
    st.say(t('wi.applied'));
  };
  const discard = () => { clearAll(); st.setAssumption(defaultAssumptions()); st.setStepHeight(null); setCmp(false); };
  const flag = () => { st.addConcern({ title: `${t('v4.lk.wi.tag')}: ${rows.map((r) => `${r.label} ${r.recorded} → ${r.hypothetical} cm`).join('; ') || label(cur)}`, detail: `${t(statusKey(before))} → ${t(statusKey(after))}. ${t('v4.lk.wi.limits')}` }); st.say(t('wi.flagged')); };
  const applicable = rows.some((r) => r.label !== 'Entrance step height');

  // The diagram compares an opening with the chair. For a chair-width what-if the opening is the one the engine blocks on, else the picked doorway.
  const refDoor = before?.obstructions.find((o) => o.kind === 'doorway')?.openingId;
  const diagOpening = HOUSE.openings.find((o) => o.id === (cur === 'door' ? openDoor?.id : refDoor ?? door));
  const chairNow = eq.kind === 'ok' ? eq.chair : null;
  const chairRecorded = recordedW ?? chairNow?.width ?? null;
  const showFig = (cur === 'door' || cur === 'width') && !!diagOpening && !!chairNow && chairRecorded != null;
  const hypOpening = diagOpening ? effectiveOpeningWidth(diagOpening, h.structural) : 0;
  const figOf = (opening: number, chair: number) => { const c = compareWidth(opening, chair); return { type: 'gap' as const, kind: 'doorway' as const, clearCm: opening, chairCm: chair, diffCm: c.diffCm }; };
  const hypFig = showFig ? figOf(hypOpening, chairNow!.width) : null;
  const recFig = showFig && diagOpening ? figOf(diagOpening.width, chairRecorded!) : null;
  const stillBlocked = !!after && (after.status === 'obstructed' || after.status === 'noroute');
  const widthFits = !!hypFig && hypFig.diffCm <= 0;
  const outcome = !before || !after ? t('v4.lk.s.calc') : widthFits && stillBlocked ? t('v4.lk.wi.widthOnly', { status: t(statusKey(after)).toLowerCase() })
    : sum.outcome === 'same' ? t('v4.lk.wi.same', { after: t(statusKey(after)) }) : t('v4.lk.wi.change', { before: t(statusKey(before)), after: t(statusKey(after)) });

  return (
    <section className="lk-wi" data-tour="whatif" aria-labelledby="wi-h">
      <h3 className="lk-wi-h" id="wi-h">{t('v4.lk.wi.title')}</h3>
      <label className="field">
        <span className="sr">{t('v4.lk.wi.pick')}</span>
        <select value={cur} onChange={(e) => pick(e.target.value as Key)} aria-label={t('v4.lk.wi.pick')}>
          {keys.map((k) => <option key={k} value={k}>{label(k)}</option>)}
        </select>
      </label>
      {eq.kind !== 'ok' && recordedW == null && <p className="small muted">{t('v4.lk.wi.needChair')}</p>}

      {cur !== 'none' && (
        <div className="lk-wi-body" aria-live="polite" data-testid="whatif-result">
          <p className="lk-wi-tag"><span className="tag warn">{t('v4.lk.wi.tag')}</span> <span className="small muted">{t('v4.lk.wi.note')}</span></p>

          {cur === 'door' && openDoor && (
            <>
              {doorIds.length > 1 && (
                <label className="field"><span>{t('v4.lk.wi.which')}</span>
                  <select value={openDoor.id} onChange={(e) => { clearAll(); setDoor(e.target.value); const o = HOUSE.openings.find((x) => x.id === e.target.value); if (o) st.setOpeningWidth(o.id, o.width + 15); }}>
                    {doorIds.map((id) => <option key={id} value={id}>{HOUSE.openings.find((o) => o.id === id)?.label}</option>)}
                  </select>
                </label>
              )}
              <WidthField label={t('v4.lk.wi.doorW')} value={effectiveOpeningWidth(openDoor, h.structural)} min={30} max={150} onChange={(v) => st.setOpeningWidth(openDoor.id, v)} />
            </>
          )}
          {cur === 'width' && <WidthField label={t('v4.lk.wi.chairW')} value={h.assumptions.wheelchairWidth ?? recordedW ?? 70} min={30} max={120} onChange={(v) => st.setAssumption({ wheelchairWidth: v })} />}

          {hypFig && (
            <div className={`lk-cmp${cmp ? ' two' : ''}`}>
              {cmp && recFig && <figure><figcaption>{t('v4.lk.wi.recorded')}</figcaption><LkFigure fig={recFig} chair={chairNow} /></figure>}
              <figure>{cmp && <figcaption>{t('v4.lk.wi.tag')}</figcaption>}<LkFigure fig={hypFig} chair={chairNow} whatIf testid="whatif-diagram" /></figure>
            </div>
          )}

          <p className="lk-wi-out"><b>{outcome}</b>{sum.remaining.length > 0 && <span className="muted"> · {t('v4.lk.wi.stillIn', { n: sum.remaining.length })}</span>}</p>

          <div className="lk-acts">
            {hypFig && <button className="btn quiet sm" onClick={() => setCmp((c) => !c)} aria-pressed={cmp}>{cmp ? t('v4.lk.wi.hideCompare') : t('v4.lk.wi.compare')}</button>}
            <button className="btn quiet sm" onClick={discard}><Icon name="retry" size={16} />{t('v4.lk.wi.reset')}</button>
          </div>

          <details className="lk-det">
            <summary>{t('v4.lk.details')}</summary>
            {rows.length > 0 && (
              <table className="wi-table" data-testid="whatif-table">
                <thead><tr><th scope="col">{t('v4.lk.wi.th')}</th><th scope="col">{t('v4.lk.wi.recorded')}</th><th scope="col">{t('v4.lk.wi.tag')}</th></tr></thead>
                <tbody>{rows.map((r) => <tr key={r.label}><th scope="row">{r.label}</th><td className="num">{r.recorded} cm</td><td className="num">{r.hypothetical} cm</td></tr>)}</tbody>
              </table>
            )}
            <p className="small"><b>{t('v4.lk.wi.routes')}:</b> {changedRoutes.length ? changedRoutes.map((r) => routeArrow(t, r)).join('; ') : t('v4.lk.wi.nothing')}</p>
            <p className="small"><b>{t('v4.lk.wi.tasks')}:</b> {changedTasks.length ? changedTasks.map((c) => h.tasks.find((x) => x.id === c.taskId)?.title).join('; ') : t('v4.lk.wi.nothing')}</p>
            <p className="small muted">{t('v4.lk.wi.limits')}</p>
            <div className="lk-acts">
              {applicable && <button className="btn sm" onClick={apply} title={t('wi.apply.note')}>{t('v4.lk.wi.apply')}</button>}
              <button className="btn quiet sm" onClick={() => ui.setCompare(true)}>{t('v4.lk.wi.onPlan')}</button>
              <button className="btn link sm" onClick={flag}>{t('v4.lk.wi.flag')}</button>
            </div>
            {applicable && <p className="small muted">{t('wi.apply.note')}</p>}
          </details>
        </div>
      )}
    </section>
  );
}

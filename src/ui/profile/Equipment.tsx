'use client';
import { useId, useRef, useState } from 'react';
import { useApp, useHousehold } from '@/store/app';
import { useT } from '@/i18n';
import { equipmentState, MISSING_MESSAGE, type MeasureStatus } from '@/domain/equipment';
import { MAX_CM, MIN_CM, parseMeasure } from '@/domain/profile';
import { useHouse } from '@/store/useHouse';
import { WheelchairDimensions } from '@/ui/diagrams';

const CHIPS: MeasureStatus[] = ['recorded', 'estimated', 'unknown'];

/** One overall dimension. Blank saves as unknown (never zero); invalid input is explained and not saved. */
function Dim({ kind, label, value, unit, onCommit, inputRef }: { kind: 'width' | 'length'; label: string; value: number | null; unit: 'cm' | 'm'; onCommit: (cm: number | null) => void; inputRef?: React.Ref<HTMLInputElement> }) {
  const t = useT(), id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const shown = draft ?? (value == null ? '' : String(Math.round((unit === 'm' ? value / 100 : value) * 1000) / 1000));
  const change = (raw: string) => {
    setDraft(raw);
    const r = parseMeasure(raw, unit);
    if (r.ok) { setErr(''); onCommit(r.cm); } else setErr(t(`profile.eq.${r.reason}`, { min: MIN_CM, max: MAX_CM }));
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label} ({unit})</label>
      <input id={id} ref={inputRef} type="text" inputMode="decimal" value={shown} onChange={(e) => change(e.target.value)} onBlur={() => { setDraft(null); setErr(''); }} aria-invalid={!!err} aria-describedby={`${id}-e`} data-testid={`eq-${kind}`} />
      <span id={`${id}-e`} className="err" aria-live="polite">{err}</span>
    </div>
  );
}

/** Shown under the mobility choice when the equipment has no movement model (everything except a wheelchair). */
export function EquipmentNote() {
  const t = useT();
  const type = useHousehold((h) => h.profile.equipment.type);
  if (type === 'wheelchair' || type === 'none' || type === 'unsure') return null;
  return <p className="callout info small" role="note" data-testid="eq-unsupported">{t('v4.pf.unsupported')} {t('profile.eq.unsupported', { name: t(`profile.eq.${type}`).toLowerCase() })}</p>;
}

/** Wheelchair measurements: two technical views with live dimension arrows, each input beside its view. */
export function EquipmentEditor() {
  const t = useT();
  const e = useHousehold((h) => h.profile.equipment);
  const demo = useHousehold((h) => h.meta.kind === 'demo');
  const house = useHouse();
  const set = useApp((s) => s.setEquipment), ask = useApp((s) => s.addTeamQuestion), say = useApp((s) => s.say);
  const [unit, setUnit] = useState<'cm' | 'm'>('cm');
  const widthRef = useRef<HTMLInputElement>(null);
  const st = equipmentState(e);
  /** Entering the first size on an "Unknown" record means it was measured; the family can still say Estimated. */
  const commit = (k: 'width' | 'length') => (cm: number | null) => set({ [k]: cm, ...(cm != null && e.status === 'unknown' ? { status: 'recorded' as const } : {}) });
  if (e.type !== 'wheelchair') return <EquipmentNote />;
  return (
    <div className="kal-body">
      <WheelchairDimensions
        width={e.width} length={e.length} unit={unit}
        labels={{ front: t('v4.pf.front'), side: t('v4.pf.side'), widthName: t('profile.eq.width'), lengthName: t('profile.eq.length'), notToScale: t('v4.pf.nts'), unknown: '?', frontDesc: (v) => t('v4.pf.frontDesc', { v }), sideDesc: (v) => t('v4.pf.sideDesc', { v }) }}
        widthInput={<Dim kind="width" label={t('profile.eq.width')} value={e.width} unit={unit} onCommit={commit('width')} inputRef={widthRef} />}
        lengthInput={<Dim kind="length" label={t('profile.eq.length')} value={e.length} unit={unit} onCommit={commit('length')} />}
      />

      <div className="row sp">
        <span className="small muted" id="eq-how">{t('v4.pf.how')}</span>
        <div className="seg" role="group" aria-labelledby="eq-how" data-testid="eq-status">
          {CHIPS.map((x) => <button key={x} type="button" aria-pressed={e.status === x} onClick={() => set({ status: x })}>{t(`v4.pf.chip.${x}`)}</button>)}
          {e.status === 'template' && <button type="button" aria-pressed disabled>{t('v4.pf.chip.template')}</button>}
        </div>
        <div className="row">
          <span className="small muted" id="unit-l">{t('profile.eq.unit')}</span>
          <div className="seg" role="group" aria-labelledby="unit-l">
            {(['cm', 'm'] as const).map((u) => <button key={u} type="button" aria-pressed={unit === u} onClick={() => setUnit(u)}>{u}</button>)}
          </div>
        </div>
      </div>

      {st.kind === 'missing' && (
        <div className="callout warn" role="status" data-testid="eq-missing">
          <strong>{t('common.needMeasurement') || MISSING_MESSAGE}</strong>
          <div className="row" style={{ marginTop: '.5rem' }}>
            <button type="button" className="btn sm" onClick={() => widthRef.current?.focus()}>{t('common.addMeasurement')}</button>
            <button type="button" className="btn sm quiet" onClick={() => { set({ width: null, length: null, status: 'unknown' }); say(t('common.saveUnknown')); }}>{t('common.saveUnknown')}</button>
            <button type="button" className="btn sm quiet" onClick={() => { ask(t('profile.eq.question')); say(t('profile.eq.asked')); }}>{t('common.askTeam')}</button>
          </div>
        </div>
      )}

      <details>
        <summary>{t('profile.eq.more')}</summary>
        <div className="kal-body" style={{ marginTop: '.5rem' }}>
          <div className="two">
            <label className="field">{t('profile.eq.margin')}
              <input type="number" min={0} max={20} step={0.5} value={e.margin} onChange={(ev) => set({ margin: Math.max(0, Math.min(20, Number(ev.target.value) || 0)) })} />
            </label>
            <label className="field">{t('profile.eq.threshold')}
              <input type="number" min={0} max={10} step={0.5} value={e.maxThreshold} onChange={(ev) => set({ maxThreshold: Math.max(0, Math.min(10, Number(ev.target.value) || 0)) })} />
            </label>
          </div>
          <label className="field">{t('profile.eq.source')}
            <input type="text" value={e.source} onChange={(ev) => set({ source: ev.target.value })} />
          </label>
          <label className="field">{t('profile.eq.notes')}
            <textarea value={e.notes} onChange={(ev) => set({ notes: ev.target.value })} />
          </label>
        </div>
      </details>
      {demo && <p className="small faint">{t('profile.eq.sourceDemo')}</p>}
      {house.routes.length > 0 && <p className="small muted" data-testid="eq-recalc">{t('v4.pf.recalc', { routes: house.routes.map((r) => r.label).join(' · ') })}</p>}
    </div>
  );
}

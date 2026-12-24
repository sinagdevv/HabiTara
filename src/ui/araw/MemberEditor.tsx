'use client';
import { useState } from 'react';
import { useApp, useHousehold } from '@/store/app';
import { newId } from '@/store/model';
import type { AssistLevel, Caregiver, TimeWindow } from '@/domain/care-seed';
import { useT } from '@/i18n';
import { fromHM, toHM } from './time';
import '../araw.css';

const COLORS = ['#527568', '#C86C4F', '#E6B968', '#8B7355', '#6F8FA3', '#9A6F8E'];
interface Row { s: string; e: string }
interface Draft { id: string | null; name: string; relation: string; age: string; maxAssist: AssistLevel; windows: Row[]; blocked: Row[]; note: string }
const toRows = (w: TimeWindow[] = []): Row[] => w.map((x) => ({ s: toHM(x.start), e: toHM(x.end) }));

function Ranges({ label, rows, onChange, addLabel }: { label: string; rows: Row[]; onChange: (r: Row[]) => void; addLabel: string }) {
  const t = useT();
  return (
    <fieldset className="araw-ranges"><legend className="small"><b>{label}</b></legend>
      {rows.map((r, i) => (
        <div className="rng" key={i}>
          <label className="small">{t('araw.f.from')} <input type="time" value={r.s} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, s: e.target.value } : x)))} /></label>
          <label className="small">{t('araw.f.until')} <input type="time" value={r.e} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, e: e.target.value } : x)))} /></label>
          <button type="button" className="btn link sm" onClick={() => onChange(rows.filter((_, j) => j !== i))}>{t('common.remove')}</button>
        </div>
      ))}
      <button type="button" className="btn quiet sm" style={{ justifySelf: 'start' }} onClick={() => onChange([...rows, { s: '09:00', e: '17:00' }])}>{addLabel}</button>
    </fieldset>
  );
}

/** The add / edit form for one family member. Listing, selecting and removing happen in the availability matrix. A range that ends before it starts runs past midnight. */
export function MemberEditor({ target, onClose }: { target: Caregiver | 'new'; onClose: () => void }) {
  const t = useT(), st = useApp.getState();
  const caregivers = useHousehold((h) => h.caregivers);
  const c0 = target === 'new' ? null : target;
  const [d, setD] = useState<Draft>(c0 ? { id: c0.id, name: c0.name, relation: c0.relation, age: c0.age ? String(c0.age) : '', maxAssist: c0.maxAssist, windows: toRows(c0.windows), blocked: toRows(c0.blocked), note: c0.note } : { id: null, name: '', relation: '', age: '', maxAssist: 'standby', windows: [{ s: '08:00', e: '17:00' }], blocked: [], note: '' });
  const [err, setErr] = useState('');
  const range = (r: Row): TimeWindow | null => { const s = fromHM(r.s), e = fromHM(r.e); if (s == null || e == null || s === e) return null; return { start: s, end: e > s ? e : e + 1440 }; };
  const save = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!d.name.trim()) return setErr(t('araw.err.name'));
    const w = d.windows.map(range), b = d.blocked.map(range);
    if (w.includes(null) || b.includes(null)) return setErr(t('araw.err.range'));
    const base = caregivers.find((c) => c.id === d.id);
    const c: Caregiver = { color: COLORS[caregivers.length % COLORS.length], ...base, id: d.id ?? newId('c'), name: d.name.trim().slice(0, 60), relation: d.relation.trim() || t('araw.family'), age: Number(d.age) || 0, maxAssist: d.maxAssist, windows: w as TimeWindow[], blocked: b as TimeWindow[], note: d.note.trim() };
    if (d.id) st.updateCaregiver(d.id, c); else st.addCaregiver(c);
    setErr(''); onClose();
  };
  return (
    <div className="araw-edit" data-testid="member-editor">
        <form onSubmit={save} className="araw-edit" noValidate aria-label={d.id ? t('araw.editPerson') : t('araw.addPerson')}>
          <h3 className="h3">{d.id ? t('araw.editPerson') : t('araw.addPerson')}</h3>
          <div className="grid2">
            <label className="field">{t('araw.f.name')}<input type="text" autoFocus value={d.name} maxLength={60} onChange={(e) => setD({ ...d, name: e.target.value })} /></label>
            <label className="field">{t('araw.f.relation')}<input type="text" value={d.relation} maxLength={30} onChange={(e) => setD({ ...d, relation: e.target.value })} /></label>
          </div>
          <div className="grid2">
            <label className="field">{t('araw.f.age')} <small>({t('common.optional')})</small><input type="number" min={5} max={110} value={d.age} onChange={(e) => setD({ ...d, age: e.target.value })} /></label>
            <label className="field">{t('araw.f.canHelp')}<select value={d.maxAssist} onChange={(e) => setD({ ...d, maxAssist: e.target.value as AssistLevel })}><option value="none">{t('araw.canHelp.none')}</option><option value="standby">{t('araw.canHelp.standby')}</option><option value="hands-on">{t('araw.canHelp.handsOn')}</option></select></label>
          </div>
          <p className="araw-note">{t('araw.suitabilityNote')}</p>
          <Ranges label={t('araw.f.available')} rows={d.windows} onChange={(windows) => setD({ ...d, windows })} addLabel={t('araw.addWindow')} />
          <Ranges label={t('araw.f.unavailable')} rows={d.blocked} onChange={(blocked) => setD({ ...d, blocked })} addLabel={t('araw.addBlocked')} />
          <label className="field">{t('araw.f.note')}<textarea rows={2} value={d.note} maxLength={300} onChange={(e) => setD({ ...d, note: e.target.value })} /></label>
          {err && <p role="alert" className="small" style={{ color: 'var(--terra-ink)' }}>{err}</p>}
          <div className="row"><button className="btn" type="submit">{t('common.save')}</button><button className="btn quiet" type="button" onClick={onClose}>{t('common.cancel')}</button></div>
        </form>
    </div>
  );
}

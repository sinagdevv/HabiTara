'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/store/app';
import { QUICK_JOURNEYS, quickRoutePlan, type QuickFurniture, type QuickJourney, type QuickResult } from '@/domain/templates';
import { parseLength, showLength, type LenUnit } from '@/domain/measureGuide';
import { useT } from '@/i18n';
import { confirmApply } from './shared';

type Num = 'passageLength' | 'passageWidth' | 'startDoorWidth' | 'endDoorWidth';
const FIELDS: { k: Num; label: string; f: string }[] = [
  { k: 'passageLength', label: 'home.q.len', f: 'home.f.passageLength' }, { k: 'passageWidth', label: 'home.q.wid', f: 'home.f.passageWidth' },
  { k: 'startDoorWidth', label: 'home.q.sdoor', f: 'home.f.startDoorWidth' }, { k: 'endDoorWidth', label: 'home.q.edoor', f: 'home.f.endDoorWidth' },
];

export function QuickRoute({ unit }: { unit: LenUnit }) {
  const t = useT();
  const [journey, setJourney] = useState<QuickJourney>('bedroom-bathroom');
  const j = QUICK_JOURNEYS.find((x) => x.id === journey)!;
  const [names, setNames] = useState<{ s: string | null; e: string | null }>({ s: null, e: null });
  const [raw, setRaw] = useState<Record<Num, string>>({ passageLength: '', passageWidth: '', startDoorWidth: '', endDoorWidth: '' });
  const [turn, setTurn] = useState(false);
  const [furn, setFurn] = useState<(Omit<QuickFurniture, 'w' | 'd'> & { w: string; d: string })[]>([]);
  const [res, setRes] = useState<QuickResult | null>(null), [note, setNote] = useState('');
  const refs = useRef<Record<string, HTMLInputElement | null>>({});
  const num = (s: string) => parseLength(s, unit);

  const build = () => {
    const r = quickRoutePlan({
      journey, startName: names.s ?? j.from, endName: names.e ?? j.to, turn,
      passageLength: num(raw.passageLength), passageWidth: num(raw.passageWidth), startDoorWidth: num(raw.startDoorWidth), endDoorWidth: num(raw.endDoorWidth),
      furniture: furn.map((f) => ({ ...f, w: num(f.w) ?? 0, d: num(f.d) ?? 0 })),
    });
    setRes(r); setNote('');
    if (r.ok) confirmApply(r.plan, 'quick', t, t('home.q.replaceBody'));
  };
  const missing = res && !res.ok ? res.missing : [];
  const list = missing.map((k) => t(FIELDS.find((f) => f.k === k)!.f)).join(', ');
  const st = useApp.getState;

  return (
    <div>
      <p className="muted small measure">{t('home.q.intro')}</p>
      <p className="hm-note small">{t('home.partial')}</p>
      <fieldset style={{ border: 0, padding: 0, margin: '0 0 1rem' }}>
        <legend className="h3" style={{ marginBottom: '.4rem' }}>{t('home.q.which')}</legend>
        {QUICK_JOURNEYS.map((x) => (
          <label key={x.id} className="row" style={{ minHeight: 40 }}><input type="radio" name="qj" checked={journey === x.id} onChange={() => { setJourney(x.id); setNames({ s: null, e: null }); }} />{x.label}</label>
        ))}
      </fieldset>
      <div className="hm-grid">
        <label className="hm-field"><span>{t('home.q.start')}</span><input type="text" value={names.s ?? j.from} onChange={(e) => setNames({ ...names, s: e.target.value })} /></label>
        <label className="hm-field"><span>{t('home.q.end')}</span><input type="text" value={names.e ?? j.to} onChange={(e) => setNames({ ...names, e: e.target.value })} /></label>
        {FIELDS.map((f) => (
          <label key={f.k} className="hm-field"><span>{t(f.label)} ({unit})</span>
            <input ref={(el) => { refs.current[f.k] = el; }} type="text" inputMode="decimal" value={raw[f.k]} aria-invalid={missing.includes(f.k)} onChange={(e) => setRaw({ ...raw, [f.k]: e.target.value })} /></label>
        ))}
      </div>
      <label className="row" style={{ margin: '.8rem 0', minHeight: 40 }}><input type="checkbox" checked={turn} onChange={(e) => setTurn(e.target.checked)} />{t('home.q.turn')}</label>

      <h3 className="h3" style={{ margin: '.6rem 0 .3rem' }}>{t('home.q.furn')}</h3>
      {furn.map((f, i) => (
        <div key={i} className="hm-grid" style={{ marginBottom: '.6rem' }}>
          <label className="hm-field"><span>{t('home.itemName')}</span><input type="text" value={f.label} onChange={(e) => setFurn(furn.map((x, n) => (n === i ? { ...x, label: e.target.value } : x)))} /></label>
          <label className="hm-field"><span>{t('home.itemW')} ({unit})</span><input type="text" inputMode="decimal" value={f.w} onChange={(e) => setFurn(furn.map((x, n) => (n === i ? { ...x, w: e.target.value } : x)))} /></label>
          <label className="hm-field"><span>{t('home.itemD')} ({unit})</span><input type="text" inputMode="decimal" value={f.d} onChange={(e) => setFurn(furn.map((x, n) => (n === i ? { ...x, d: e.target.value } : x)))} /></label>
          <label className="hm-field"><span>{t('home.q.where')}</span>
            <select value={f.where} onChange={(e) => setFurn(furn.map((x, n) => (n === i ? { ...x, where: e.target.value as QuickFurniture['where'] } : x)))}>
              {(['start', 'passage', 'end'] as const).map((w) => <option key={w} value={w}>{t(`home.q.where.${w}`)}</option>)}
            </select></label>
          <button className="btn link sm" onClick={() => setFurn(furn.filter((_, n) => n !== i))}>{t('common.remove')}</button>
        </div>
      ))}
      <button className="btn quiet sm" onClick={() => setFurn([...furn, { label: '', w: '', d: '', where: 'passage', movable: true }])}>{t('home.q.furnAdd')}</button>

      <p className="small muted" style={{ marginTop: '1rem' }}>{t('home.q.equipNote')} <Link href="/profile" className="btn link sm">{t('nav.kalagayan')}</Link></p>
      <div className="row" style={{ marginTop: '.8rem' }}><button className="btn" onClick={build}>{t('home.q.build')}</button></div>

      {res && !res.ok && (
        <div className="callout warn" role="alert" style={{ marginTop: '1rem' }}>
          <strong>{missing.length ? t('common.needMeasurement') : res.reason}</strong>
          {missing.length > 0 && <p className="small">{res.reason} {t('home.q.needs', { list })}</p>}
          {missing.length > 0 && (
            <div className="row">
              <button className="btn quiet sm" onClick={() => refs.current[missing[0]]?.focus()}>{t('common.addMeasurement')}</button>
              <button className="btn quiet sm" onClick={() => { st().updateProfile({ familyNotes: `${st().households[st().active].profile.familyNotes}${st().households[st().active].profile.familyNotes ? '\n' : ''}Unknown: ${list}` }); setNote(t('common.saveUnknown')); }}>{t('common.saveUnknown')}</button>
              <button className="btn quiet sm" onClick={() => { st().addTeamQuestion(t('home.q.questionText', { list })); setNote(t('home.q.question')); }}>{t('common.askTeam')}</button>
            </div>
          )}
          {note && <p className="small" role="status">{note}</p>}
        </div>
      )}
      <p className="small faint" style={{ marginTop: '1rem' }}>{t('home.q.footer')}</p>
      <span hidden>{showLength(0, unit)}</span>
    </div>
  );
}

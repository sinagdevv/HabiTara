'use client';
import { useEffect, useMemo, useState } from 'react';
import { useHousehold } from '@/store/app';
import { ALALAY_CATEGORIES, buildInquiry, knownMeasurements, type AlalayCategory } from '@/domain/alalay';
import { useT } from '@/i18n';
import '../alalay.css';

/** Prepare, preview and print an assistance inquiry. Nothing is submitted or transmitted anywhere. */
export function InquiryPage() {
  const t = useT(), h = useHousehold((x) => x);
  const meas = useMemo(() => knownMeasurements(h), [h]);
  const [concern, setConcern] = useState('');
  const [category, setCategory] = useState<AlalayCategory>('lending');
  const [equip, setEquip] = useState(true);
  const [picked, setPicked] = useState<string[]>([]);
  const [asked, setAsked] = useState<string[]>([]);
  const [extra, setExtra] = useState('');
  const [notes, setNotes] = useState('');
  useEffect(() => { const c = new URLSearchParams(window.location.search).get('concern'); if (c) setConcern(c); }, []);
  const toggle = (list: string[], set: (v: string[]) => void, v: string) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const questions = [...asked, ...(extra.trim() ? [extra.trim()] : [])];
  const lines = buildInquiry(h, { concern, category, includeEquipment: equip, measurements: picked, questions, notes }, t(`alalay.cat.${category}.name`));
  const LBL: Record<string, string> = { Household: 'alalay.lbl.household', Concern: 'alalay.lbl.concern', 'Assistance being explored': 'alalay.lbl.assist', 'Recorded equipment': 'alalay.lbl.equipment', 'Known measurements': 'alalay.lbl.measure', 'Family questions': 'alalay.lbl.questions', 'Additional notes': 'alalay.lbl.notes', Prepared: 'alalay.lbl.prepared' };

  return (
    <div className="wrap al-inquiry">
      <header className="noprint">
        <h1 className="h1">{t('alalay.inq.title')}</h1>
        <p className="lede" style={{ maxWidth: '44ch', marginTop: '.8rem' }}>{t('alalay.inq.sub')}</p>
      </header>

      <form className="al-form noprint" onSubmit={(e) => e.preventDefault()} aria-label={t('alalay.inq.title')}>
        <label className="field">{t('alalay.inq.concern')}
          <input type="text" list="al-concerns" value={concern} onChange={(e) => setConcern(e.target.value)} />
          <datalist id="al-concerns">{h.concerns.map((c) => <option key={c.id} value={c.title} />)}</datalist>
        </label>
        <label className="field">{t('alalay.inq.type')}
          <select value={category} onChange={(e) => setCategory(e.target.value as AlalayCategory)}>{ALALAY_CATEGORIES.map((c) => <option key={c} value={c}>{t(`alalay.cat.${c}.name`)}</option>)}</select>
        </label>
        <label className="al-opt"><input type="checkbox" checked={equip} onChange={(e) => setEquip(e.target.checked)} />{t('alalay.inq.equipment')}</label>
        <fieldset className="al-fs"><legend className="h3">{t('alalay.inq.measurements')}</legend>
          {meas.map((m) => <label key={m.id} className="al-opt"><input type="checkbox" checked={picked.includes(m.id)} onChange={() => toggle(picked, setPicked, m.id)} />{m.text}</label>)}
        </fieldset>
        <fieldset className="al-fs"><legend className="h3">{t('alalay.inq.questions')}</legend>
          {h.profile.teamQuestions.map((q) => <label key={q.id} className="al-opt"><input type="checkbox" checked={asked.includes(q.text)} onChange={() => toggle(asked, setAsked, q.text)} />{q.text}</label>)}
          <label className="field">{t('alalay.inq.question')}<input type="text" value={extra} onChange={(e) => setExtra(e.target.value)} /></label>
        </fieldset>
        <label className="field">{t('alalay.inq.notes')}<textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        <div className="row"><button type="button" className="btn" onClick={() => window.print()}>{t('common.print')}</button></div>
      </form>

      <article className="printable al-sheet" aria-label={t('alalay.inq.preview')} data-testid="inquiry-preview">
        <h2 className="h2">{t('alalay.inq.sheetTitle')}</h2>
        <p className="al-banner"><strong>{t('alalay.inq.notSubmitted')}</strong></p>
        <dl className="kv al-kv">
          {lines.map((l) => <div key={l.label} className="al-row"><dt>{t(LBL[l.label] ?? l.label)}</dt><dd>{l.value}</dd></div>)}
        </dl>
        <p className="small">{t('alalay.inq.footer')}</p>
        <p className="small">{t('common.fictional')} {t('common.notMedical')}</p>
      </article>
    </div>
  );
}

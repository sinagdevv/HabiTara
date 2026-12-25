'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useApp } from '@/store/app';
import { blank, houseOf, newId, type Condition, type Movement, type AssistArea, type Residence, type StructuralRule, type Household } from '@/store/model';
import { useT } from '@/i18n';
import { TEMPLATES, QUICK_JOURNEYS, quickRoutePlan, templatePlan, type QuickJourney, type QuickRouteInput, type TemplateKind } from '@/domain/templates';
import { removeRoute, type PlanSpec } from '@/domain/plan';
import { baselineLayout, defaultStructural } from '@/domain/house';
import { defaultEquipment, type EquipmentType, type MeasureStatus } from '@/domain/equipment';
import type { Caregiver } from '@/domain/care-seed';
import { PlanMini } from './PlanMini';
import { MobilitySelector } from './profile/MobilitySelector';
import { mobilityKeyOf, mobilityPatch } from './profile/mapping';
import { WheelchairDimensions } from '@/ui/diagrams';
import './entry.css';

const TOTAL = 6;
const MOVE_LABEL: Record<Movement, string> = { independent: 'Independently', assisted: 'With another person’s assistance', wheelchair: 'Using a wheelchair', walker: 'Using a walker', crutches: 'Using crutches', other: 'Other', unsure: 'Unsure' };
const MOVE_FIL: Record<Movement, string> = { independent: 'Mag-isa', assisted: 'May umaalalay na ibang tao', wheelchair: 'Gumagamit ng wheelchair', walker: 'Gumagamit ng walker', crutches: 'Gumagamit ng saklay', other: 'Iba pa', unsure: 'Hindi sigurado' };
const ASSIST: AssistArea[] = ['rooms', 'bed', 'bathroom', 'meals', 'transport', 'scheduled', 'other', 'unknown'];
const ASSIST_LABEL: Record<AssistArea, [string, string]> = { rooms: ['Moving between rooms', 'Paglipat-lipat ng silid'], bed: ['Getting in or out of bed', 'Pagbangon o paghiga sa kama'], bathroom: ['Bathroom activities', 'Mga gawain sa banyo'], meals: ['Meals', 'Pagkain'], transport: ['Transportation', 'Transportasyon'], scheduled: ['Scheduled activities', 'Mga nakaiskedyul na gawain'], other: ['Other', 'Iba pa'], unknown: ['Unknown', 'Hindi alam'] };
const CONDITIONS: [Condition, string, string][] = [['unspecified', 'Prefer not to specify', 'Mas gustong huwag tukuyin'], ['stroke', 'Stroke recovery', 'Paggaling mula sa stroke'], ['fracture', 'Fracture recovery', 'Paggaling mula sa bali'], ['post-surgical', 'Post-surgical recovery', 'Paggaling matapos ang operasyon'], ['long-term', 'Long-term mobility limitations', 'Pangmatagalang limitasyon sa paggalaw'], ['other', 'Other documented condition', 'Iba pang nakatalang kondisyon']];
const RES: [Residence, string, string][] = [['owned', 'Owned', 'Pag-aari'], ['rented', 'Rented', 'Inuupahan'], ['shared', 'Shared residence', 'Kabahagi ng ibang pamilya'], ['other', 'Other', 'Iba pa']];
const STRUCT: [StructuralRule, string, string][] = [['permitted', 'Permitted', 'Pinapayagan'], ['not-permitted', 'Not permitted', 'Hindi pinapayagan'], ['permission-required', 'Permission required', 'Kailangan ng pahintulot'], ['unknown', 'Unknown', 'Hindi alam']];

interface Helper { id: string; name: string; relation: string; maxAssist: Caregiver['maxAssist']; start: number; end: number }
interface Draft {
  name: string; age: string; date: string; condition: Condition; hhName: string;
  movement: Movement; assist: AssistArea[]; eqType: EquipmentType; width: string; length: string;
  mode: 'template' | 'quick'; tpl: TemplateKind; residence: Residence; structural: StructuralRule;
  q: { journey: QuickJourney; startName: string; endName: string; len: string; wid: string; sd: string; ed: string; turn: boolean };
  routes: string[]; primary: string; helpers: Helper[];
}
const num = (s: string): number | null => { const v = Number(s.replace(',', '.')); return s.trim() !== '' && Number.isFinite(v) && v > 0 ? v : null; };
const mins = (v: string) => { const [h, m] = v.split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

const initial = (): Draft => ({
  name: '', age: '', date: '', condition: 'unspecified', hhName: '', movement: 'unsure', assist: [], eqType: 'unsure', width: '', length: '',
  mode: 'template', tpl: 'compact', residence: 'owned', structural: 'unknown',
  q: { journey: 'bedroom-bathroom', startName: 'Bedroom', endName: 'Bathroom', len: '', wid: '', sd: '', ed: '', turn: false },
  routes: [], primary: '', helpers: [],
});

function fromHousehold(h: Household): Draft {
  const d = initial(), p = h.profile;
  return { ...d, name: p.preferredName, age: p.age != null ? String(p.age) : '', date: p.homecoming.startsWith('simulated') ? '' : p.homecoming, condition: p.condition, hhName: h.meta.name, movement: p.movement, assist: p.assistWith,
    eqType: p.equipment.type, width: p.equipment.width != null ? String(p.equipment.width) : '', length: p.equipment.length != null ? String(p.equipment.length) : '', residence: h.planning.residence, structural: h.planning.structural,
    routes: h.plan.routes.map((r) => r.id), primary: h.routeId, helpers: h.caregivers.map((c) => ({ id: c.id, name: c.name, relation: c.relation, maxAssist: c.maxAssist, start: c.windows[0]?.start ?? 8 * 60, end: c.windows[0]?.end ?? 18 * 60 })) };
}

export function SetupWizard() {
  const t = useT(), router = useRouter(), params = useSearchParams();
  const lang = useApp((s) => s.households); void lang;
  const resumeId = params.get('resume');
  const resumeH = useApp((s) => (resumeId ? s.households[resumeId] : null));
  const [id, setId] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [d, setD] = useState<Draft>(initial);
  const [err, setErr] = useState<string | null>(null);
  const [quickMissing, setQuickMissing] = useState<string[]>([]);
  const fil = (useT() && typeof document !== 'undefined' && document.documentElement.lang === 'fil');

  useEffect(() => {
    if (resumeH && !id) { setId(resumeH.meta.id); setD(fromHousehold(resumeH)); setStep(typeof resumeH.meta.setup === 'object' ? resumeH.meta.setup.step : 6); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeH?.meta.id]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const tplPlan = useMemo(() => templatePlan(d.tpl), [d.tpl]);
  const L = (a: [string, string]) => (fil ? a[1] : a[0]);

  /** Write the draft into the household (creating it on first save) so "save and finish later" really keeps the work. */
  const commit = (nextStep: number | 'complete', patchPlan?: { plan: PlanSpec; routeId: string }) => {
    const st = useApp.getState();
    let hid = id;
    if (!hid) {
      hid = newId('h-');
      const h = blank({ id: hid, name: d.hhName.trim() || `${d.name.trim()}’s household`, kind: d.mode === 'quick' ? 'quick' : 'custom', setup: typeof nextStep === 'number' ? { step: nextStep } : 'complete' }, templatePlan(d.tpl));
      st.createHousehold(h); setId(hid);
    }
    const eq = defaultEquipment({ type: d.eqType, width: num(d.width), length: num(d.length), status: (num(d.width) && num(d.length) ? 'recorded' : 'unknown') as MeasureStatus, source: num(d.width) ? 'Entered by the family' : '' });
    useApp.setState((s) => {
      const h = s.households[hid!]; if (!h) return s;
      let next: Household = { ...h, meta: { ...h.meta, name: d.hhName.trim() || h.meta.name, setup: typeof nextStep === 'number' ? { step: nextStep } : 'complete', updatedAt: Date.now() },
        profile: { ...h.profile, preferredName: d.name.trim(), age: num(d.age), homecoming: d.date, condition: d.condition, movement: d.movement, assistWith: d.assist, equipment: eq },
        planning: { ...h.planning, residence: d.residence, structural: d.structural } };
      if (patchPlan) {
        const house = houseOf({ ...next, plan: patchPlan.plan });
        next = { ...next, plan: patchPlan.plan, layout: baselineLayout(house), structural: defaultStructural(), routeId: patchPlan.routeId, past: [], future: [] };
      }
      if (step >= 5 || nextStep === 'complete') {
        next = { ...next, caregivers: d.helpers.map((x, i): Caregiver => ({ id: x.id, name: x.name, relation: x.relation, age: 0, maxAssist: x.maxAssist, windows: [{ start: x.start, end: x.end }], note: '', color: ['#527568', '#C86C4F', '#E6B968', '#8B7355'][i % 4] })) };
      }
      return { households: { ...s.households, [hid!]: next } };
    });
    st.selectHousehold(hid);
    return hid;
  };

  const next = () => {
    setErr(null); setQuickMissing([]);
    if (step === 1 && !d.name.trim()) { setErr(t('wiz.nameReq')); return; }
    if (step === 3) {
      if (d.mode === 'quick') {
        const q: QuickRouteInput = { journey: d.q.journey, startName: d.q.startName, endName: d.q.endName, passageLength: num(d.q.len), passageWidth: num(d.q.wid), startDoorWidth: num(d.q.sd), endDoorWidth: num(d.q.ed), turn: d.q.turn, furniture: [] };
        const r = quickRoutePlan(q);
        if (!r.ok) { setErr(r.reason); setQuickMissing(r.missing); return; }
        const rid = r.plan.routes[0].id; set('routes', [rid]); set('primary', rid);
        commit(4, { plan: r.plan, routeId: rid }); setStep(4); return;
      }
      const ids = tplPlan.routes.map((r) => r.id);
      set('routes', ids); set('primary', ids[0]);
      commit(4, { plan: tplPlan, routeId: ids[0] }); setStep(4); return;
    }
    if (step === 4) {
      const hid = id!;
      useApp.setState((s) => {
        const h = s.households[hid]; if (!h) return s;
        let plan = h.plan;
        for (const r of h.plan.routes) if (!d.routes.includes(r.id) && plan.routes.length > 1) { const e = removeRoute(plan, r.id); if (e.ok) plan = e.plan; }
        return { households: { ...s.households, [hid]: { ...h, plan, routeId: plan.routes.some((r) => r.id === d.primary) ? d.primary : plan.routes[0].id } } };
      });
    }
    if (step < TOTAL) { commit(step + 1); setStep(step + 1); }
  };
  const finish = () => { const hid = commit('complete'); const st = useApp.getState(); st.selectHousehold(hid); st.enter(); router.push('/workspace'); };
  const later = () => { commit(step); useApp.getState().enter(); router.push('/start'); };

  const plan = id ? undefined : tplPlan;
  void plan;
  const live = useApp((s) => (id ? s.households[id] : null));
  const stepTitle = t(`wiz.s${step}`);

  return (
    <div className="wiz">
      <header className="wiz-bar">
        <h1 className="h2">{t('wiz.title')}</h1>
        <div className="wiz-prog" role="progressbar" aria-valuemin={1} aria-valuemax={TOTAL} aria-valuenow={step} aria-label={t('wiz.step', { n: step, total: TOTAL })}>
          {Array.from({ length: TOTAL }, (_, i) => <i key={i} data-on={i < step} />)}
        </div>
        <span className="small muted num">{t('wiz.step', { n: step, total: TOTAL })}</span>
      </header>

      <section className="wiz-body" aria-labelledby="wiz-h">
        <h2 className="h1" id="wiz-h" tabIndex={-1} style={{ fontSize: 'clamp(1.8rem, 2vw + 1rem, 2.6rem)' }}>{stepTitle}</h2>

        {step === 1 && <>
          <label className="field">{t('wiz.name')}<input type="text" value={d.name} onChange={(e) => set('name', e.target.value)} aria-describedby="n-h" autoComplete="off" data-testid="wiz-name" /><small id="n-h" className="faint">{t('wiz.nameHint')}</small></label>
          <details className="wiz-more">
            <summary>{t('v7.wiz.more')}</summary>
            <div className="wiz-more-body">
          <div className="wiz-two">
            <label className="field">{t('wiz.age')}<input type="number" min={0} max={120} value={d.age} onChange={(e) => set('age', e.target.value)} /></label>
            <label className="field">{t('wiz.date')}<input type="date" value={d.date} onChange={(e) => set('date', e.target.value)} /></label>
          </div>
          <label className="field">{t('wiz.condition')}
            <select value={d.condition} onChange={(e) => set('condition', e.target.value as Condition)}>{CONDITIONS.map(([v, en, fl]) => <option key={v} value={v}>{fil ? fl : en}</option>)}</select>
            <small className="faint">{t('wiz.conditionHint')}</small></label>
          <label className="field">{t('wiz.hhName')}<input type="text" value={d.hhName} placeholder={d.name ? `${d.name}’s household` : ''} onChange={(e) => set('hhName', e.target.value)} /></label>
            </div>
          </details>
        </>}

        {step === 2 && <>
          <fieldset><legend>{t('wiz.moveQ')}</legend>
            <MobilitySelector value={mobilityKeyOf(d.movement, d.eqType)} legend={t('wiz.moveQ')} onChange={(k) => { const m = mobilityPatch(k, d.movement, d.eqType); if (m) setD((x) => ({ ...x, movement: m.movement, eqType: m.equipment })); }} />
          </fieldset>
          {d.eqType === 'wheelchair'
            ? <fieldset><legend>{t('wiz.equipQ')}</legend>
              <p className="small muted">{t('wiz.equipNote')}</p>
              <WheelchairDimensions width={num(d.width)} length={num(d.length)}
                labels={{ front: t('v4.pf.front'), side: t('v4.pf.side'), widthName: t('wiz.width'), lengthName: t('wiz.length'), notToScale: t('v4.pf.nts'), unknown: '?', frontDesc: (v) => t('v4.pf.frontDesc', { v }), sideDesc: (v) => t('v4.pf.sideDesc', { v }) }}
                widthInput={<label className="field">{t('wiz.width')}<input type="number" inputMode="decimal" min={0} value={d.width} onChange={(e) => set('width', e.target.value)} data-testid="wiz-width" /></label>}
                lengthInput={<label className="field">{t('wiz.length')}<input type="number" inputMode="decimal" min={0} value={d.length} onChange={(e) => set('length', e.target.value)} data-testid="wiz-length" /></label>} />
            </fieldset>
            : (d.eqType !== 'none' && d.eqType !== 'unsure') && <p className="small muted">{t('wiz.equipWheelchairOnly')}</p>}
          <fieldset><legend>{t('wiz.assistQ')}</legend><div className="wiz-opts">
            {ASSIST.map((a) => <label key={a} className="wiz-opt"><input type="checkbox" checked={d.assist.includes(a)} onChange={(e) => set('assist', e.target.checked ? [...d.assist, a] : d.assist.filter((x) => x !== a))} /><span>{L(ASSIST_LABEL[a])}</span></label>)}
          </div></fieldset>
        </>}

        {step === 3 && <>
          <div className="seg" role="group" aria-label={t('wiz.homeQ')}>
            <button aria-pressed={d.mode === 'template'} onClick={() => set('mode', 'template')} data-testid="mode-template">{t('wiz.tpl')}</button>
            <button aria-pressed={d.mode === 'quick'} onClick={() => set('mode', 'quick')} data-testid="mode-quick">{t('wiz.quick')}</button>
          </div>
          {d.mode === 'template' ? (
            <div className="wiz-tpl">{TEMPLATES.map((x) => (
              <button key={x.id} aria-pressed={d.tpl === x.id} onClick={() => set('tpl', x.id)} data-testid={`tpl-${x.id}`}>
                <PlanMini house={houseOf({ plan: templatePlan(x.id) } as Household)} label={x.name} /><b>{x.name}</b><small>{x.blurb} ({x.area})</small>
              </button>))}
            </div>
          ) : (
            <div className="wiz-body">
              <p className="small muted">{t('wiz.quickNote')}</p>
              <label className="field">{t('wiz.journeysQ')}
                <select value={d.q.journey} onChange={(e) => { const j = QUICK_JOURNEYS.find((x) => x.id === e.target.value)!; set('q', { ...d.q, journey: j.id, startName: j.from, endName: j.to }); }}>{QUICK_JOURNEYS.map((j) => <option key={j.id} value={j.id}>{j.label}</option>)}</select></label>
              <div className="wiz-two">
                <label className="field">{t('wiz.helperName')} (start)<input type="text" value={d.q.startName} onChange={(e) => set('q', { ...d.q, startName: e.target.value })} /></label>
                <label className="field">{t('wiz.helperName')} (destination)<input type="text" value={d.q.endName} onChange={(e) => set('q', { ...d.q, endName: e.target.value })} /></label>
                <label className="field">{t('wiz.passageLen')}<input type="number" inputMode="decimal" value={d.q.len} aria-invalid={quickMissing.includes('passageLength')} onChange={(e) => set('q', { ...d.q, len: e.target.value })} /></label>
                <label className="field">{t('wiz.passageWid')}<input type="number" inputMode="decimal" value={d.q.wid} aria-invalid={quickMissing.includes('passageWidth')} onChange={(e) => set('q', { ...d.q, wid: e.target.value })} /></label>
                <label className="field">{t('wiz.startDoor')}<input type="number" inputMode="decimal" value={d.q.sd} aria-invalid={quickMissing.includes('startDoorWidth')} onChange={(e) => set('q', { ...d.q, sd: e.target.value })} /></label>
                <label className="field">{t('wiz.endDoor')}<input type="number" inputMode="decimal" value={d.q.ed} aria-invalid={quickMissing.includes('endDoorWidth')} onChange={(e) => set('q', { ...d.q, ed: e.target.value })} /></label>
              </div>
              <label className="wiz-opt"><input type="checkbox" checked={d.q.turn} onChange={(e) => set('q', { ...d.q, turn: e.target.checked })} /><span>{t('wiz.turn')}</span></label>
              <p className="callout info small"><strong>{t('wiz.partial')}</strong></p>
              {quickMissing.length > 0 && <p className="small muted">{t('common.needMeasurement')} <button className="btn link sm" onClick={() => { const a = useApp.getState(); const hid = id ?? commit(3); a.addTeamQuestion(`Please help us measure: ${quickMissing.join(', ')}`); void hid; }}>{t('common.askTeam')}</button></p>}
            </div>
          )}
          <fieldset><legend>{t('wiz.residence')}</legend><div className="wiz-opts" role="radiogroup">
            {RES.map(([v, en, fl]) => <label key={v} className="wiz-opt"><input type="radio" name="res" checked={d.residence === v} onChange={() => set('residence', v)} /><span>{fil ? fl : en}</span></label>)}
          </div></fieldset>
          <fieldset><legend>{t('wiz.structural')}</legend><div className="wiz-opts" role="radiogroup">
            {STRUCT.map(([v, en, fl]) => <label key={v} className="wiz-opt"><input type="radio" name="st" checked={d.structural === v} onChange={() => set('structural', v)} /><span>{fil ? fl : en}</span></label>)}
          </div></fieldset>
        </>}

        {step === 4 && live && <>
          <p className="muted">{t('wiz.journeysNote')}</p>
          <div className="wiz-opts">
            {live.plan.routes.map((r) => (
              <div key={r.id} className="wiz-opt row sp" style={{ alignItems: 'center' }}>
                <label className="row" style={{ gap: '.6rem', flexWrap: 'nowrap' }}>
                  <input type="checkbox" checked={d.routes.includes(r.id)} disabled={live.plan.routes.length === 1} onChange={(e) => { const rs = e.target.checked ? [...d.routes, r.id] : d.routes.filter((x) => x !== r.id); set('routes', rs); if (!rs.includes(d.primary)) set('primary', rs[0] ?? ''); }} />
                  <span><b>{r.label}</b><small>{r.blurb}</small></span>
                </label>
                <label className="row small" style={{ gap: '.4rem' }}><input type="radio" name="primary" checked={d.primary === r.id} disabled={!d.routes.includes(r.id)} onChange={() => set('primary', r.id)} />{t('wiz.primary')}</label>
              </div>))}
          </div>
        </>}

        {step === 5 && <>
          <p className="muted">{t('wiz.helpersNote')}</p>
          {d.helpers.length === 0 && <p className="small faint">{t('wiz.helperNone')}</p>}
          {d.helpers.map((h, i) => (
            <div key={h.id} className="wiz-helper">
              <label className="field">{t('wiz.helperName')}<input type="text" value={h.name} onChange={(e) => set('helpers', d.helpers.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} /></label>
              <label className="field">{t('wiz.helperRel')}<input type="text" value={h.relation} onChange={(e) => set('helpers', d.helpers.map((x, j) => (j === i ? { ...x, relation: e.target.value } : x)))} /></label>
              <label className="field">{t('wiz.from')}<input type="time" value={hhmm(h.start)} onChange={(e) => set('helpers', d.helpers.map((x, j) => (j === i ? { ...x, start: mins(e.target.value) } : x)))} /></label>
              <label className="field">{t('wiz.to')}<input type="time" value={hhmm(h.end)} onChange={(e) => set('helpers', d.helpers.map((x, j) => (j === i ? { ...x, end: mins(e.target.value) } : x)))} /></label>
              <button className="btn quiet sm" onClick={() => set('helpers', d.helpers.filter((_, j) => j !== i))}>{t('common.remove')}</button>
            </div>))}
          <div className="row"><button className="btn quiet" onClick={() => set('helpers', [...d.helpers, { id: newId('c'), name: '', relation: '', maxAssist: 'standby', start: 8 * 60, end: 18 * 60 }])} data-testid="add-helper">{t('wiz.addHelper')}</button></div>
        </>}

        {step === 6 && live && <>
          <p className="muted">{t('wiz.reviewNote')}</p>
          <dl className="wiz-sum">
            <dt>{t('wiz.hhName')}</dt><dd>{live.meta.name}</dd>
            <dt>{t('wiz.s1')}</dt><dd>{d.name}{d.age ? `, ${d.age}` : ''}</dd>
            <dt>{t('wiz.moveQ')}</dt><dd>{fil ? MOVE_FIL[d.movement] : MOVE_LABEL[d.movement]}{d.eqType === 'wheelchair' ? ` · ${d.width || '?'} × ${d.length || '?'} cm` : ''}</dd>
            <dt>{t('wiz.s3')}</dt><dd>{live.plan.partial ? t('wiz.partial') : `${live.plan.rooms.length} rooms`}</dd>
            <dt>{t('wiz.s4')}</dt><dd>{live.plan.routes.map((r) => r.label).join(', ')}</dd>
            <dt>{t('wiz.s5')}</dt><dd>{d.helpers.filter((h) => h.name.trim()).map((h) => h.name).join(', ') || t('wiz.helperNone')}</dd>
          </dl>
          <div style={{ maxWidth: 420 }}><PlanMini house={houseOf(live)} layout={live.layout} label={live.meta.name} /></div>
          <p className="small muted">{t('wiz.changeLater')} {t('common.fictional')}</p>
        </>}

        {err && <p className="wiz-err" role="alert">{err}</p>}
      </section>

      <nav className="wiz-nav" aria-label={t('wiz.title')}>
        {step > 1 && <button className="btn quiet" onClick={() => { setErr(null); setStep(step - 1); }}>{t('common.back')}</button>}
        {step < TOTAL ? <button className="btn" onClick={next} data-testid="wiz-next">{t('common.continue')}</button> : <button className="btn" onClick={finish} data-testid="wiz-begin">{t('wiz.begin')}</button>}
        {step === 5 && <button className="btn link" onClick={() => { set('helpers', []); commit(6); setStep(6); }}>{t('wiz.skipHelp')}</button>}
        {step > 1 && <button className="btn link" onClick={later} data-testid="wiz-later">{t('wiz.saveLater')}</button>}
      </nav>
    </div>
  );
}

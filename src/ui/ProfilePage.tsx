'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useApp, useHousehold } from '@/store/app';
import { useT, type T } from '@/i18n';
import { budgetAmount, type Condition, type StairsPlan } from '@/store/model';
import { summarize } from '@/domain/profile';
import { MobilityIllustration, ActivityIllustration, NEED_KEYS, type MobilityKey } from '@/ui/diagrams';
import { EquipmentEditor, EquipmentNote } from './profile/Equipment';
import { MobilitySelector } from './profile/MobilitySelector';
import { AssistanceSelector } from './profile/AssistanceSelector';
import { mobilityKeyOf, mobilityPatch, stepsFor, NEED_AREA } from './profile/mapping';
import './profile.css';

const CONDITIONS: Condition[] = ['unspecified', 'stroke', 'fracture', 'post-surgical', 'long-term', 'other'];
const STAIRS: StairsPlan[] = ['permitted', 'assist', 'restricted', 'unknown'];

function Row({ t, edit, n, label, children, icon }: { t: T; edit: (n: number) => void; n: number; label: string; children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="kal-row">
      <div className="kal-ico" aria-hidden="true">{icon}</div>
      <div className="kal-val"><h2 className="small muted">{label}</h2>{children}</div>
      <button type="button" className="btn quiet sm" onClick={() => edit(n)} aria-label={t('v4.pf.editWhat', { what: label })} data-testid={`pf-edit-${n}`}>{t('v4.pf.edit')}</button>
    </div>
  );
}

export function ProfilePage() {
  const h = useHousehold((x) => x);
  // Keyed by household so switching households resets the flow and never leaks one person's step into another.
  return <ProfileBody key={h.meta.id} />;
}

function ProfileBody() {
  const t = useT();
  const h = useHousehold((x) => x);
  const { updateProfile, setEquipment, addTeamQuestion, removeTeamQuestion } = useApp.getState();
  const p = h.profile;
  const key = mobilityKeyOf(p.movement, p.equipment.type);
  // New or incomplete profile (no name or nothing chosen) opens the guided flow; everything else opens the summary.
  const [at, setAt] = useState<number | null>(() => (!p.preferredName.trim() && key == null ? 1 : null));
  const [single, setSingle] = useState(false);          // true while editing one group from the summary
  const [q, setQ] = useState('');
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (at != null) head.current?.focus(); }, [at]);

  const name = p.preferredName.trim() || t('v4.pf.them');
  const steps = stepsFor(key);
  const demoClock = p.homecoming.startsWith('simulated:');
  const hh = String(Math.floor(p.homecomingMinute / 60)).padStart(2, '0'), mm = String(p.homecomingMinute % 60).padStart(2, '0');
  const pick = (k: MobilityKey) => { const m = mobilityPatch(k, p.movement, p.equipment.type); if (m) { updateProfile({ movement: m.movement }); setEquipment({ type: m.equipment }); } };
  const edit = (n: number) => { setSingle(true); setAt(n); };
  const go = (n: number) => { const i = steps.indexOf(at ?? 1); const to = steps[i + n]; if (to == null) { setAt(null); setSingle(false); } else setAt(to); };

  if (at != null) {
    const i = steps.indexOf(at) + 1;
    const title = t(`v4.pf.s${at}`, { name });
    const optional = at === 4 || at === 5 || at === 3;
    return (
      <div className="wrap kal" data-testid="profile-page">
        <section className="kal-step" aria-labelledby="kal-h">
          {!single && (
            <p className="small muted kal-prog" data-testid="pf-step">
              <span aria-hidden="true">{steps.map((s) => <i key={s} data-on={s <= at} />)}</span>
              {t('v4.pf.step', { n: i, total: steps.length })}
            </p>
          )}
          <h1 className="h1" id="kal-h" tabIndex={-1} ref={head}>{title}</h1>
          {at === 2 && <p className="muted">{t('v4.pf.s2h')}</p>}
          {at === 4 && <p className="muted">{t('v4.pf.s4h')}</p>}

          {at === 1 && (
            <div className="kal-body">
              <label className="field">{t('profile.name')}
                <input type="text" value={p.preferredName} onChange={(e) => updateProfile({ preferredName: e.target.value })} autoComplete="off" data-testid="pf-name" />
              </label>
              <div className="two">
                <label className="field">{t('profile.age')}
                  <input type="number" min={0} max={120} value={p.age ?? ''} onChange={(e) => { const n = e.target.value === '' ? null : Math.max(0, Math.min(120, Math.round(Number(e.target.value)))); updateProfile({ age: Number.isNaN(n) ? null : n }); }} />
                </label>
                <label className="field">{t('profile.homecoming')}
                  <input type="date" value={demoClock ? '' : p.homecoming} onChange={(e) => updateProfile({ homecoming: e.target.value })} />
                </label>
              </div>
              <label className="field kal-time">{t('profile.homecomingTime')}
                <input type="time" value={`${hh}:${mm}`} onChange={(e) => { const [a, c] = e.target.value.split(':').map(Number); if (!Number.isNaN(a)) updateProfile({ homecomingMinute: a * 60 + (c || 0) }); }} />
              </label>
              {demoClock && <p className="small muted">{t('profile.simulated')}</p>}
            </div>
          )}

          {at === 2 && <div className="kal-body"><MobilitySelector value={key} onChange={pick} legend={t('v4.pf.s2', { name })} /><EquipmentNote /></div>}
          {at === 3 && <EquipmentEditor />}
          {at === 4 && (
            <div className="kal-body">
              <AssistanceSelector value={p.assistWith} other={p.assistOther} onChange={(v) => updateProfile({ assistWith: v })} onOther={(s) => updateProfile({ assistOther: s })} legend={t('v4.pf.s4', { name })} />
            </div>
          )}
          {at === 5 && (
            <div className="kal-body">
              <p className="small muted">{t('v4.pf.optional')}. {t('v4.pf.ctx')}</p>
              <div className="two">
                <label className="field">{t('v4.pf.diag')}
                  <select value={p.condition} onChange={(e) => updateProfile({ condition: e.target.value as Condition })}>
                    {CONDITIONS.map((o) => <option key={o} value={o}>{t(`profile.cond.${o}`)}</option>)}
                  </select>
                </label>
                <label className="field">{t('profile.stairs')}
                  <select value={p.stairs} onChange={(e) => updateProfile({ stairs: e.target.value as StairsPlan })}>
                    {STAIRS.map((o) => <option key={o} value={o}>{t(`profile.st.${o}`)}</option>)}
                  </select>
                </label>
              </div>
              {(p.condition === 'other' || p.conditionNote) && <label className="field">{t('profile.conditionText')}<input type="text" value={p.conditionNote} onChange={(e) => updateProfile({ conditionNote: e.target.value })} /></label>}
              <label className="field">{t('profile.circumstances')}<textarea value={p.circumstances} onChange={(e) => updateProfile({ circumstances: e.target.value })} /></label>
              <label className="field">{t('profile.instructions')}<textarea value={p.professionalInstructions} onChange={(e) => updateProfile({ professionalInstructions: e.target.value })} /></label>
              <label className="field">{t('profile.restrictions')}<textarea value={p.restrictions} onChange={(e) => updateProfile({ restrictions: e.target.value })} /></label>
              <label className="field">{t('profile.familyNotes')}<textarea value={p.familyNotes} onChange={(e) => updateProfile({ familyNotes: e.target.value })} /></label>
            </div>
          )}

          <nav className="kal-nav" aria-label={title}>
            {single
              ? <button type="button" className="btn" onClick={() => { setAt(null); setSingle(false); }} data-testid="pf-done">{t('v4.pf.done')}</button>
              : <>
                {i > 1 && <button type="button" className="btn quiet" onClick={() => go(-1)}>{t('v4.pf.back')}</button>}
                <button type="button" className="btn" onClick={() => go(1)} data-testid="pf-next">{i === steps.length ? t('v4.pf.finish') : t('v4.pf.next')}</button>
                {optional && i < steps.length && <button type="button" className="btn link" onClick={() => go(1)}>{t('v4.pf.skip')}</button>}
              </>}
          </nav>
        </section>
      </div>
    );
  }

  // ---- Summary ----
  const sum = summarize(p, h.planning);
  const b = budgetAmount(h.planning);
  const money = (n: number) => `₱${n.toLocaleString('en-PH')}`;
  const w = p.equipment.width, l = p.equipment.length;
  const dims = `${w ?? '?'} × ${l ?? '?'} cm`;
  const helps = p.assistWith.map((a) => (a === 'other' && p.assistOther.trim() ? p.assistOther.trim() : t(`profile.as.${a}`)));
  const helpKeys = NEED_KEYS.filter((k) => p.assistWith.includes(NEED_AREA[k]));
  const notes = [p.conditionNote.trim() || (p.condition !== 'unspecified' ? t(`profile.cond.${p.condition}`) : ''), p.circumstances.trim(), p.professionalInstructions.trim(), p.restrictions.trim(), p.familyNotes.trim()].filter(Boolean);
  const when = p.homecoming && !demoClock ? new Date(p.homecoming + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : demoClock ? t('v4.pf.sum.sim') : t('v4.pf.sum.noDate');

  return (
    <div className="wrap kal" data-testid="profile-page">
      <header>
        <h1 className="h1">{t('profile.title')}{p.preferredName.trim() ? `: ${p.preferredName.trim()}` : ''}</h1>
      </header>

      <div className="kal-sum" data-testid="profile-summary">
        <Row t={t} edit={edit} n={1} label={t('v4.pf.sum.person')}>
          <p className="kal-big">{p.preferredName.trim() || t('v4.pf.sum.noName')}{p.age != null ? <span className="muted">, {t('v4.pf.sum.age', { n: p.age })}</span> : null}</p>
          <p>{when}</p>
        </Row>
        <Row t={t} edit={edit} n={2} label={t('v4.pf.sum.moves')} icon={key ? <MobilityIllustration kind={key} size={64} /> : null}>
          <p className="kal-big">{key ? t(`v4.pf.mv.${key}`) : t('v4.pf.mv.none')}</p>
        </Row>
        {p.equipment.type === 'wheelchair' && (
          <Row t={t} edit={edit} n={3} label={t('v4.pf.sum.chair')}>
            <p className="kal-big num">{dims}</p>
            <p className="small"><span className={`pf-tag ${sum.equipment.status}`}>{t(`v4.pf.chip.${sum.equipment.status === 'template' ? 'template' : sum.equipment.status}`)}</span></p>
          </Row>
        )}
        <Row t={t} edit={edit} n={4} label={t('v4.pf.sum.help')}>
          {helpKeys.length > 0 && <span className="kal-mini" aria-hidden="true">{helpKeys.map((k) => <ActivityIllustration key={k} kind={k} size={44} />)}</span>}
          <p>{helps.length ? helps.join(', ') : t('v4.pf.sum.noHelp')}</p>
        </Row>
        <Row t={t} edit={edit} n={5} label={t('v4.pf.sum.notes')}>
          <p className="kal-notes">{notes.length ? notes.join(' · ') : t('v4.pf.sum.noNotes')}</p>
        </Row>
      </div>

      <dl className="kv sum kal-facts">
        <dt>{t('v4.pf.sum.home')}</dt>
        <dd>{b == null ? t('profile.sum.budgetNone') : t('profile.sum.budget', { amount: money(b) })} · {t(`profile.res.${h.planning.residence}`)} · {t(`profile.str.${h.planning.structural}`)}</dd>
        <dt>{t('v4.pf.sum.unknown')}</dt>
        <dd>{sum.gaps.length ? sum.gaps.map((g) => t(`profile.gap.${g}`)).join(' · ') : t('profile.sum.allKnown')}</dd>
      </dl>

      <details className="kal-q">
        <summary>{t('v4.pf.q')} <span className="muted">({t('v4.pf.qn', { n: p.teamQuestions.length })})</span></summary>
        <div className="kal-body">
          {p.teamQuestions.length === 0 ? <p className="small muted">{t('profile.q.empty')}</p> : (
            <ul className="list tight qlist" data-testid="team-questions">
              {p.teamQuestions.map((x) => <li key={x.id}><span>{x.text}</span><button type="button" className="btn link sm" onClick={() => removeTeamQuestion(x.id)}>{t('common.remove')}</button></li>)}
            </ul>
          )}
          <form className="row" onSubmit={(e) => { e.preventDefault(); addTeamQuestion(q); setQ(''); }} style={{ alignItems: 'flex-end' }}>
            <label className="field" style={{ flex: 1, minWidth: '14rem' }}>{t('profile.q.new')}<input type="text" value={q} onChange={(e) => setQ(e.target.value)} /></label>
            <button className="btn sm" type="submit" disabled={!q.trim()}>{t('common.add')}</button>
          </form>
        </div>
      </details>

      <p className="small faint">{t('profile.disclaimer')} <Link className="btn link sm" href="/instructions">{t('profile.instrLink')}</Link></p>
    </div>
  );
}

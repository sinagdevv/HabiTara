'use client';
import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '@/store/app';
import { DEMO_IDS } from '@/store/model';
import { usePrefs, DEFAULT_PREFS } from '@/store/prefs';
import { demoAlaga } from '@/domain/alaga-seed';
import { useUi } from '@/store/ui';
import { useT } from '@/i18n';
import { Icon } from '../Icon';

export function Block({ id, title, children, note }: { id: string; title: string; children: ReactNode; note?: string }) {
  return (
    <section className="cols-2 set-block" aria-labelledby={id} style={{ borderTop: '1px solid var(--line)', paddingTop: '1.6rem' }}>
      <div><h2 id={id} className="h2" style={{ fontSize: '1.55rem' }}>{title}</h2>{note && <p className="small muted" style={{ marginTop: '.4rem', maxWidth: '26ch' }}>{note}</p>}</div>
      <div className="stack-l">{children}</div>
    </section>
  );
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

export function LanguageBlock() {
  const t = useT(), p = usePrefs(), set = usePrefs.getState().set;
  return (
    <Block id="s-lang" title={t('set.lang.title')} note={t('set.lang.note')}>
      <div className="field" role="radiogroup" aria-label={t('set.lang.label')}>
        <span>{t('set.lang.label')}</span>
        <div className="seg" style={{ justifySelf: 'start' }}>
          <button role="radio" aria-checked={p.lang === 'en'} onClick={() => set({ lang: 'en' })} data-testid="lang-en" lang="en">English</button>
          <button role="radio" aria-checked={p.lang === 'fil'} onClick={() => set({ lang: 'fil' })} data-testid="lang-fil" lang="fil">Filipino</button>
        </div>
      </div>
      <label className="check"><input type="checkbox" checked={p.lite} onChange={(e) => set({ lite: e.target.checked })} data-testid="gaan-toggle" /><span>{t('set.gaan')}<small>{t('set.gaan.note')}</small></span></label>
    </Block>
  );
}

export function HouseholdsBlock() {
  const t = useT(), router = useRouter(), ui = useUi();
  const households = useApp((s) => s.households), order = useApp((s) => s.order), active = useApp((s) => s.active);
  const [editing, setEditing] = useState<string | null>(null), [draft, setDraft] = useState('');
  const st = useApp.getState();
  const kind = (id: string) => (households[id].meta.kind === 'demo' ? t('set.hh.demo') : households[id].meta.kind === 'quick' ? t('set.hh.quick') : t('set.hh.custom'));
  return (
    <Block id="s-hh" title={t('set.hh.title')} note={t('set.hh.note')}>
      <ul className="stack">
        {order.filter((id) => households[id]).map((id) => {
          const h = households[id], isDemo = h.meta.kind === 'demo';
          const label = isDemo ? t(`demo.${id}.name`) : h.meta.name;
          return (
            <li key={id} className="row sp" data-testid={`hh-${id}`} style={{ borderBottom: '1px solid var(--line)', paddingBottom: '.6rem', alignItems: 'flex-start' }}>
              <div style={{ minWidth: 0 }}>
                {editing === id && !isDemo ? (
                  <form className="row" onSubmit={(e) => { e.preventDefault(); st.renameHousehold(id, draft); setEditing(null); }}>
                    <input type="text" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={t('set.hh.rename')} autoFocus style={{ maxWidth: '16rem' }} />
                    <button className="btn sm" type="submit">{t('common.save')}</button><button className="btn quiet sm" type="button" onClick={() => setEditing(null)}>{t('common.cancel')}</button>
                  </form>
                ) : <b style={{ overflowWrap: 'anywhere' }}>{label}</b>}
                <div className="small muted">{kind(id)}{h.profile.preferredName ? ` · ${h.profile.preferredName}` : ''}{active === id ? ` · ${t('set.hh.active')}` : ''}</div>
              </div>
              <div className="row" style={{ gap: '.3rem' }}>
                {active !== id && <button className="btn quiet sm" onClick={() => st.selectHousehold(id)}>{t('set.hh.open')}</button>}
                {!isDemo && <button className="btn quiet sm" onClick={() => { setDraft(h.meta.name); setEditing(id); }}>{t('set.hh.rename')}</button>}
                <button className="btn quiet sm" onClick={() => { st.duplicateHousehold(id); st.say(t('set.hh.copied')); }}>{t('set.hh.duplicate')}</button>
                {!isDemo && <button className="btn quiet sm" data-testid={`delete-${id}`} onClick={() => ui.ask({ title: t('set.hh.delTitle', { name: h.meta.name }), body: `<p>${esc(t('set.hh.delBody'))}</p>`, action: t('set.hh.delDo'), run: () => st.deleteHousehold(id) })}>{t('set.hh.delete')}</button>}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="row"><button className="btn quiet" onClick={() => router.push('/start/new')}>{t('set.hh.create')}</button></div>
    </Block>
  );
}

/** Demo mode: three fictional households, resettable without ever touching custom households or preferences. */
export function DemoBlock() {
  const t = useT(), ui = useUi(), router = useRouter();
  const active = useApp((s) => s.active), role = useApp((s) => s.role);
  const [sel, setSel] = useState<(typeof DEMO_IDS)[number]>(((DEMO_IDS as string[]).includes(active) ? active : 'reyes') as (typeof DEMO_IDS)[number]);
  const st = useApp.getState();
  const isDemoActive = (DEMO_IDS as string[]).includes(active);
  const restore = () => ui.ask({ title: t('set.demo.restoreTitle', { name: t(`demo.${sel}.name`) }), body: `<p>${esc(t('set.demo.restoreBody'))}</p>`, action: t('set.demo.restore'), run: () => { st.resetDemo(sel); st.say(t('set.demo.done')); } });
  const resetAll = () => ui.ask({ title: t('set.demo.resetAll') + '?', body: `<p>${esc(t('set.demo.resetAllBody'))}</p>`, action: t('set.demo.resetAll'), run: () => { st.resetAllDemos(); st.resetTutorial(); st.say(t('set.demo.done')); } });
  const live = () => ui.ask({ title: t('set.demo.live') + '?', body: `<p>${esc(t('set.demo.liveNote'))}</p>`, action: t('set.demo.live'),
    run: () => { st.resetDemo('reyes'); st.selectHousehold('reyes'); st.resetTutorial(); st.setRole('family'); useUi.getState().setCompare(false); useUi.getState().stopPlay(); usePrefs.getState().setReplay(true); useUi.getState().setIntro('playing'); } });
  return (
    <Block id="s-demo" title={t('set.demo.title')} note={t('set.demo.note')}>
      <div className="field" role="radiogroup" aria-label={t('set.demo.pick')}>
        <span>{t('set.demo.pick')}</span>
        <div className="seg" style={{ justifySelf: 'start', flexWrap: 'wrap' }}>
          {DEMO_IDS.map((k) => <button key={k} role="radio" aria-checked={sel === k} onClick={() => setSel(k)} data-testid={`demo-pick-${k}`}>{t(`demo.${k}.name`)}</button>)}
        </div>
      </div>
      <div className="row">
        <button className="btn" onClick={() => { st.selectHousehold(sel); st.startTutorial(sel as 'reyes'); useUi.getState().setTour(true); }} data-testid="start-demo">{t('set.demo.start')}</button>
        <button className="btn quiet" onClick={() => st.selectHousehold(sel)} data-testid="enable-demo">{t('set.demo.switch')}</button>
        <Link className="btn quiet" href="/start">{t('hh.all')}</Link>
      </div>
      <div className="callout">
        <strong>{t('v5.pr.title')}</strong>
        <p className="small muted">{t('v5.pr.note')}</p>
        <button className="btn" style={{ marginTop: '.6rem' }} onClick={() => { useUi.getState().setPresenting(true); router.push('/'); }} data-testid="present-start"><Icon name="play" size={16} />{t('v5.pr.start')}</button>
      </div>
      <div className="callout info">
        <strong>{t('set.demo.live')}</strong>
        <p className="small muted">{t('set.demo.liveNote')}</p>
        <button className="btn" style={{ marginTop: '.6rem' }} onClick={live} data-testid="restart-live"><Icon name="retry" size={16} />{t('set.demo.live')}</button>
      </div>
      <div className="row" style={{ gap: '.4rem' }}>
        <button className="btn quiet" onClick={() => { if (isDemoActive) { st.resetDemo(active); st.say(t('set.demo.done')); } }} disabled={!isDemoActive} data-testid="restart-current">{t('set.demo.restartCurrent')}</button>
        <button className="btn quiet" onClick={restore} data-testid="restore-selected">{t('set.demo.restore')}</button>
        <button className="btn" onClick={resetAll} data-testid="reset-demo"><Icon name="retry" size={16} />{t('set.demo.resetAll')}</button>
        <button className="btn quiet" onClick={() => { usePrefs.getState().setReplay(true); useUi.getState().setIntro('playing'); }}><Icon name="play" size={16} />{t('set.demo.replay')}</button>
        <button className="btn quiet" onClick={() => { usePrefs.getState().set({ objectivesHidden: false }); usePrefs.getState().setReplay(true); useUi.getState().setIntro('playing'); st.say(t('v5.reset.guidedNote')); }} data-testid="restart-guided"><Icon name="tour" size={16} />{t('v5.reset.guided')}</button>
      </div>
      <p className="small muted measure" data-testid="reset-scope">{t('v5.reset.scope')}</p>
      {isDemoActive && (
        <div className="row" style={{ gap: '.4rem' }}>
          <button className="btn quiet sm" onClick={() => { st.resetPart('layout'); st.say(t('set.demo.done')); }}>Layout</button>
          <button className="btn quiet sm" onClick={() => { st.resetPart('journeys'); st.say(t('set.demo.done')); }}>Journeys</button>
          <button className="btn quiet sm" onClick={() => { st.resetPart('caregivers'); st.say(t('set.demo.done')); }}>Caregivers</button>
          <button className="btn quiet sm" onClick={() => { st.resetPart('review'); st.say(t('set.demo.done')); }}>Review</button>
          <button className="btn quiet sm" onClick={() => { st.resetPart('timeline'); st.resetTutorial(); st.say(t('set.demo.done')); }}>Timeline</button>
          <button className="btn quiet sm" onClick={() => { st.patch((h) => (h.meta.kind === 'demo' ? { ...h, alaga: demoAlaga(h.meta.id) } : h)); st.say(t('set.demo.done')); }} data-testid="reset-reminders">{t('v5.reset.reminders')}</button>
        </div>
      )}
      <p className="small muted measure">{t('set.demo.sim')} {role === 'family' ? '' : ''}</p>
      <div className="callout">
        <strong>{t('v5.reset.prefs')}</strong>
        <p className="small muted">{t('v5.reset.prefsBody')}</p>
        <button className="btn quiet" style={{ marginTop: '.6rem' }} data-testid="reset-prefs" onClick={() => ui.ask({ title: t('v5.reset.prefs') + '?', body: `<p>${esc(t('v5.reset.prefsBody'))}</p>`, action: t('v5.reset.prefs'),
          run: () => { const { introSeen } = usePrefs.getState(); usePrefs.getState().set({ ...DEFAULT_PREFS, introSeen }); st.say(t('set.demo.done')); } })}>{t('v5.reset.prefs')}</button>
      </div>
    </Block>
  );
}

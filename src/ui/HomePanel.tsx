'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useApp, useHousehold } from '@/store/app';
import { useUi } from '@/store/ui';
import { emit } from '@/store/events';
import { can } from '@/domain/permissions';
import { useT } from '@/i18n';
import type { LenUnit } from '@/domain/measureGuide';
import { Icon } from './Icon';
import { Disclaimer } from './kit';
import { Editor } from './home/Editor';
import { Templates } from './home/Templates';
import { QuickRoute } from './home/QuickRoute';
import { Guide } from './home/Guide';
import './home.css';

type Tab = 'edit' | 'template' | 'quick' | 'guide';
const TABS: Tab[] = ['edit', 'template', 'quick', 'guide'];

/** Tahanan: the home as the household describes it. The model on the stage is the main control; this panel is a compact selector and the ways in (template, one journey, measuring guide). */
export function HomePanel() {
  const t = useT(), ui = useUi();
  const [tab, setTab] = useState<Tab>('edit'), [unit, setUnit] = useState<LenUnit>('cm');
  const name = useHousehold((h) => h.profile.preferredName);
  const demo = useHousehold((h) => h.meta.kind === 'demo');
  const editable = can(useApp((s) => s.role), 'propose-structural');

  return (
    <>
      <div className="row sp hm-head">
        <h2 className="h2">{t('home.title')}{name ? <span className="faint">: {name}</span> : null}</h2>
        <div className="seg" role="group" aria-label={t('home.unit')}>
          {(['cm', 'm'] as const).map((u) => <button key={u} aria-pressed={unit === u} onClick={() => setUnit(u)}>{u}</button>)}
        </div>
      </div>
      <div className="hm-tabs" role="tablist" aria-label={t('home.title')}>
        {TABS.map((k) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t(`home.tab.${k}`)}</button>)}
      </div>
      <div role="tabpanel">
        {tab === 'edit' && <Editor unit={unit} />}
        {tab === 'template' && <Templates />}
        {tab === 'quick' && <QuickRoute unit={unit} />}
        {tab === 'guide' && <Guide />}
      </div>
      {tab === 'edit' && (
        <div className="row hm-foot" data-tour="history">
          <button className="btn sm" onClick={() => { ui.setCompare(true); emit('compare-opened'); }} data-tour="compare"><Icon name="compare" size={18} />{t('home.compare')}</button>
          <Link href="/rehearse" className="btn link sm">{t('nav.lakbay')}</Link>
          <button className={`btn quiet sm${demo ? ' demo' : ''}`} disabled={!editable}
            onClick={() => ui.ask({ title: t('home.restoreAsk'), body: `<p>${t('home.restoreBody')}</p>`, action: t('home.restore'), run: () => useApp.getState().restoreOriginal() })}>{t('home.restore')}</button>
        </div>
      )}
      <Disclaimer />
    </>
  );
}

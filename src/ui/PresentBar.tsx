'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApp } from '@/store/app';
import { DEMO_IDS } from '@/store/model';
import { useUi } from '@/store/ui';
import { useT } from '@/i18n';
import { Icon } from './Icon';

const STOPS = [
  { href: '/workspace', key: 'v5.nav.home' }, { href: '/rehearse', key: 'nav.lakbay' }, { href: '/plan', key: 'nav.ayos' },
  { href: '/day', key: 'nav.araw' }, { href: '/alaga', key: 'nav.alaga' }, { href: '/review', key: 'v5.nav.review' },
];

/** Presentation mode: one bar with the demonstration stops, household switch, restart and exit. Esc leaves. */
export function PresentBar() {
  const t = useT(), path = usePathname();
  const active = useApp((s) => s.active);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !useUi.getState().confirm) useUi.getState().setPresenting(false); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  const restart = () => useUi.getState().ask({ title: t('v5.pr.restart') + '?', body: `<p>${t('set.demo.restoreBody')}</p><p>${t('v5.reset.scope')}</p>`, action: t('v5.pr.restart'),
    run: () => { useUi.getState().stopPlay(); useApp.getState().resetDemo(active); } });
  return (
    <div className="present-bar" role="toolbar" aria-label={t('v5.pr.title')} data-testid="present-bar">
      <div className="pb-group" role="group" aria-label={t('hh.switch')}>
        {DEMO_IDS.map((id) => <button key={id} className="pb-btn" aria-pressed={active === id} onClick={() => useApp.getState().selectHousehold(id)}>{t(`demo.${id}.name`).replace(/\s*(family|pamilya)\s*/i, '')}</button>)}
      </div>
      <nav className="pb-group" aria-label={t('v5.pr.stops')}>
        {STOPS.map((s) => <Link key={s.href} href={s.href} className="pb-btn" aria-current={path === s.href ? 'page' : undefined}>{t(s.key)}</Link>)}
      </nav>
      <div className="pb-group">
        <button className="pb-btn" onClick={restart} disabled={!(DEMO_IDS as string[]).includes(active)} data-testid="present-restart"><Icon name="retry" size={16} />{t('v5.pr.restart')}</button>
        <button className="pb-btn pb-exit" onClick={() => useUi.getState().setPresenting(false)} data-testid="present-exit"><Icon name="x" size={16} />{t('v5.pr.exit')}</button>
      </div>
    </div>
  );
}

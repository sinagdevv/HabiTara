'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useApp } from '@/store/app';
import { usePrefs, reducedMotion } from '@/store/prefs';
import { useUi, type StageMode } from '@/store/ui';
import { useView } from '@/spatial/view';
import { PERSONAS, type Persona } from '@/domain/permissions';
import { useT, htmlLang } from '@/i18n';
import { detectWebGL } from '@/lib/webgl';
import { registerOffline } from '@/offline/register';
import { Icon } from './Icon';
import { Mark } from './brand/Mark';
import { Tour } from './Tour';
import { Dock } from './Dock';
import { Hero } from './Hero';
import { SheetHandle } from './SheetHandle';
import { OfflineBadge } from './OfflineBadge';
import { AlagaWatcher } from './alaga/AlagaWatcher';
import { PresentBar } from './PresentBar';
import './alaga/alaga.css';
import { audio, type Sfx } from '@/audio/AudioManager';
import { useHousehold } from '@/store/app';

// The 3D stage (Three.js) is only loaded when it is used. Gaan (lightweight mode) and browsers without WebGL never download it.
const Stage = dynamic(() => import('./Stage').then((m) => m.Stage), { ssr: false });
const LiteStage = dynamic(() => import('./LiteStage').then((m) => m.LiteStage), { ssr: false });

interface NavItem { href: string; key: string; icon: string }
/** The five primary destinations. Each owns one or two pages; the pages keep their own URLs and show their (Filipino) names as section tabs. */
interface Group extends NavItem { id: string; paths: string[]; tabs?: { href: string; key: string }[] }
const GROUPS: Group[] = [
  { id: 'home', href: '/workspace', key: 'v5.nav.home', icon: 'overview', paths: ['/workspace', '/profile', '/home', '/plan', '/plan/assistance'] },
  { id: 'rehearse', href: '/rehearse', key: 'v5.nav.rehearse', icon: 'rehearse', paths: ['/rehearse'] },
  { id: 'care', href: '/alaga', key: 'v5.nav.care', icon: 'day', paths: ['/alaga', '/day', '/care'],
    tabs: [{ href: '/alaga', key: 'v5.tab.alaga' }, { href: '/day', key: 'v5.tab.day' }, { href: '/care', key: 'v5.tab.family' }] },
  { id: 'review', href: '/review', key: 'v5.nav.review', icon: 'review', paths: ['/review', '/instructions'] },
];
const CLINICAL: NavItem[] = [
  { href: '/clinical', key: 'team.nav.cases', icon: 'case' }, { href: '/clinical/assessment', key: 'team.nav.assessment', icon: 'plan' }, { href: '/clinical/plan', key: 'team.nav.plan', icon: 'instructions' },
  { href: '/clinical/questions', key: 'team.nav.questions', icon: 'question' }, { href: '/clinical/summary', key: 'team.nav.summary', icon: 'summary' },
];
const CLINICAL_FALLBACK: Record<string, string> = { 'team.nav.cases': 'Shared Cases', 'team.nav.assessment': 'Home Assessment', 'team.nav.plan': 'Care Plan Review', 'team.nav.questions': 'Questions', 'team.nav.summary': 'Summary' };
const CRUMB: Record<string, string> = { '/profile': 'v6.hm.profileShort', '/home': 'v6.hm.edit', '/plan': 'v6.hm.arrange', '/plan/assistance': 'v6.hm.help' };
const MODES: Record<string, StageMode> = { '/workspace': 'overview', '/story': 'story', '/home': 'home', '/rehearse': 'rehearse', '/day': 'day', '/clinical/assessment': 'clinical' };
const TITLE_KEY: Record<string, string> = {
  '/workspace': 'nav.overview', '/profile': 'nav.kalagayan', '/home': 'nav.tahanan', '/rehearse': 'nav.lakbay', '/plan': 'nav.ayos', '/day': 'nav.araw', '/care': 'nav.katuwang', '/alaga': 'nav.alaga', '/review': 'nav.review',
  '/settings': 'nav.settings', '/help': 'nav.help', '/start': 'entry.title', '/start/new': 'wiz.title',
};
const NAV_SFX: Record<string, Sfx> = { '/workspace': 'nav-overview', '/profile': 'nav-instructions', '/home': 'nav-home', '/rehearse': 'nav-rehearse', '/plan': 'nav-home', '/day': 'nav-day', '/care': 'nav-care', '/alaga': 'nav-day', '/instructions': 'nav-instructions', '/review': 'nav-review', '/settings': 'nav-settings', '/help': 'nav-help', '/clinical': 'nav-care' };

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname() || '/';
  const router = useRouter();
  const t = useT();
  const { role, persona, active, hydrated, toast, households, order, entered } = useApp();
  const ui = useUi();
  const prefs = usePrefs();
  const clinical = path.startsWith('/clinical');
  const entry = path === '/start' || path.startsWith('/start/');
  const landing = path === '/' || path === '/welcome';
  const mode: StageMode = MODES[path] ?? 'none';
  const isStage = mode !== 'none';
  const group = clinical ? undefined : GROUPS.find((g) => g.paths.includes(path));
  const journey = mode === 'rehearse' && ui.playing;                       // focused simulation: the chrome steps back while the chair travels
  const lite = prefs.lite, noGl = hydrated && !detectWebGL();

  useEffect(() => { useApp.getState().hydrate(); usePrefs.getState().load(); registerOffline(); }, []);
  // V5.1: the film never starts on its own; it plays from the landing page (or Settings) when asked
  useEffect(() => { if (prefs.ready && ui.intro === 'pending') ui.setIntro('done'); }, [prefs.ready]); // eslint-disable-line react-hooks/exhaustive-deps
  // V5.2: '/' is the landing page (with the opening); the workspace without a chosen household goes to household selection
  useEffect(() => { if (hydrated && prefs.ready && !entered && path === '/workspace') router.replace('/start'); }, [hydrated, prefs.ready, entered, path]); // eslint-disable-line react-hooks/exhaustive-deps
  const prevMode = useRef<StageMode>('none');
  useEffect(() => {
    // V6: selections and editors belong to the screen that made them. Leaving the editor (or any spatial screen) clears them,
    // so no stale object bar, door bar or half-finished drag follows the family into another task.
    if (prevMode.current !== mode) {
      const st = useApp.getState(), h = st.households[st.active];
      if (h?.selectedObject) st.selectObject(null);
      useView.getState().setDoor(null); useView.getState().setDrag(null);
      if (prevMode.current === 'home' && h?.selectedRoom) st.selectRoom(null);
      useUi.getState().setPerson(null);
    }
    prevMode.current = mode; ui.setMode(mode);
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps
  // opening the care team workspace directly (a link, a bookmark) means you are the care team; the tutorial asks you to switch yourself
  useEffect(() => { if (hydrated && clinical && role === 'family' && !ui.tourOpen) useApp.getState().setRole('clinician'); }, [hydrated, clinical]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const d = document.documentElement;
    d.dataset.theme = prefs.theme; d.dataset.contrast = prefs.contrast; d.dataset.scale = String(prefs.textScale);
    d.dataset.motion = prefs.motion === 'system' ? '' : prefs.motion;
    d.dataset.lite = lite ? 'true' : '';
    d.lang = htmlLang(prefs.lang);
    useUi.setState({ coarse: window.matchMedia('(pointer: coarse)').matches });
  }, [prefs.theme, prefs.contrast, prefs.textScale, prefs.motion, prefs.lang, lite]);
  // phones: the sheet gets out of the way during a journey, then returns to half height to show the finding
  const wasJourney = useRef(false);
  useEffect(() => {
    if (journey) { ui.setSheet('collapsed'); wasJourney.current = true; } else if (wasJourney.current) { wasJourney.current = false; ui.setSheet('half'); }
  }, [journey]); // eslint-disable-line react-hooks/exhaustive-deps
  // mobile: panels start closed on the overview so the house leads
  const closePanelDefault = mode === 'overview';
  const panelOpen = isStage && !closePanelDefault && ui.panelOpen;

  // ---- sound: one cue when the page changes (never for the page you are already on), a soft tap for buttons, the house's ambience in First 24 Hours
  const lastPath = useRef<string | null>(null);
  useEffect(() => {
    if (lastPath.current !== null && lastPath.current !== path && ui.intro === 'done' && !ui.tourOpen && !entry) audio.sfx(NAV_SFX[path] ?? 'nav-care');
    lastPath.current = path;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null; if (!el?.closest) return;
      if (el.closest('.rail a, .mark, .intro')) return;
      if (el.closest('button, .btn, .ibtn, .item-btn, [role=radio]')) audio.sfx('tap');
    };
    document.addEventListener('click', click, true); return () => document.removeEventListener('click', click, true);
  }, []);
  useEffect(() => {
    // tooltips follow the aria-label (and so the language). Batched: the timeline mutates the page every frame while it plays, so this must stay cheap.
    let timer = 0;
    const fill = () => { timer = 0; document.querySelectorAll('.ibtn[aria-label]').forEach((b) => { const a = b.getAttribute('aria-label') ?? ''; if (b.getAttribute('title') !== a) b.setAttribute('title', a); }); };
    const kick = () => { if (!timer) timer = window.setTimeout(fill, 250); };
    fill(); const mo = new MutationObserver(kick); mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-label'] });
    return () => { mo.disconnect(); window.clearTimeout(timer); };
  }, []);
  const minuteNow = useHousehold((h) => h.minute);
  const sound = prefs.sound;
  useEffect(() => { if (mode === 'day' && sound && ui.intro === 'done') audio.environment(true); else if (ui.intro !== 'playing') audio.environment(false); }, [mode, sound, ui.intro]);
  useEffect(() => { audio.setMinute(minuteNow); }, [minuteNow]);

  const title = TITLE_KEY[path] ? t(TITLE_KEY[path]) : CLINICAL.find((c) => c.href === path) ? (translateOr(t, CLINICAL.find((c) => c.href === path)!.key)) : 'HabiTara';
  const switchRole = (r: 'family' | 'clinician') => { useApp.getState().setRole(r); router.push(r === 'clinician' ? '/clinical' : '/workspace'); };
  const [narrow, setNarrow] = useState(false);
  useEffect(() => { const q = window.matchMedia('(max-width: 560px)'); const f = () => setNarrow(q.matches); f(); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, []);
  // phones: the demonstration families show just the surname (app-owned names only; names a family typed are never altered)
  const hhLabel = (id: string) => (households[id]?.meta.kind === 'demo' ? (narrow ? t(`demo.${id}.name`).replace(/\s*(family|pamilya)\s*/i, '') : t(`demo.${id}.name`)) : households[id]?.meta.name ?? id);
  const onSwitch = (v: string) => {
    if (v === '__new') { router.push('/start/new'); return; }
    if (v === '__all') { router.push('/start'); return; }
    if (v === '__reset') {
      ui.ask({ title: t('v5.reset.thisDemo').replace('…', '') + '?', body: `<p>${t('set.demo.restoreBody')}</p><p>${t('v5.reset.scope')}</p>`, action: t('set.demo.restore'),
        run: () => { useApp.getState().resetDemo(active); useUi.getState().stopPlay(); useApp.getState().say(t('set.demo.done')); } });
      return;
    }
    useApp.getState().selectHousehold(v);
  };
  const tourLabel = active === 'tutorial' ? t('shell.tour') : t('shell.tour');

  if (landing) return (
    <>
      {children}
      {toast && <div className="toast" role="status" data-tone={toast.tone}>{toast.text}</div>}
      <ConfirmModal />
    </>
  );

  return (
    <div className="app" data-story={mode === 'story' ? '1' : undefined} data-present={ui.presenting && !entry ? '1' : undefined} data-journey={journey ? '1' : undefined} data-sub={group?.tabs ? '1' : undefined}>
      <a className="skip" href="#main">{t('shell.skip')}</a>
      <header className="hdr">
        <Link href="/workspace" className="mark" aria-label={t('shell.homeLabel')}><Mark size={24} className="mark-icon" /><span>Habi<i>Tara</i></span></Link>
        {group?.id === 'home' && path !== '/workspace' && (
          <nav className="tabs crumb" aria-label={t(group.key)}><Link href="/workspace" data-testid="back-home">← {t('v5.nav.home')}</Link><span aria-current="page">{t(CRUMB[path] ?? 'v5.nav.home')}</span></nav>
        )}
        {group?.tabs && (
          <nav className="tabs" aria-label={t(group.key)} data-tour="tabs">
            {group.tabs.map((x) => <Link key={x.href} href={x.href} aria-current={path === x.href ? 'page' : undefined}>{t(x.key)}</Link>)}
          </nav>
        )}
        <span className="sr" role="status" aria-live="polite">{title}</span>
        <span className="grow" />
        <label className="dataset" title={t('hh.switch')}>
          <span>{t('hh.switch')}</span>
          {active === 'tutorial' ? <b>{t('shell.tutorialData')}</b> : (
            <select aria-label={t('hh.switch')} value={active} onChange={(e) => onSwitch(e.target.value)} data-testid="household-switch">
              {order.filter((id) => households[id]).map((id) => <option key={id} value={id}>{hhLabel(id)}</option>)}
              <option value="__new">+ {t('hh.new')}</option>
              <option value="__all">{t('hh.all')}</option>
              {households[active]?.meta.kind === 'demo' && <option value="__reset">↺ {t('v5.reset.thisDemo')}</option>}
            </select>
          )}
        </label>
        <OfflineBadge />
        {role === 'clinician' && (
          <select aria-label={t('shell.careMember')} value={persona} onChange={(e) => useApp.getState().setPersona(e.target.value as Persona)} style={{ width: 'auto', minHeight: 36, padding: '.2rem .5rem' }}>
            {PERSONAS.clinician.map((p) => <option key={p}>{p}</option>)}
          </select>
        )}
        <div className="role" role="group" aria-label={t('shell.role')} data-tour="role">
          <button aria-pressed={role === 'family'} onClick={() => switchRole('family')}>{t('shell.family')}</button>
          <button aria-pressed={role === 'clinician'} aria-label={t('shell.careTeam')} onClick={() => switchRole('clinician')}><span className="full">{t('shell.careTeam')}</span><span className="short" aria-hidden="true">{t('v4.nav.teamShort')}</span></button>
        </div>
        <button className="ibtn tour-btn" onClick={() => ui.setTour(true)} aria-label={tourLabel} title={tourLabel}><Icon name="tour" /></button>
        <MoreMenu />
      </header>
      <div className="body">
        {!entry && (
          <nav className="rail" aria-label={clinical ? t('ws.team') : t('ws.family')} data-tour="nav">
            {(clinical ? CLINICAL : (GROUPS as NavItem[])).map((n) => {
              const here = (n as Group).paths ? (n as Group).paths.includes(path) : path === n.href;
              return <Link key={n.href} href={n.href} aria-current={here ? 'page' : undefined}><Icon name={n.icon} size={22} /><span className="rail-t">{clinical ? translateOr(t, n.key, CLINICAL_FALLBACK[n.key]) : t(n.key)}</span></Link>;
            })}
            <span className="gap" />
            <Link href="/settings" className="util" aria-current={path === '/settings' ? 'page' : undefined}><Icon name="settings" size={22} /><span className="rail-t">{t('nav.settings')}</span></Link>
            <Link href="/help" className="util" aria-current={path === '/help' ? 'page' : undefined}><Icon name="help" size={22} /><span className="rail-t">{t('nav.help')}</span></Link>
          </nav>
        )}
        <div className={`work${isStage ? '' : ' page-only'}${entry ? ' entry-only' : ''}`} id="main" data-sheet={isStage && panelOpen && mode !== 'day' ? ui.sheet : undefined}>
          <div className="stagehost" hidden={!isStage} style={isStage ? undefined : { display: 'none' }}>
            {hydrated && isStage && (lite || noGl ? <LiteStage auto={noGl && !lite} /> : <Stage />)}
            {mode === 'overview' && ui.intro === 'done' && <Hero />}
            {mode === 'day' && <Dock />}
            {journey && <JourneyBar />}
            {isStage && mode !== 'overview' && (
              <button className="ibtn panel-toggle" style={{ right: panelOpen ? 'auto' : '1rem', left: 'auto', display: 'none' }} aria-label="Toggle panel" onClick={() => ui.setPanel(!ui.panelOpen)}><Icon name="panel" /></button>
            )}
          </div>
          {isStage ? (panelOpen && <aside className="panel" aria-label={title}><SheetHandle title={title} />{children}</aside>) : <main className="page">{children}</main>}
        </div>
      </div>
      {ui.tourOpen && <Tour />}
      {toast && <div className="toast" role="status" data-tone={toast.tone}>{toast.text}</div>}
      <ConfirmModal />
      {ui.intro === 'done' && !entry && <AlagaWatcher />}
      {ui.presenting && !entry && ui.intro === 'done' && <PresentBar />}
      <span className="sr" aria-hidden="true">{reducedMotion(prefs) ? 'reduced motion' : ''}</span>
    </div>
  );
}

/** Focused-simulation controls. Pause / Resume holds the chair; Stop ends the run and returns to the start of the route; Exit leaves the rehearsal. */
function JourneyBar() {
  const t = useT(), router = useRouter();
  const paused = useUi((s) => s.paused);
  return (
    <div className="journey-bar" role="group" aria-label={t('v4.jn.aria')} data-testid="journey-bar">
      <span className="jn-live" aria-hidden="true" />
      <button className="btn" data-testid={paused ? 'resume-route' : 'pause-route'} onClick={() => useUi.getState().pause(!paused)}><Icon name={paused ? 'play' : 'pause'} size={16} />{paused ? t('lakbay.resume') : t('lakbay.pause')}</button>
      <button className="btn quiet" onClick={() => useUi.getState().stopPlay()} data-testid="stop-route"><Icon name="stop" size={16} />{t('v4.jn.stop')}</button>
      <button className="btn quiet" onClick={() => { useUi.getState().stopPlay(); router.push('/workspace'); }}><Icon name="x" size={16} />{t('v4.jn.exit')}</button>
    </div>
  );
}

/** Phones keep five bottom items, so Settings, Help and the tour live here. Hidden on wide screens, where the rail carries them. */
function MoreMenu() {
  const t = useT(), path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const c = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.more')) setOpen(false); };
    window.addEventListener('keydown', k); document.addEventListener('click', c);
    return () => { window.removeEventListener('keydown', k); document.removeEventListener('click', c); };
  }, [open]);
  return (
    <div className="more">
      <button className="ibtn" aria-haspopup="menu" aria-expanded={open} aria-label={t('v4.nav.more')} onClick={() => setOpen((o) => !o)}><Icon name="settings" /></button>
      {open && (
        <div className="more-menu" role="menu">
          <Link role="menuitem" href="/settings">{t('nav.settings')}</Link>
          <Link role="menuitem" href="/help">{t('nav.help')}</Link>
          <button role="menuitem" onClick={() => { setOpen(false); useUi.getState().setTour(true); }}>{t('shell.tour')}</button>
          <button role="menuitem" onClick={() => { setOpen(false); useUi.getState().setPresenting(true); }}>{t('v5.pr.title')}</button>
        </div>
      )}
    </div>
  );
}

/** Translate a key, but fall back to a literal when no dictionary entry exists yet (translate() returns the key for unknown keys). */
function translateOr(t: (k: string) => string, key: string, literal?: string) { const v = t(key); return v === key ? literal ?? key : v; }

function ConfirmModal() {
  const c = useUi((s) => s.confirm), ask = useUi((s) => s.ask);
  const t = useT();
  useEffect(() => {
    if (!c) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') ask(null); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [c, ask]);
  if (!c) return null;
  return (
    <div className="modal-back" onClick={() => ask(null)}>
      <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="cm-t" aria-describedby="cm-b" onClick={(e) => e.stopPropagation()}>
        <h2 className="h2" id="cm-t">{c.title}</h2>
        <div id="cm-b" dangerouslySetInnerHTML={{ __html: c.body }} />
        <div className="row"><button className="btn" autoFocus onClick={() => { c.run(); ask(null); }}>{c.action}</button><button className="btn quiet" onClick={() => ask(null)}>{t('common.cancel')}</button></div>
      </div>
    </div>
  );
}

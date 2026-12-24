'use client';
import { useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useApp, useHousehold } from '@/store/app';
import { useUi } from '@/store/ui';
import { useRoutes } from '@/store/routes';
import { useHouse } from '@/store/useHouse';
import { scheduleStateOf } from '@/store/model';
import { findConflicts } from '@/domain/schedule';
import { equipmentState } from '@/domain/equipment';
import { daysUntil, unconfirmed } from '@/domain/profile';
import { useT, useLang } from '@/i18n';
import { routeItems, scheduleItems } from '@/domain/findings';
import { PreparationRoadmap } from './home-v4/PreparationRoadmap';
import { prepStates } from './home-v4/roadmap';
import './home-v4/home-v4.css';
import { Icon } from './Icon';
import { usePrefs } from '@/store/prefs';
import { dateKey, occurrencesOn } from '@/domain/alaga';

const EN_WORDS = ['zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

/** The overview copy. Everything here is generated from the active household and its calculated results; the house stays the page. */
export function Hero() {
  const t = useT(), lang = useLang(), ui = useUi();
  // Publish the narrative's real footprint so the plan views (2D, Gaan) can lay out beside it (desktop) or below it (phones).
  // The 3D view does the same job with its camera shift; the flat views need the space reserved in layout.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current, host = el?.closest('.stagehost') as HTMLElement | null; if (!el || !host) return;
    const put = () => { const a = el.getBoundingClientRect(), b = host.getBoundingClientRect(); host.style.setProperty('--hero-r', `${Math.round(a.right - b.left)}px`); host.style.setProperty('--hero-h', `${Math.round(a.bottom - b.top)}px`); };
    put(); const ro = new ResizeObserver(put); ro.observe(el); ro.observe(host);
    return () => { ro.disconnect(); host.style.removeProperty('--hero-r'); host.style.removeProperty('--hero-h'); };
  }, []);
  const role = useApp((s) => s.role);
  const h = useHousehold((x) => x), house = useHouse();
  const { byId } = useRoutes('current');
  const sched = scheduleStateOf(h);
  const away = sched.unavailableAllDay.join();
  const conflicts = useMemo(() => findConflicts(h.tasks, h.caregivers, sched), [h.tasks, h.caregivers, sched.assignments, sched.transportArranged, away]); // eslint-disable-line react-hooks/exhaustive-deps

  const name = h.profile.preferredName.trim() || h.meta.name;
  const eq = equipmentState(h.profile.equipment, h.assumptions);
  const results = house.routes.map((r) => ({ def: r, res: byId[r.id] })).filter((x) => x.res);
  const obstructed = results.filter((x) => x.res!.status === 'obstructed' || x.res!.status === 'noroute');
  const needsMeasure = results.filter((x) => x.res!.status === 'measurement').length;
  const ready = results.length === house.routes.length;
  const setupOpen = h.meta.setup !== 'complete';
  const isNew = !setupOpen && h.tasks.length === 0 && h.caregivers.length === 0 && Object.keys(h.rehearsed).length === 0 && h.concerns.length === 0;
  const gapList = unconfirmed(h.profile), gaps = gapList.length;
  const needSomeone = conflicts.filter((c) => c.kind === 'unassigned' || c.kind === 'requested' || c.kind === 'declined' || c.kind === 'no-responsible').length;

  const d = daysUntil(h.profile.homecoming);
  const when = d == null ? t('when.unset') : d === 0 ? t('when.today') : d === 1 ? t('when.tomorrow') : d > 1 ? t('when.days', { n: d }) : t('when.past', { date: h.profile.homecoming });
  const headline = setupOpen ? t('ov.taking') : isNew ? t('ov.newHousehold') : t('ov.coming', { name, when });

  // the review step counts findings nobody has reviewed or flagged
  const items = useMemo(() => [...routeItems(byId, h.structural), ...scheduleItems(h.tasks, h.caregivers, sched)], [byId, h.structural, h.tasks, h.caregivers, sched.assignments, sched.transportArranged, away]); // eslint-disable-line react-hooks/exhaustive-deps
  const states = prepStates({
    profileGaps: gapList, equipmentMissing: eq.kind === 'missing',
    setupComplete: !setupOpen, rooms: house.rooms.length, illustrativeRooms: house.rooms.filter((r) => r.illustrative).length,
    routes: { total: house.routes.length, checked: results.length, obstructed: obstructed.length, needsMeasure, rehearsed: Object.keys(h.rehearsed).length },
    tasks: h.tasks.length, needSomeone, otherConflicts: conflicts.length - needSomeone,
    review: { total: items.length, open: items.filter((i) => !h.reviewed[i.id] && !h.flagged[i.id]).length, shared: !!h.sharedAt },
    reminders: { total: h.alaga?.reminders.length ?? 0, unconfirmed: h.alaga ? occurrencesOn(h.alaga, dateKey(new Date()), Date.now()).filter((o) => o.status === 'unconfirmed').length : 0 },
  });
  const hidden = usePrefs((p) => p.objectivesHidden);

  const plural = (key: string, n: number) => t(`${key}.${n === 1 ? 'one' : 'other'}`, { n: lang === 'en' && n < 10 && !key.includes('.c.') ? EN_WORDS[n] : n });
  // one next action: the most useful thing to do now
  type Act = { kind: 'setup' | 'measure' | 'routes' | 'acts' | 'details' | 'day'; text: string; cta: string; href: string; run?: () => void };
  const act: Act = setupOpen ? { kind: 'setup', text: '', cta: t('ov.continueSetup'), href: `/start/new?resume=${h.meta.id}` }
    : eq.kind === 'missing' ? { kind: 'measure', text: t('v4.hm.measure', { name }), cta: t('v4.hm.measure.cta'), href: '/profile' }
      : !ready ? { kind: 'routes', text: t('v4.hm.checking'), cta: t('v4.hm.routes.cta'), href: '/rehearse' }
      : obstructed[0] ? { kind: 'routes', text: plural('v4.hm.routes', obstructed.length), cta: t('v4.hm.routes.cta'), href: '/rehearse', run: () => useApp.getState().setRoute(obstructed[0].def.id) }
        : needSomeone ? { kind: 'acts', text: plural('v4.hm.acts', needSomeone), cta: t('v4.hm.acts.cta'), href: '/day' }
          : isNew ? { kind: 'measure', text: t('ov.leadNew'), cta: t('v4.hm.new.cta'), href: '/profile' }
            : gaps ? { kind: 'details', text: plural('v4.hm.details', gaps), cta: t('v4.hm.details.cta'), href: '/profile' }
              : { kind: 'day', text: t('v4.hm.day', { name }), cta: t('v4.hm.day.cta'), href: '/day' };
  // the other open things, so nothing is said twice
  const also = [
    act.kind !== 'routes' && ready && obstructed.length ? plural('v4.hm.c.routes', obstructed.length) : '',
    act.kind !== 'acts' && needSomeone ? plural('v4.hm.c.acts', needSomeone) : '',
    act.kind !== 'details' && act.kind !== 'measure' && gaps ? plural('v4.hm.c.details', gaps) : '',
  ].filter(Boolean);
  const demoKey = h.meta.demoKey;

  return (
    <div className="hero hv4 rise" ref={box}>
      <p className="eyebrow">{h.meta.kind === 'demo' ? t(`demo.${h.meta.id}.name`) : h.meta.name}</p>
      <h1 className="h1" data-testid="overview-headline">{headline}</h1>
      {act.text && <p className="hv4-ask" data-testid="next-action">{act.text}</p>}
      <div className="row">
        <Link href={act.href} className="btn" data-tour="begin" onClick={act.run}>{act.kind !== 'setup' && <Icon name="rehearse" size={20} />}{act.cta}</Link>
      </div>
      {also.length > 0 && <p className="hv4-also">{t('v4.hm.also')}: {also.join(' · ')}</p>}
      {hidden ? <button className="btn link sm" onClick={() => usePrefs.getState().set({ objectivesHidden: false })} data-testid="objectives-show">{t('v5.obj.show')}</button> : (
        <>
          <PreparationRoadmap states={states} />
          <p className="hv4-obj small muted"><span className="obj-t">{t('v5.obj.note')} </span><button className="btn link sm" onClick={() => usePrefs.getState().set({ objectivesHidden: true })} data-testid="objectives-skip">{t('v5.obj.skip')}</button></p>
        </>
      )}
      <div className="alt">
        <Link href="/home" className="btn quiet" style={{ minHeight: 44 }}>{t('ov.explore')}</Link>
        <button onClick={() => ui.setTour(true)}>{demoKey ? t(`demo.${demoKey}.guided`) : t('ov.guided')}</button>
        <Link href="/clinical" onClick={() => useApp.getState().setRole('clinician')}>{t('ov.team')}</Link>
      </div>
      {role === 'clinician' && <p className="hv4-note">{t('ov.viewingTeam')}</p>}
      {h.meta.kind === 'demo' && <p className="hv4-note">{t('v4.hm.notice')}</p>}
    </div>
  );
}

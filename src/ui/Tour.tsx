'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useApp } from '@/store/app';
import { useUi } from '@/store/ui';
import { useReducedMotion } from '@/store/prefs';
import { on, type AppEvent } from '@/store/events';
import { useView } from '@/spatial/view';
import { HOUSE } from '@/domain/house';
import { useModel } from './useModel';
import { Icon } from './Icon';

// "Bring Tatay Ernesto Home": twelve chapters on an isolated practice dataset (the real components, never the saved demo).
// Chapters move on when the person does the thing, or with Next. Skip, previous and exit are always available.
interface Need { label: string; event: AppEvent; test?: (p: unknown) => boolean }
interface Chapter { id: string; title: string; body: ReactNode; path: string; target?: string; setup?: () => void; needs?: Need[]; assist?: { label: string; run: () => void }; final?: boolean }

const app = () => useApp.getState();
const quiet = (fn: (h: ReturnType<typeof app>['households']['tutorial']) => Partial<ReturnType<typeof app>['households']['tutorial']>) => app().patch((h) => ({ ...h, ...fn(h) }));   // state changes that must not look like user actions

function Recap() {
  const m = useModel(), { h } = m;
  const door = m.items.find((i) => i.id === 'obs:doorway:bathroom-door');
  const moved = HOUSE.furniture.filter((f) => { const p = h.layout[f.id]; return p && (p.x !== f.home.x || p.y !== f.home.y || p.rot !== f.home.rot); });
  const rehab = h.caregivers.find((c) => c.id === h.assignments['rehab']);
  return (
    <ul className="stack small" style={{ listStyle: 'disc', paddingLeft: '1.1rem', margin: '.5rem 0' }} data-testid="recap">
      <li><b>Found:</b> {door ? door.detail.split(' (')[0] : 'the bathroom doorway concern'}</li>
      <li><b>Changed:</b> {moved.length ? `${moved.map((f) => f.label.toLowerCase()).join(', ')} moved${m.routes['bedroom-dining']?.status === 'available' ? ', and the route to the dining area now has no modeled obstruction.' : '.'}` : 'nothing moved yet.'}</li>
      <li><b>Arranged:</b> {rehab ? `${rehab.name.split(' ')[0]} confirmed for the 10 AM activity.` : 'the 10 AM activity still has nobody confirmed.'}</li>
      <li><b>Still needs review:</b> the doorway measurement stays open until the geometry changes, and a professional should look at it.</li>
    </ul>
  );
}

const REYES: Chapter[] = [
  { id: 'coming-home', path: '/workspace', title: 'Coming home', body: <><p>“Tomorrow, Tatay Ernesto comes home. Let’s see how his day might work.”</p><p>Meet the Reyes family. <b>Andrea</b>, 24, his daughter, organizes the care and works from home. <b>Liza</b>, his wife, can help in some ways but not all. <b>Marco</b>, his son, helps with the evenings and the travel.</p><p className="small muted">Everyone here is fictional. This practice copy is separate from the saved demonstration.</p></> },
  { id: 'getting-inside', path: '/rehearse', target: '[data-testid=run-route]', title: 'Getting inside', setup: () => { quiet(() => ({ routeId: 'entrance-bedroom' })); useUi.getState().stopPlay(); useView.getState().send({ kind: 'wide' }); },
    body: <><p>Start at the front step. Rehearse the way from the entrance to Tatay’s bed.</p><p>Press <b>Start rehearsal</b>. The modeled chair stops where it cannot pass.</p></>, needs: [{ label: 'Begin the journey', event: 'route-run' }] },
  { id: 'eight-cm', path: '/rehearse', target: '[data-testid=route-result]', title: 'Eight centimeters', setup: () => { quiet(() => ({ routeId: 'bedroom-bathroom' })); useUi.getState().stopPlay(); useUi.getState().setDims(true); useView.getState().send({ kind: 'wide' }); },
    body: <><p>Now the bathroom. Choose <b>Start rehearsal</b> for Bedroom to bathroom and watch the chair.</p><p>The recorded door opening is 60 cm and the modeled chair is 68 cm: <b>8 cm too narrow</b>. It is part of the building, so moving furniture will not change it.</p></>,
    needs: [{ label: 'Begin the journey', event: 'route-run', test: (p) => p === 'bedroom-bathroom' }] },
  { id: 'making-space', path: '/home', target: '[data-tour=stage]', title: 'Making space', setup: () => { quiet(() => ({ routeId: 'bedroom-dining', selectedRoom: 'dining', selectedObject: 'dining-set' })); },
    body: <><p>The way to the dining table is blocked by furniture, so this one can change. <b>Drag the dining table a little south</b>, or use the arrow buttons.</p><p>Then press <b>Compare original and proposed</b> to see what changed.</p></>,
    needs: [{ label: 'Move the dining table', event: 'object-moved', test: (p) => p === 'dining-set' }, { label: 'Open the comparison', event: 'compare-opened' }],
    assist: { label: 'Show me', run: () => { const p = app().households.tutorial.layout['dining-set']; app().selectObject('dining-set'); if (p.y < 230) app().moveObject('dining-set', { ...p, y: 239.5 }); } } },
  { id: 'ten-morning', path: '/day', target: '[data-tour=timeline]', title: 'Ten in the morning', setup: () => { useUi.getState().setCompare(false); quiet(() => ({ minute: 8 * 60 })); },
    body: <><p>Now his first day. <b>Drag the timeline</b> toward 10:00 AM and watch the light and the rooms change.</p><p>At ten there is an activity that needs someone nearby, and Andrea is in a work meeting.</p></>, needs: [{ label: 'Move the timeline', event: 'timeline-moved' }] },
  { id: 'who-can-help', path: '/day', target: '[data-tour=task]', title: 'Who can help?', setup: () => { quiet(() => ({ minute: 10 * 60 + 15 })); },
    body: <><p>“Someone needs to be nearby, but nobody is confirmed yet.” Only <b>Liza</b> is marked available and suitable.</p><p><b>Ask Liza</b>, then use the simulated reply to hear her answer. A request is not a confirmation.</p></>,
    needs: [{ label: 'Ask Liza', event: 'requested', test: (p) => (p as { caregiverId?: string })?.caregiverId === 'liza' }, { label: 'Liza says yes', event: 'assigned', test: (p) => (p as { caregiverId?: string })?.caregiverId === 'liza' }],
    assist: { label: 'Show me', run: () => { if (!app().households.tutorial.requests?.['rehab']) app().requestHelp('rehab', 'liza'); else app().reply('rehab', true); } } },
  { id: 'questions', path: '/review', target: '[data-testid=share]', title: 'Questions before tomorrow', setup: () => undefined,
    body: <><p>Everything still open is collected here, for a conversation with the care team. <b>Share it</b>, then switch to <b>Care team</b> to see their side. There, open <b>Inspect in the home</b> on a finding to see the original measurement.</p></>,
    needs: [{ label: 'Share with the care team', event: 'shared' }, { label: 'Switch to Care team', event: 'role-changed', test: (p) => p === 'clinician' }, { label: 'Inspect a finding in the home', event: 'measurements-viewed' }] },
  { id: 'prepared', path: '/clinical/summary', title: 'A better prepared homecoming', final: true, setup: () => undefined,
    body: <><p>This is what the family discovered, what changed, and what still needs review.</p><Recap /><p className="serif-i" style={{ fontSize: '1.3rem', lineHeight: 1.25, color: 'var(--ink)' }}>Coming home takes more than a discharge paper.</p></> },
];

// ---- Santos: "Making room for Elena". Ids are looked up in the practice household; every result comes from the real engine.
const tut = () => app().households.tutorial;
const routeToFix = () => { const h = tut(); return h.plan.routes.find((r) => r.id === 'bed-dining')?.id ?? h.plan.routes[0]?.id ?? ''; };
function RecapB() {
  const m = useModel(), r = m.routes[routeToFix()];
  const n = tut().proposals.length;
  return (
    <ul className="stack small" style={{ listStyle: 'disc', paddingLeft: '1.1rem', margin: '.5rem 0' }} data-testid="recap">
      <li><b>Journey now:</b> {r ? r.label : 'calculating'}.</li>
      <li><b>Changed:</b> {n ? 'a furniture arrangement was explored and applied to this practice copy, with no purchase.' : 'nothing was applied yet.'}</li>
      <li><b>Still open:</b> anything marked “Missing measurements” or “Modeled obstruction” in Lakbay. A professional should look at those.</li>
    </ul>
  );
}
const SANTOS: Chapter[] = [
  { id: 'elena', path: '/workspace', title: 'Elena is coming home', body: <><p>Elena, 54, returns after treatment for a leg fracture to a rented unit of about 21 m². Her family has ₱0 to spend and may not change walls or doors.</p><p>This practice copy is separate from your saved Santos household.</p></> },
  { id: 'blocked', path: '/rehearse', target: '[data-testid=route-result]', title: 'What blocks the way', setup: () => { quiet(() => ({ routeId: routeToFix() })); useUi.getState().stopPlay(); },
    body: <><p>Choose <b>Start rehearsal</b> for “Bed to dining table”. The result comes from the geometry of this home and Elena’s recorded chair.</p></>, needs: [{ label: 'Begin the journey', event: 'route-run' }] },
  { id: 'what-we-have', path: '/plan', title: 'Work with what you have', body: <><p>The budget is ₱0 and structural changes are not permitted. Press <b>Explore what we already have</b>. This searches furniture positions with the real route calculation; nothing moves yet.</p></>,
    needs: [{ label: 'Explore what we already have', event: 'proposal-added' }] },
  { id: 'apply', path: '/plan', title: 'You decide', body: <><p>Inspect the proposal, then choose to <b>apply</b> it. Applying is always your action, and the original layout stays in the undo history. Moving heavy furniture may need help.</p></>,
    needs: [{ label: 'Apply a proposal', event: 'proposal-applied' }] },
  { id: 'again', path: '/rehearse', target: '[data-testid=route-result]', title: 'Before and after', setup: () => { quiet(() => ({ routeId: routeToFix() })); },
    body: <><p>Rehearse the same journey again and compare it with the original.</p></>, needs: [{ label: 'Begin the journey', event: 'route-run' }] },
  { id: 'prepared-b', path: '/review', title: 'What is left', final: true, body: <><RecapB /><p className="small muted">A model is not a clinical approval.</p></> },
];

// ---- Dela Cruz: "Who can help Ramon?"
const needsHelp = () => { const h = tut(); return h.tasks.find((t) => t.assist !== 'none' && !h.assignments[t.id]); };
function RecapC() {
  const m = useModel(), h = m.h, t = h.tasks.find((k) => k.id === (needsHelp()?.id ?? ''));
  const open = m.conflicts.length;
  return (
    <ul className="stack small" style={{ listStyle: 'disc', paddingLeft: '1.1rem', margin: '.5rem 0' }} data-testid="recap">
      <li><b>Arranged:</b> {t ? 'the activity still has nobody confirmed.' : 'every activity that needs help now has a confirmed person.'}</li>
      <li><b>Still open:</b> {open} schedule {open === 1 ? 'item' : 'items'} to review, such as overlapping responsibilities.</li>
    </ul>
  );
}
const DELACRUZ: Chapter[] = [
  { id: 'ramon', path: '/workspace', title: 'Ramon is coming home', body: <><p>Ramon, 67, returns after surgery to a household of several generations. Four relatives share his care, and their days overlap.</p></> },
  { id: 'gap', path: '/day', target: '[data-tour=timeline]', title: 'Find the gap', setup: () => { const t = needsHelp(); if (t) quiet(() => ({ minute: t.start })); },
    body: <><p>Move along the timeline to the activity that has no confirmed helper. It is marked as not arranged.</p></>, needs: [{ label: 'Move the timeline', event: 'timeline-moved' }] },
  { id: 'ask', path: '/day', target: '[data-tour=task]', title: 'Who can help?', body: <><p>Someone is already <b>asked</b> but has not answered. A request is not a confirmation. Use the simulated reply to hear the answer.</p></>,
    needs: [{ label: 'Confirm the assistance', event: 'assigned' }],
    assist: { label: 'Show me', run: () => { const t = needsHelp(); if (!t) return; const h = tut(); const rq = h.requests[t.id]; if (rq?.status === 'requested') app().reply(t.id, true); else { const c = h.caregivers.find((x) => x.maxAssist === 'hands-on' || t.assist === 'standby'); if (c && app().requestHelp(t.id, c.id).ok) app().reply(t.id, true); } } } },
  { id: 'overlap', path: '/care', title: 'Overlapping responsibilities', body: <><p>Look at the family availability and the overlaps listed on this page. Confirmed people can only be in one place at a time.</p></> },
  { id: 'prepared-c', path: '/review', title: 'What is left', final: true, body: <><RecapC /><p className="small muted">Availability and confirmation are family arrangements, not medical qualifications.</p></> },
];

export type TourKey = 'reyes' | 'santos' | 'delacruz';
const SETS: Record<TourKey, { chapters: Chapter[]; name: string }> = {
  reyes: { chapters: REYES, name: 'Ernesto’s first day' }, santos: { chapters: SANTOS, name: 'Making room for Elena' }, delacruz: { chapters: DELACRUZ, name: 'Who can help Ramon?' },
};

export function Tour() {
  const router = useRouter(), path = usePathname();
  const ui = useUi(), reduced = useReducedMotion();
  const [i, setI] = useState(0);
  const [done, setDone] = useState<Record<string, number>>({});
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [flash, setFlash] = useState(false);
  const prev = useRef<{ role: 'family' | 'clinician'; persona: ReturnType<typeof app>['persona'] } | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const [key, setKey] = useState<TourKey>(() => { const d = app().households[app().active]?.meta.demoKey; return (d as TourKey) ?? 'reyes'; });
  const CHAPTERS = SETS[key].chapters, ch = CHAPTERS[i];
  const [narrow, setNarrow] = useState(false);

  // isolate: practice dataset, restored on exit
  useEffect(() => {
    const s = app();
    prev.current = { role: s.role, persona: s.persona };
    s.startTutorial(key);
    return () => { /* exit handled explicitly */ };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const switchTo = (k: TourKey) => { useUi.getState().setCompare(false); useUi.getState().stopPlay(); app().startTutorial(k); setKey(k); setDone({}); setI(0); };
  useEffect(() => { const q = window.matchMedia('(max-width: 900px)'); const f = () => setNarrow(q.matches); f(); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, []);

  const exit = useCallback((to?: string) => {
    useUi.getState().setCompare(false); useUi.getState().stopPlay();
    const s = app(); s.endTutorial();
    if (prev.current) s.setRole(prev.current.role, prev.current.persona);
    useUi.getState().setTour(false);
    if (to) router.push(to);
  }, [router]);

  // enter a chapter: navigate, then set up the practice state
  useEffect(() => {
    if (path !== ch.path && !(ch.id === 'questions' && path.startsWith('/clinical'))) router.push(ch.path);
    const t = setTimeout(() => ch.setup?.(), path === ch.path ? 60 : 600);
    setFlash(false);
    card.current?.focus();
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);
  useEffect(() => { if (ch.id !== 'making-space' && ch.id !== 'apply' && useUi.getState().compare) useUi.getState().setCompare(false); }, [ch.id]);

  const needsDone = (ch.needs ?? []).map((_, k) => !!done[`${ch.id}:${k}`]);
  const allDone = (ch.needs ?? []).length > 0 && needsDone.every(Boolean);
  const nextNeed = (ch.needs ?? []).findIndex((_, k) => !needsDone[k]);

  const go = useCallback((d: number) => setI((x) => Math.max(0, Math.min(CHAPTERS.length - 1, x + d))), []);

  // event-driven progression
  useEffect(() => {
    const needs = ch.needs; if (!needs) return;
    const offs = needs.map((n, k) => on(n.event, (p) => {
      const key = `${ch.id}:${k}`;
      if (k > 0 && !done[`${ch.id}:${k - 1}`]) return;                     // needs happen in order
      if (n.test && !n.test(p)) return;
      setDone((d) => ({ ...d, [key]: Date.now() }));
    }));
    return () => offs.forEach((o) => o());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, done]);
  useEffect(() => {
    if (!allDone) return;
    setFlash(true);
    const t = setTimeout(() => { if (i < CHAPTERS.length - 1) go(1); }, reduced ? 600 : 1400);
    return () => clearTimeout(t);
  }, [allDone]); // eslint-disable-line react-hooks/exhaustive-deps

  // chapter 11: after switching roles, take them to the assessment
  useEffect(() => { if (ch.id === 'questions' && done['questions:1'] && !path.startsWith('/clinical')) router.push('/clinical/assessment'); }, [done, ch.id, path, router]);

  // spotlight follows its target
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const el = ch.target ? (document.querySelector(ch.target) as HTMLElement | null) : null;
      const target = ch.id === 'questions' && done['questions:1'] ? (document.querySelector('[data-tour=clin-items]') as HTMLElement | null) : el;
      const r = target?.getBoundingClientRect();
      setRect(r && r.width > 4 && r.height > 4 ? r : null);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ch.target, ch.id, done]);

  // keyboard
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      if (e.key === 'Escape') { e.preventDefault(); exit(); }
      else if (e.key === 'ArrowRight' && e.altKey) { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft' && e.altKey) { e.preventDefault(); go(-1); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [exit, go]);

  // place the coach card beside the highlighted area, or at the bottom on a phone
  const place = useMemo(() => {
    if (narrow) return { left: 12, right: 12, bottom: 76, width: 'auto' } as React.CSSProperties;
    const W = typeof window === 'undefined' ? 1200 : window.innerWidth, H = typeof window === 'undefined' ? 800 : window.innerHeight;
    if (!rect) return { left: 112, bottom: 28 } as React.CSSProperties;
    const cw = 400;
    if (rect.left > cw + 120) return { left: Math.max(100, rect.left - cw - 16), top: Math.min(H - 380, Math.max(70, rect.top)) } as React.CSSProperties;
    if (W - rect.right > cw + 30) return { left: rect.right + 16, top: Math.min(H - 380, Math.max(70, rect.top)) } as React.CSSProperties;
    return { left: Math.max(100, W / 2 - cw / 2), bottom: 24 } as React.CSSProperties;
  }, [rect, narrow]);

  const pad = 8;
  const clip = rect ? (() => { const x1 = rect.left - pad, y1 = rect.top - pad, x2 = rect.right + pad, y2 = rect.bottom + pad; return `polygon(0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${x1}px ${y1}px, ${x1}px ${y2}px, ${x2}px ${y2}px, ${x2}px ${y1}px, ${x1}px ${y1}px)`; })() : undefined;

  return (
    <>
      <div className="spot" aria-hidden="true">{rect && <div className="shade" style={{ clipPath: clip, transition: reduced ? 'none' : undefined }} />}</div>
      <div ref={card} className="coach" style={place} role="dialog" aria-labelledby="coach-t" aria-label={`Guided demonstration: ${SETS[key].name}`} tabIndex={-1} data-testid="coach" data-chapter={ch.id}>
        <div className="bar" aria-hidden="true">{CHAPTERS.map((c, k) => <i key={c.id} className={k < i ? 'on' : k === i ? 'cur' : ''} />)}</div>
        <p className="step">{SETS[key].name} · Chapter {i + 1} of {CHAPTERS.length}</p>
        <h2 id="coach-t">{ch.title}</h2>
        {ch.body}
        {ch.needs && (
          <p className="need" aria-live="polite">
            <Icon name={allDone ? 'check' : 'hand'} size={16} />
            {allDone ? 'Done. Moving on…' : `Your turn: ${ch.needs[Math.max(0, nextNeed)].label}`}
            {flash && <span className="sr">Step complete</span>}
          </p>
        )}
        {ch.final ? (
          <div className="foot" style={{ flexWrap: 'wrap' }}>
            <button className="btn sm" onClick={() => exit('/home')} data-testid="explore-freely">Explore freely</button>
            {(['reyes', 'santos', 'delacruz'] as TourKey[]).filter((k) => k !== key).map((k) => <button key={k} className="btn quiet sm" data-testid={`tour-${k}`} onClick={() => switchTo(k)}>{SETS[k].name}</button>)}
            <button className="btn quiet sm" onClick={() => { setDone({}); setI(0); app().startTutorial(key); }}>Restart tutorial</button>
            <button className="btn quiet sm" onClick={() => ui.ask({ title: 'Reset the demonstration?', body: '<p>This restores the saved Reyes demonstration to its starting point: layout, furniture, assignments, responses, notes and review states. Appearance and accessibility settings are kept. The tutorial practice data is separate and is not affected.</p>', action: 'Reset demonstration', run: () => { app().resetDemo('reyes'); app().say('The demonstration is back to its starting point.'); } })}>Reset demonstration</button>
          </div>
        ) : (
          <div className="foot">
            <button className="btn quiet sm" onClick={() => go(-1)} disabled={i === 0} aria-label="Previous step"><Icon name="left" size={16} />Back</button>
            {ch.assist && !allDone && <button className="btn quiet sm" onClick={ch.assist.run}>{ch.assist.label}</button>}
            <button className="btn link sm" onClick={() => { setDone((d) => Object.fromEntries(Object.entries(d).filter(([k]) => !k.startsWith(ch.id + ':')))); ch.setup?.(); }} data-testid="replay-chapter">Replay chapter</button>
            <span className="grow" />
            <button className="btn link sm" onClick={() => exit()} data-testid="exit-tour">Exit</button>
            <button className="btn sm" onClick={() => go(1)} data-testid="next-step">{ch.needs && !allDone ? 'Skip step' : 'Next'}<Icon name="right" size={16} /></button>
          </div>
        )}
      </div>
    </>
  );
}

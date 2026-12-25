'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/store/app';
import { useUi } from '@/store/ui';
import { useView } from '@/spatial/view';
import { useT } from '@/i18n';
import { fmtTime } from '@/domain/care-seed';
import { useModel } from '../useModel';
import { houseOf } from '@/store/model';
import { ClearanceDiagram } from '../diagrams/ClearanceDiagram';
import { Mark } from '../brand/Mark';
import './story.css';

// V7 default demo: the Reyes family's story, told with the house. Runs on the practice copy (startTutorial), so nothing saved changes.
// Each stage: one question, one obvious action, the house responds. No toolbars, no overlays, no scores.
const STAGES = 6;

export function StoryPanel() {
  const t = useT(), router = useRouter();
  const m = useModel(), { h } = m;
  const [stage, setStage] = useState(1);
  const [done, setDone] = useState<Record<number, boolean>>({});
  const [askedName, setAskedName] = useState('');
  const playing = useUi((s) => s.playing);
  const started = useRef(false);
  const ran = useRef(false);

  // practice copy of the Reyes household for the length of the story; restored on the way out
  useEffect(() => {
    const st = useApp.getState();
    st.startTutorial('reyes');
    const r = houseOf(useApp.getState().households[useApp.getState().active]).routes.find((x) => x.from === 'bedroom' && x.to === 'bathroom');
    if (r) useApp.getState().setRoute(r.id);
    useApp.getState().selectRoom(null);
    return () => { useUi.getState().stopPlay(); useUi.getState().setCareRoom(null); if (useApp.getState().active === 'tutorial') useApp.getState().endTutorial(); };
  }, []);

  const name = h.profile.preferredName || 'Ernesto';
  const helper = h.caregivers[0]?.name.split(' ')[0] ?? '';
  const bedroom = houseOf(h).rooms.find((r) => r.id === 'bedroom');
  const route = m.route;
  const routeReady = !!route && route.path.length > 0;
  // stage 4: once the hypothetical 75 cm doorway is set, play the re-checked route as soon as it has been recalculated
  const widened = useRef(false), basis = useRef('');
  useEffect(() => {
    if (stage !== 4 || !widened.current || done[4] || playing || !route) return;
    const sig = `${route.status}|${route.path.length}`;
    if (basis.current && basis.current === sig) return;
    if (!basis.current) { basis.current = 'set'; }
    if (route.status !== 'obstructed') { basis.current = sig; useUi.getState().play(); }
  }, [stage, route, playing, done]); // eslint-disable-line react-hooks/exhaustive-deps
  const need = useMemo(() => h.tasks.filter((k) => !h.assignments[k.id] && k.place !== 'clinic' && k.place !== 'away').sort((a, b) => a.start - b.start)[0], [h.tasks, h.assignments]);
  const candidate = useMemo(() => need ? h.caregivers.find((c) => c.windows.some((w) => w.start <= need.start && w.end >= need.start + need.duration)) ?? h.caregivers[1] : undefined, [need, h.caregivers]);

  // stage 2: the visitor taps the bedroom in the house
  useEffect(() => { if (stage === 2 && h.selectedRoom === 'bedroom') setDone((d) => ({ ...d, 2: true })); }, [stage, h.selectedRoom]);
  // stage 3/4: the run has finished once playback stops after it started
  useEffect(() => { if (playing) started.current = true; else if (started.current) { started.current = false; setDone((d) => ({ ...d, [stage]: true })); } }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps
  // the house follows the story: what is highlighted
  useEffect(() => {
    useUi.getState().setCareRoom(stage <= 2 ? 'bedroom' : stage === 5 && need ? need.place : null);
    if (stage === 1) useApp.getState().selectRoom(null);
  }, [stage, need]);

  const go = (n: number) => { useUi.getState().stopPlay(); setStage(n); };
  useEffect(() => {
    useUi.getState().setStoryStage(stage);
    const q = document.querySelector<HTMLElement>('[data-testid=story-q]'); q?.focus({ preventScroll: true });
    q?.closest('.panel')?.scrollTo({ top: 0 });                               // each stage starts at its question (phones keep the sheet's scroll otherwise)
    // the camera frames what this stage is about: the whole home, his room, the route (follow camera), then the whole home again
    if (stage === 1 || stage >= 5) { useApp.getState().selectRoom(null); requestAnimationFrame(() => useView.getState().send({ kind: 'reset' })); }
  }, [stage]);
  useEffect(() => () => useUi.getState().setStoryStage(0), []);
  const leave = (to: 'free' | 'own') => {
    useUi.getState().stopPlay();
    const st = useApp.getState(); st.endTutorial();
    if (to === 'free') { st.selectHousehold('reyes'); st.enter(); router.push('/workspace'); } else router.push('/start/new');
  };

  const action = (() => {
    switch (stage) {
      case 1: return { label: t('st.1.a'), run: () => go(2) };
      case 2: return done[2] ? { label: t('st.next'), run: () => go(3) } : { label: t('st.2.a'), run: () => useApp.getState().selectRoom('bedroom') };
      case 3: return done[3] ? { label: t('st.next'), run: () => go(4) } : { label: playing ? t('st.3.moving') : routeReady ? t('st.3.a') : t('st.3.wait'), run: () => { if (!playing && routeReady) { ran.current = true; useUi.getState().play(); } }, busy: playing || !routeReady };
      case 4: return done[4] ? { label: t('st.next'), run: () => go(5) } : { label: playing ? t('st.3.moving') : t('st.4.a'), run: () => { if (!playing) { useApp.getState().setOpeningWidth('bathroom-door', 75); widened.current = true; } }, busy: playing || widened.current };
      case 5: return done[5] || !need || !candidate ? { label: t('st.next'), run: () => go(6) } : { label: t('st.5.a', { name: candidate.name.split(' ')[0], time: fmtTime(need.start) }), run: () => { const r = useApp.getState().requestHelp(need.id, candidate.id); if (r.ok) { setAskedName(candidate.name.split(' ')[0]); setDone((d) => ({ ...d, 5: true })); } } };
      case 6: return { label: t('st.6.a'), run: () => go(7) };
      default: return null;
    }
  })();

  const q = stage === 7 ? t('st.end.q') : t(`st.${stage}.q`, { name });
  return (
    <div className="story" data-testid="story" data-stage={stage}>
      <header className="story-top">
        <span className="story-mark"><Mark size={20} /> Habi<i>Tara</i></span>
        {stage <= STAGES && <span className="story-of" aria-live="polite">{t('st.of', { n: stage, total: STAGES })}</span>}
        <button className="btn link sm" onClick={() => leave('free')} data-testid="story-free">{t('st.free')}</button>
      </header>
      <h1 className="story-q" data-testid="story-q" tabIndex={-1}>{q}</h1>

      {stage === 1 && <p className="story-p">{t('st.1.p', { name, age: h.profile.age ?? '', helper })}</p>}
      {stage === 2 && <p className="story-p">{done[2] && bedroom ? t('st.2.done', { w: bedroom.w, h: bedroom.h }) : t('st.2.p')}</p>}
      {stage === 3 && (
        <>
          <p className="story-p">{done[3] ? t('st.3.stop') : t('st.3.p')}</p>
          {done[3] && route?.status === 'obstructed' && (
            <div className="story-fig" data-testid="story-figure">
              <dl className="story-measure"><div><dt>{t('ld.s2.door')}</dt><dd>60 cm</dd></div><div><dt>{t('ld.s2.chair')}</dt><dd>68 cm</dd></div><div className="bad"><dt>{t('ld.s2.diff')}</dt><dd>8 cm</dd></div></dl>
              <ClearanceDiagram clearCm={60} chairCm={68} chairLengthCm={105} title={t('st.3.q')} desc={t('st.3.note')} labels={{ opening: `${t('ld.s2.door')} 60 cm`, chair: `${t('ld.s2.chair')} 68 cm`, stop: '8 cm', approach: '' }} />
            </div>
          )}
          {done[3] && <p className="story-fine">{t('st.3.note')}</p>}
        </>
      )}
      {stage === 4 && (
        <>
          <p className="story-p">{t('st.4.p')}</p>
          <ul className="story-list"><li>{t('st.4.o1')}</li><li>{t('st.4.o2')}</li><li>{t('st.4.o3')}</li></ul>
          {done[4] && <p className="story-p" role="status" data-testid="story-whatif">{t('st.4.done')}</p>}
        </>
      )}
      {stage === 5 && (
        <>
          <p className="story-p">{done[5] ? t('st.5.done', { name: askedName }) : t('st.5.p')}</p>
          <ol className="story-day" data-testid="story-day">
            {h.tasks.filter((k) => k.place !== 'away').sort((a, b) => a.start - b.start).map((k) => {
              const who = h.caregivers.find((c) => c.id === h.assignments[k.id]), req = h.requests[k.id];
              return (
                <li key={k.id} data-open={!who ? '1' : undefined}>
                  <time>{fmtTime(k.start)}</time><span>{k.title}</span>
                  <b>{who ? who.name.split(' ')[0] : req?.status === 'requested' ? `${h.caregivers.find((c) => c.id === req.caregiverId)?.name.split(' ')[0] ?? ''} · ${t('st.5.asked')}` : t('st.5.nobody')}</b>
                </li>
              );
            })}
          </ol>
        </>
      )}
      {stage === 6 && (
        <>
          <p className="story-p">{t('st.6.p')}</p>
          <ul className="story-list" data-testid="story-review">
            <li>{t('st.6.door')}</li>
            {need && <li>{t('st.6.help', { time: fmtTime(need.start), activity: need.title.toLowerCase() })}</li>}
          </ul>
        </>
      )}
      {stage === 7 && (
        <div className="story-acts">
          <button className="btn" onClick={() => leave('own')} data-testid="story-own">{t('st.end.own')}</button>
          <button className="btn quiet" onClick={() => leave('free')} data-testid="story-end-free">{t('st.end.free')}</button>
        </div>
      )}

      {action && (
        <div className="story-acts">
          <button className="btn" onClick={action.run} disabled={'busy' in action && action.busy} data-testid="story-action">{action.label}</button>
          {stage > 1 && <button className="btn link" onClick={() => go(stage - 1)} data-testid="story-back">{t('st.back')}</button>}
        </div>
      )}
      <p className="story-fine">{t('st.fictional')}</p>
    </div>
  );
}

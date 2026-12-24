'use client';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '@/store/app';
import { useModel } from './useModel';
import { fmtTime } from '@/domain/care-seed';
import { DAY, minuteAt, offsetOf, tasksAt } from '@/domain/schedule';
import { useReducedMotion } from '@/store/prefs';
import { useT } from '@/i18n';
import { useName } from '@/i18n/useName';
import { Icon } from './Icon';
import { PeriodIcon, periodOf } from './diagrams';
import { useConflicts } from './araw/conflicts';
import { DailyTimeline } from './araw/DailyTimeline';
import { useDaySel, useSelectedTask } from './araw/selection';
import { placeName } from './care';
import './araw.css';

const T1 = DAY - 1;

/** The First 24 Hours dock: the clock, playback, and the day laid out on one axis. It starts at the homecoming time, may cross midnight, and the light, rooms and people follow the clock. */
export function Dock() {
  const t = useT(); const N = useName();
  const m = useModel(), { h } = m;
  const conflicts = useConflicts(m);
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const stRef = useRef(speed); stRef.current = speed;
  const raf = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const d0 = h.profile.homecomingMinute;
  const off = offsetOf(h.minute, d0);
  const sel = useSelectedTask(m);
  const unresolved = (id: string) => conflicts.some((c) => c.taskId === id);
  const byStart = [...h.tasks].sort((a, b) => offsetOf(a.start, d0) - offsetOf(b.start, d0));
  const period = periodOf(h.minute);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now(), acc = 0;
    const tick = (now: number) => {
      acc += (now - last) / 1000; last = now;
      if (acc > 0.05) {
        const st = useApp.getState(), hh = st.households[st.active];
        const o = offsetOf(hh.minute, hh.profile.homecomingMinute) + acc * 40 * stRef.current;      // 40 simulated minutes per second at 1x
        acc = 0;
        if (o >= T1) { setPlaying(false); st.setMinute(minuteAt(T1, hh.profile.homecomingMinute)); return; }
        st.setMinute(minuteAt(o, hh.profile.homecomingMinute));
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing]);

  // the stage above the dock follows the dock's real height (CSS in araw.css reads --dock-h)
  useEffect(() => {
    const el = box.current; if (!el) return;
    const root = document.documentElement, set = () => root.style.setProperty('--dock-h', `${el.offsetHeight}px`);
    const ro = new ResizeObserver(set); ro.observe(el); set();
    return () => { ro.disconnect(); root.style.removeProperty('--dock-h'); };
  }, []);

  const who = sel ? h.caregivers.find((c) => c.id === h.assignments[sel.id]) : null;
  const goto = (o: number) => { setPlaying(false); useDaySel.getState().set(null); useApp.getState().setMinute(minuteAt(Math.max(0, Math.min(T1, o)), d0)); };
  const pick = (id: string) => { const k = h.tasks.find((x) => x.id === id); if (!k) return; setPlaying(false); useDaySel.getState().set(id); useApp.getState().setMinute(k.start % DAY); };
  const clock = fmtTime(Math.round(h.minute / 5) * 5), periodName = t(`v4.dy.period.${period}`);

  return (
    <div className="dock" ref={box} role="group" aria-label={t('araw.timelineAria')} data-tour="timeline">
      <div className="dk-row">
        <div className="dk-time">
          <span className="clock num" data-testid="clock">{clock}</span>
          <span className="dk-period"><PeriodIcon kind={period} size={22} />{periodName}</span>
        </div>
        <div className="dk-ctl">
          <button className="btn sm quiet dk-play" onClick={() => { if (off >= T1 - 1) goto(0); setPlaying((p) => !p); }} aria-label={playing ? t('araw.pause') : t('araw.play')} disabled={reduced && false}>
            <Icon name={playing ? 'pause' : 'play'} size={16} />{playing ? t('araw.pauseShort') : t('araw.play')}
          </button>
          <span className="dk-br" aria-hidden="true" />
          <button className="ibtn" aria-label={t('araw.prev')} onClick={() => { const p = [...byStart].reverse().find((k) => offsetOf(k.start, d0) < off - 1); goto(p ? offsetOf(p.start, d0) : 0); }} data-testid="prev-activity"><Icon name="left" size={18} /></button>
          <button className="ibtn" aria-label={t('araw.next')} onClick={() => { const n = byStart.find((k) => offsetOf(k.start, d0) > off + 1); if (n) goto(offsetOf(n.start, d0)); else setPlaying(false); }} data-testid="next-activity"><Icon name="right" size={18} /></button>
          <span className="seg" role="group" aria-label={t('araw.speed')}>{[0.5, 1, 2, 4].map((x) => <button key={x} aria-pressed={speed === x} onClick={() => setSpeed(x)}>{x}×</button>)}</span>
          <button className="btn link sm" onClick={() => goto(0)} data-testid="restart-day">{t('araw.restart')}</button>
        </div>
        <p className="dk-sum">
          {sel ? <>{!tasksAt(h.tasks, h.minute).some((k) => k.id === sel.id) && <span className="muted">{t('v4.dy.next')} · </span>}<b>{N(sel.title)}</b> <span className="muted">{placeName(sel.place)}</span>{' '}
            {unresolved(sel.id) ? <span className="dy-state bad">{t('v4.dy.needs')}</span> : who ? <span className="dy-state ok">{t('v4.dy.confirmedBy', { name: who.name.split(' ')[0] })}</span> : <span className="dy-state">{t('v4.dy.noHelp')}</span>}</>
            : <span className="muted">{t('araw.quiet')}</span>}
        </p>
      </div>
      <DailyTimeline tasks={h.tasks} dayStart={d0} offset={off} selectedId={sel?.id ?? null} onScrub={goto} onSelect={pick}
        status={(k) => (k.assist === 'none' && !k.transport ? 'none' : unresolved(k.id) ? 'needs' : 'ok')}
        valueText={`${clock}, ${periodName}${m.now ? `, ${N(m.now.title)}` : ''}`} />
    </div>
  );
}

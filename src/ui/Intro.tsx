'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useUi } from '@/store/ui';
import { usePrefs, useReducedMotion } from '@/store/prefs';
import { useView, introClock } from '@/spatial/view';
import { audio } from '@/audio/AudioManager';
import { Icon } from './Icon';

// The opening, about twenty-four seconds, directed over the live 3D house (no video, one canvas that carries straight into the app).
// Prelude: a quiet choice. Then six shots: 1 the arrival (0-4) - 2 a familiar home (4-8) - 3 everyday recovery: Ernesto (8-12)
// - 4 the doorway: the modeled chair rolls and stops where the model stops it (12-17) - 5 the reveal: pull out, walls down, day light (17-21)
// - 6 the wordmark (21-24). Sound is a choice (household ambience and the chair only; no synthesized music); skip is one key away.
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const win = (t: number, a: number, b: number, c: number, d: number) => ease(seg(t, a, b)) * (1 - ease(seg(t, c, d)));
const TOTAL = 24.2;

const CAPTIONS: { text: string; a: number; b: number; c: number; d: number }[] = [
  { text: 'Tomorrow, Tatay Ernesto comes home.', a: 1.0, b: 1.9, c: 3.3, d: 3.9 },
  { text: 'Has anyone walked through his first day?', a: 9.2, b: 10.1, c: 11.6, d: 12.3 },
];

export function Intro() {
  const router = useRouter(), path = usePathname();
  // phones get the still-frame version (same scene, no real-time camera film); so does reduced motion
  const reduced = useReducedMotion() || (typeof window !== 'undefined' && window.innerWidth < 700);
  const soundPref = usePrefs((s) => s.sound);
  const root = useRef<HTMLDivElement>(null), dark = useRef<HTMLDivElement>(null), prelude = useRef<HTMLDivElement>(null), word = useRef<HTMLDivElement>(null), tagline = useRef<HTMLParagraphElement>(null);
  const caps = useRef<(HTMLParagraphElement | null)[]>([]);
  const band = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<'prelude' | 'film'>('prelude');
  const [card, setCard] = useState(0);
  const [fallback, setFallback] = useState(false);
  const done = useRef(false);

  const finish = useCallback(() => {
    if (done.current) return; done.current = true;
    introClock.current = null; useView.getState().setIntroT(-1);
    audio.environment(false); audio.stopRoll(true); useUi.getState().stopPlay();
    usePrefs.getState().set({ introSeen: true }); usePrefs.getState().setReplay(false);
    useUi.getState().setIntro('done');
    if (usePrefs.getState().sound) audio.sfx('nav-overview');
  }, []);

  useEffect(() => {
    useUi.getState().setIntro('playing');
    if (path !== '/') router.push('/');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') finish(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [finish]);
  useEffect(() => { document.documentElement.dataset.film = '1'; return () => { delete document.documentElement.dataset.film; }; }, []);

  const begin = (withSound: boolean) => {
    if (withSound) { audio.unlock(); usePrefs.getState().set({ sound: true }); } else usePrefs.getState().set({ sound: false });
    setPhase('film');
  };

  // ------------------------------------------------------------------ the film
  useEffect(() => {
    if (phase !== 'film' || reduced) return;
    let raf = 0, held = 0, last = performance.now(); const start = last;
    let started = false, played = false;
    useView.getState().setIntroT(0);
    const tick = (now: number) => {
      const dt = now - last; last = now;
      if (document.hidden) { held += dt; raf = requestAnimationFrame(tick); return; }              // pause while the tab is hidden
      let t = (now - start - held) / 1000;
      if (t < 0.4 && !useView.getState().introReady && !fallback) { held += dt; t = 0; if (held > 4500) setFallback(true); }   // preload: wait for the scene, briefly
      introClock.current = { t, mode: 'film', card: 0 };
      useView.getState().setIntroT(t);
      if (dark.current) dark.current.style.opacity = String(1 - ease(seg(t, 0.2, 2.2)));
      let bo = 0;
      CAPTIONS.forEach((c, i) => { const el = caps.current[i]; if (el) { const o = win(t, c.a, c.b, c.c, c.d); bo = Math.max(bo, o); el.style.opacity = String(o); el.style.transform = `translateY(${(1 - o) * 10}px)`; } });
      if (band.current) band.current.style.opacity = String(bo);
      if (word.current) { const o = win(t, 21.0, 22.0, 23.4, 24.2); word.current.style.opacity = String(o); word.current.style.transform = `translateY(${(1 - o) * 14}px)`; }
      if (tagline.current) tagline.current.style.opacity = String(win(t, 21.8, 22.6, 23.4, 24.2));
      if (root.current) root.current.style.pointerEvents = t > 23.5 ? 'none' : '';
      if (!started && t > 0.15) { started = true; audio.environment(true); audio.setMinute(7 * 60 + 40); }
      if (!played && t >= 12.6) { played = true; useUi.getState().play(); }
      if (t >= TOTAL) { finish(); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, reduced, fallback]);

  // ------------------------------------------------------------------ reduced-motion alternative: five still frames, opacity only
  const CARDS = ['Tomorrow, Tatay Ernesto comes home.', 'His family has been preparing for days.', 'Has anyone walked through his first day?', 'Rehearse the day before it happens.'];
  useEffect(() => {
    if (phase !== 'film' || !reduced) return;
    const c = Math.min(card + 1, 4);
    introClock.current = { t: 0, mode: 'still', card: c };
    useView.getState().setIntroT(c >= 3 ? 8 : 0);
    if (card === 2) useUi.getState().play();
    const id = setTimeout(() => { if (card < CARDS.length - 1) setCard(card + 1); else finish(); }, 3600);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, reduced, card]);

  const toggleSound = () => { const on = !soundPref; if (on) audio.unlock(); usePrefs.getState().set({ sound: on }); if (on && phase === 'film') { audio.environment(true); audio.setMinute(7 * 60 + 40); } };
  const still = reduced && phase === 'film';

  return (
    <div ref={root} className="intro" role="dialog" aria-modal="true" aria-label="Opening film. Press Escape to skip." data-testid="intro" data-phase={phase} style={{ background: 'transparent' }}>
      {phase === 'prelude' && (
        <div ref={prelude} className="prelude" data-testid="prelude">
          <div className="word" style={{ fontSize: 'clamp(3.2rem, 8vw, 6.5rem)' }}>Habi<i>Tara</i></div>
          <p className="serif-i" style={{ fontSize: 'clamp(1.2rem, 2.2vw, 1.7rem)', color: 'var(--ink-2)', margin: '.6rem 0 2.2rem' }}>Every homecoming deserves a little preparation.</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <button className="btn" onClick={() => begin(true)} autoFocus data-testid="begin-sound"><Icon name="sound" size={18} />Begin with sound</button>
            <button className="btn quiet" onClick={() => begin(false)} data-testid="begin-silent">Continue silently</button>
          </div>
          <button className="btn link" style={{ marginTop: '.8rem' }} onClick={finish} data-testid="skip-intro">Skip introduction</button>
        </div>
      )}
      {phase === 'film' && !still && <div ref={dark} className="layer" style={{ background: '#152123', pointerEvents: 'none', opacity: 1 }} />}
      {phase === 'film' && (
        <>
          <div ref={band} className="film-band" style={{ opacity: still ? (card < CARDS.length - 1 ? 1 : 0) : 0 }} />
          {!still && CAPTIONS.map((c, i) => <p key={i} ref={(el) => { caps.current[i] = el; }} className="film-cap" style={{ opacity: 0 }}>{c.text}</p>)}
          {still && card < CARDS.length - 1 && <p key={card} className="film-cap" style={{ opacity: 1 }} aria-live="polite">{CARDS[Math.min(card, CARDS.length - 1)]}</p>}
          <div className="lp" ref={word as never} style={{ opacity: still ? (card >= 3 ? 1 : 0) : 0, pointerEvents: 'none', transition: still ? 'opacity .6s linear' : undefined }}>
            <div className="word">Habi<i>Tara</i></div>
            <p ref={tagline} className="serif-i" style={{ fontSize: 'clamp(1.3rem, 2.3vw, 2rem)', color: 'var(--euc-ink)', opacity: still ? 1 : 0 }}>Rehearse the day before it happens.</p>
          </div>
          {fallback && <p className="caption small muted" style={{ bottom: '3vh' }}>The 3D view is taking a moment. Showing the plan.</p>}
          <div className="controls">
            <button className="btn quiet sm" onClick={toggleSound} aria-pressed={soundPref}><Icon name={soundPref ? 'sound' : 'mute'} size={16} />{soundPref ? 'Sound on' : 'Sound off'}</button>
            {still && <button className="btn quiet sm" onClick={() => (card < CARDS.length - 1 ? setCard(card + 1) : finish())}>Next</button>}
            <button className="btn sm" onClick={finish} data-testid="skip-film">Skip <span style={{ opacity: .7, fontWeight: 500 }}>Esc</span></button>
          </div>
        </>
      )}
    </div>
  );
}

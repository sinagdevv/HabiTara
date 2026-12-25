'use client';
import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '@/store/app';
import { usePrefs, useReducedMotion } from '@/store/prefs';
import { useT, LANGS } from '@/i18n';
import { detectWebGL } from '@/lib/webgl';
import { ClearanceDiagram } from '../diagrams/ClearanceDiagram';
import { OPENING_S, type Chapter } from './LandingScene';
import { Mark } from '../brand/Mark';
import './landing.css';

// Loaded only on capable screens: phones, Gaan and browsers without WebGL get still renders of the same scene instead.
const LandingScene = dynamic(() => import('./LandingScene').then((m) => m.LandingScene), { ssr: false });


/** The public landing page: one fixed 3D house (fictional Reyes seed) that the scroll chapters direct, with editorial text over it. */
export function Landing() {
  const t = useT(), router = useRouter();
  const lang = usePrefs((s) => s.lang), lite = usePrefs((s) => s.lite), ready = usePrefs((s) => s.ready);
  const reduced = useReducedMotion();
  const { hydrated, entered, active, households } = useApp();
  const [chapter, setChapter] = useState<Chapter>(0);
  const [moved, setMoved] = useState(false);
  const [three, setThree] = useState(false);
  const progress = useRef(0);                                                   // scroll position in chapters (0..6), read by the 3D camera every frame
  const refs = useRef<(HTMLElement | null)[]>([]);
  // V5.2 opening: plays inside this page, silently, on a first visit (or ?opening=1 / replay). Never on phones, Gaan, no-WebGL or reduced motion.
  const [opening, setOpening] = useState(false);
  const [filmT, setFilmT] = useState(0);
  const decided = useRef(false);
  const [settled, setSettled] = useState(false);                              // text waits until we know whether the opening plays (no flash)
  const endOpening = () => setOpening(false);
  useEffect(() => {
    if (decided.current || !ready || !hydrated) return;
    const q = window.matchMedia('(min-width: 900px)').matches && !usePrefs.getState().lite && detectWebGL();
    decided.current = true; setSettled(true);
    const asked = new URLSearchParams(window.location.search).get('opening') === '1';
    // V6: once per browsing session (a new tab or window plays it again; refresh and in-app navigation do not). No permanent flag.
    let seen = false; try { seen = sessionStorage.getItem('habitara:opening') === '1'; sessionStorage.setItem('habitara:opening', '1'); } catch { /* storage blocked: play once */ }
    if (q && !reduced && (asked || !seen)) {
      // the opening sets the wordmark in the page's own Newsreader: wait for it (briefly), never block the page on it
      const fonts = Promise.all(['400 40px "Newsreader Variable"', 'italic 400 40px "Newsreader Variable"'].map((f) => document.fonts.load(f)));
      Promise.race([fonts, new Promise((res) => setTimeout(res, 1500))]).catch(() => {}).then(() => { setFilmT(0); setOpening(true); });
    }
    if (asked) window.history.replaceState(null, '', window.location.pathname);
  }, [ready, hydrated]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (opening && filmT >= OPENING_S) endOpening(); }, [opening, filmT]); // eslint-disable-line react-hooks/exhaustive-deps
  // when the opening ends, keyboard and screen-reader users continue from the headline, not from a button that just disappeared
  const played = useRef(false);
  useEffect(() => { if (opening) played.current = true; else if (played.current) document.getElementById('ld-hero')?.focus({ preventScroll: true }); }, [opening]);
  useEffect(() => {
    if (!opening) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') endOpening(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [opening]);

  useEffect(() => {
    const q = window.matchMedia('(min-width: 900px)');
    const f = () => setThree(q.matches && !usePrefs.getState().lite && detectWebGL());
    f(); q.addEventListener('change', f); return () => q.removeEventListener('change', f);
  }, [lite, ready]);
  // Scroll -> chapter progress. Passive, rAF-batched, writes a ref (the 3D camera reads it each frame); React state changes only at
  // chapter boundaries. Native scrolling is untouched: no hijacking, no snapping, works the same for wheel, trackpad and touch.
  useEffect(() => {
    let raf = 0, mids: number[] = [];
    const measure = () => { mids = refs.current.filter(Boolean).map((el) => { const r = el!.getBoundingClientRect(); return r.top + window.scrollY + r.height / 2; }); };
    const update = () => {
      raf = 0; if (!mids.length) measure();
      const y = window.scrollY + window.innerHeight / 2;
      let p = 0;
      if (y <= mids[0]) p = 0; else if (y >= mids[mids.length - 1]) p = mids.length - 1;
      else { const i = mids.findIndex((m, k) => y >= m && y < mids[k + 1]); p = i + (y - mids[i]) / (mids[i + 1] - mids[i]); }
      progress.current = p;
      const ch = Math.round(p); setChapter((c) => (c === ch ? c : ch));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    const onResize = () => { measure(); onScroll(); };
    measure(); update();
    window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('resize', onResize);
    const ro = new ResizeObserver(onResize); ro.observe(document.body);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onResize); ro.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  // text enters and leaves with its section (opacity/transform only, so it never moves the layout)
  useEffect(() => {
    const io = new IntersectionObserver((es) => { for (const e of es) (e.target as HTMLElement).classList.toggle('in', e.isIntersecting); }, { threshold: 0.25 });
    refs.current.forEach((el) => el && io.observe(el)); return () => io.disconnect();
  }, []);

  const hh = hydrated && entered ? households[active] : undefined;
  const resumeName = hh ? (hh.meta.kind === 'demo' ? t(`demo.${hh.meta.id}.name`) : hh.meta.name) : '';
  const getStarted = () => router.push('/start/new');
  // the default demo is a short story about the fictional Reyes family, told with the house (/story)
  const tryDemo = () => router.push('/story');
  const revealed = !opening || filmT >= 5.5;                                // the page arrives while the camera settles

  return (
    <div className="ld" data-chapter={chapter} data-three={three ? '1' : undefined} data-opening={!revealed || !settled ? '1' : undefined} data-film={opening ? '1' : undefined}>
      <a className="skip" href="#ld-main">{t('ld.skipTo')}</a>
      <header className="ld-nav">
        <Link href="/" className="ld-mark" aria-label="HabiTara"><Mark />Habi<i>Tara</i></Link>
        <nav aria-label="HabiTara">
          <a href="#ld-s1">{t('ld.nav.experience')}</a>
          <a href="#ld-s2">{t('ld.nav.how')}</a>
        </nav>
        <div className="seg ld-lang" role="radiogroup" aria-label="Language">
          {LANGS.map((l) => <button key={l.id} role="radio" aria-checked={lang === l.id} onClick={() => usePrefs.getState().set({ lang: l.id })}>{l.id === 'en' ? 'EN' : 'FIL'}</button>)}
        </div>
      </header>

      {three && <div className="ld-stage" aria-hidden="true"><LandingScene chapter={chapter} moved={moved} reduced={reduced} progress={progress} opening={opening} onT={setFilmT} /></div>}

      {opening && <button className="btn quiet sm ld-skip" onClick={endOpening} autoFocus data-testid="ld-skip">{t('ld.skip')} <span aria-hidden="true">Esc</span></button>}

      <main id="ld-main" inert={!revealed}>
        <section className="ld-hero" ref={(el) => { refs.current[0] = el; }} data-ch="0">
          <div className="ld-copy">
            <h1 className="ld-h1" data-testid="ld-hero" id="ld-hero" tabIndex={-1}>{t('ld.hero.h')}</h1>
            <p className="ld-lede">{t('ld.hero.p')}</p>
            <div className="ld-acts">
              {hh ? <Link className="btn" href="/workspace" data-testid="ld-resume">{t('ld.continue')}</Link>
                : <button className="btn" onClick={tryDemo} data-testid="ld-demo-hero">{t('ld.story')}</button>}
              {hh ? <button className="btn quiet" onClick={tryDemo} data-testid="ld-demo-hero">{t('ld.story')}</button>
                : <button className="btn quiet" onClick={getStarted} data-testid="ld-enter">{t('ld.setup')}</button>}
            </div>
            {hh && <p className="ld-fine">{t('ld.resumeName', { name: resumeName })} · <button className="btn link sm" onClick={getStarted} data-testid="ld-enter">{t('ld.setup')}</button></p>}
            <p className="ld-fine">{t('ld.fictional')}</p>
          </div>
          {!three && <Still name="reyes" alt={t('ld.fictional')} />}
        </section>

        <Chapter n={1} refs={refs} k={t('ld.s1.k')} h={t('ld.s1.h')} id="ld-s1"><p>{t('ld.s1.p')}</p></Chapter>

        <Chapter n={2} refs={refs} k={t('ld.s2.k')} h={t('ld.s2.h')} id="ld-s2">
          <p>{t('ld.s2.p')}</p>
          <dl className="ld-measure" data-testid="ld-measure">
            <div><dt>{t('ld.s2.door')}</dt><dd>60 cm</dd></div>
            <div><dt>{t('ld.s2.chair')}</dt><dd>68 cm</dd></div>
            <div className="bad"><dt>{t('ld.s2.diff')}</dt><dd>8 cm</dd></div>
          </dl>
          <div className="ld-diagram">
            <ClearanceDiagram clearCm={60} chairCm={68} chairLengthCm={105} title={t('ld.s2.h')} desc={t('ld.s2.note')}
              labels={{ opening: `${t('ld.s2.door')} 60 cm`, chair: `${t('ld.s2.chair')} 68 cm`, stop: `8 cm`, approach: '' }} replayKey={chapter === 2 ? 1 : 0} />
          </div>
          <p className="ld-fine">{t('ld.s2.note')}</p>
        </Chapter>

        <Chapter n={3} refs={refs} k={t('ld.s3.k')} h={t('ld.s3.h')}>
          <p>{t('ld.s3.p')}</p>
          {three && <button className="btn quiet sm" aria-pressed={moved} onClick={() => setMoved((m) => !m)} data-testid="ld-move">{moved ? t('ld.s3.undo') : t('ld.s3.try')}</button>}
          {moved && <p className="ld-fine" role="status">{t('ld.s3.moved')}</p>}
        </Chapter>

        <Chapter n={4} refs={refs} k={t('ld.s4.k')} h={t('ld.s4.h')}>
          <p>{t('ld.s4.p')}</p>
          <ul className="ld-list"><li>{t('ld.s4.a1')}</li><li>{t('ld.s4.a2')}</li><li>{t('ld.s4.a3')}</li></ul>
        </Chapter>

        <Chapter n={5} refs={refs} k={t('ld.s5.k')} h={t('ld.s5.h')} wide>
          <p>{t('ld.s5.p')}</p>
          <ul className="ld-homes">
            {(['reyes', 'santos', 'delacruz'] as const).map((k) => <li key={k}><Still name={k} alt={t(`ld.hh.${k}`)} /><span>{t(`ld.hh.${k}`)}</span></li>)}
          </ul>
          <ul className="ld-feats"><li>{t('ld.feat.gaan')}</li><li>{t('ld.feat.fil')}</li><li>{t('ld.feat.own')}</li><li>{t('ld.feat.local')}</li></ul>
        </Chapter>

        <section className="ld-end" ref={(el) => { refs.current[6] = el; }} data-ch="6">
          <h2 className="ld-h1">{t('ld.s6.h')}</h2>
          <div className="ld-acts">
            <button className="btn" onClick={tryDemo} data-testid="ld-demo">{t('ld.story')}</button>
            <Link className="btn quiet" href="/start/new" data-testid="ld-create">{t('ld.setup')}</Link>
            {hh && <Link className="btn quiet" href="/workspace">{t('ld.resume')}</Link>}
          </div>
          <p className="ld-fine">{t('ld.foot')}</p>
        </section>
      </main>
    </div>
  );
}

function Chapter({ n, refs, k, h, id, wide, children }: { n: number; refs: React.MutableRefObject<(HTMLElement | null)[]>; k: string; h: string; id?: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <section className={`ld-ch${wide ? ' wide' : ''}`} id={id} ref={(el) => { refs.current[n] = el; }} data-ch={n} data-testid={`ld-ch-${n}`}>
      <div className="ld-copy">
        <p className="ld-k">{k}</p>
        <h2 className="ld-h2">{h}</h2>
        {children}
      </div>
    </section>
  );
}

// eslint-disable-next-line @next/next/no-img-element
const Still = ({ name, alt }: { name: string; alt: string }) => <img className="ld-still" src={`/previews/${name}.webp`} alt={alt} width={640} height={420} loading="lazy" decoding="async" />;


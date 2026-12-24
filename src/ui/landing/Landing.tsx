'use client';
import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '@/store/app';
import { usePrefs, useReducedMotion } from '@/store/prefs';
import { useUi } from '@/store/ui';
import { useT, LANGS } from '@/i18n';
import { detectWebGL } from '@/lib/webgl';
import { ClearanceDiagram } from '../diagrams/ClearanceDiagram';
import type { Chapter } from './LandingScene';
import './landing.css';

// Loaded only on capable screens: phones, Gaan and browsers without WebGL get still renders of the same scene instead.
const LandingScene = dynamic(() => import('./LandingScene').then((m) => m.LandingScene), { ssr: false });

// section -> camera chapter: 1 whole house, 2 the bathroom door, 3 living/dining, 4 bedroom + helpers, 5 overview
const CH: Record<number, Chapter> = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4 };

/** The public landing page: one fixed 3D house (fictional Reyes seed) that the scroll chapters direct, with editorial text over it. */
export function Landing() {
  const t = useT(), router = useRouter();
  const lang = usePrefs((s) => s.lang), lite = usePrefs((s) => s.lite), ready = usePrefs((s) => s.ready);
  const reduced = useReducedMotion();
  const { hydrated, entered, active, households } = useApp();
  const [chapter, setChapter] = useState<Chapter>(0);
  const [moved, setMoved] = useState(false);
  const [three, setThree] = useState(false);
  const [shift, setShift] = useState(0);
  const refs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const q = window.matchMedia('(min-width: 900px)');
    const f = () => { setThree(q.matches && !usePrefs.getState().lite && detectWebGL()); setShift(q.matches ? 0.2 : 0); };
    f(); q.addEventListener('change', f); return () => q.removeEventListener('change', f);
  }, [lite, ready]);
  useEffect(() => {
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setChapter(Number((e.target as HTMLElement).dataset.ch) as Chapter); }, { rootMargin: '-45% 0px -45% 0px' });
    refs.current.forEach((el) => el && io.observe(el)); return () => io.disconnect();
  }, []);

  const hh = hydrated && entered ? households[active] : undefined;
  const resumeName = hh ? (hh.meta.kind === 'demo' ? t(`demo.${hh.meta.id}.name`) : hh.meta.name) : '';
  // the film plays over the app's own stage at '/', so it mounts once there (never on this page)
  const watch = () => { usePrefs.getState().setReplay(true); useUi.getState().setIntro('playing'); router.push('/'); };
  const enter = () => router.push(hh ? '/' : '/start');

  return (
    <div className="ld" data-chapter={chapter} data-three={three ? '1' : undefined}>
      <a className="skip" href="#ld-main">{t('ld.skipTo')}</a>
      <header className="ld-nav">
        <Link href="/welcome" className="ld-mark" aria-label="HabiTara">Habi<i>Tara</i></Link>
        <nav aria-label="HabiTara">
          <a href="#ld-s1">{t('ld.nav.experience')}</a>
          <a href="#ld-s2">{t('ld.nav.how')}</a>
        </nav>
        <div className="seg ld-lang" role="radiogroup" aria-label="Language">
          {LANGS.map((l) => <button key={l.id} role="radio" aria-checked={lang === l.id} onClick={() => usePrefs.getState().set({ lang: l.id })}>{l.id === 'en' ? 'EN' : 'FIL'}</button>)}
        </div>
        <button className="btn sm" onClick={enter} data-testid="ld-enter-nav">{t('ld.enter')}</button>
      </header>

      {three && <div className="ld-stage" aria-hidden="true"><LandingScene chapter={chapter} moved={moved} reduced={reduced} shift={0} /></div>}

      <main id="ld-main">
        <section className="ld-hero" ref={(el) => { refs.current[0] = el; }} data-ch="0">
          <div className="ld-copy">
            <h1 className="ld-h1" data-testid="ld-hero">{t('ld.hero.h')}</h1>
            <p className="ld-lede">{t('ld.hero.p')}</p>
            <div className="ld-acts">
              <button className="btn" onClick={enter} data-testid="ld-enter">{t('ld.enter')}</button>
              <button className="btn quiet" onClick={watch} data-testid="ld-watch">{t('ld.watch')}</button>
            </div>
            {hh && <Link className="btn link ld-resume" href="/" data-testid="ld-resume">{t('ld.resumeName', { name: resumeName })}</Link>}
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

        <section className="ld-end" ref={(el) => { refs.current[6] = el; }} data-ch="5">
          <h2 className="ld-h1">{t('ld.s6.h')}</h2>
          <div className="ld-acts">
            <Link className="btn" href="/start" data-testid="ld-demo">{t('ld.s6.demo')}</Link>
            <Link className="btn quiet" href="/start/new" data-testid="ld-create">{t('ld.s6.create')}</Link>
            {hh && <Link className="btn quiet" href="/">{t('ld.resume')}</Link>}
          </div>
          <p className="ld-fine">{t('ld.foot')}</p>
        </section>
      </main>
    </div>
  );
}

function Chapter({ n, refs, k, h, id, wide, children }: { n: number; refs: React.MutableRefObject<(HTMLElement | null)[]>; k: string; h: string; id?: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <section className={`ld-ch${wide ? ' wide' : ''}`} id={id} ref={(el) => { refs.current[n] = el; }} data-ch={CH[n]} data-testid={`ld-ch-${n}`}>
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

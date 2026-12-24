'use client';
import { useRef, useState, type KeyboardEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useApp } from '@/store/app';
import { DEMO_IDS } from '@/store/model';
import { usePrefs } from '@/store/prefs';
import { useUi } from '@/store/ui';
import { useT } from '@/i18n';
import './entry.css';

type Demo = (typeof DEMO_IDS)[number];

/** First launch, after the opening film: pick a family story, create a household, or continue. Pre-rendered stills of the real miniatures (public/previews, made by scripts/previews.mjs); no live 3D here. */
export function EntryPage() {
  const t = useT(), router = useRouter();
  const households = useApp((s) => s.households), order = useApp((s) => s.order), prefs = usePrefs();
  const [sel, setSel] = useState<Demo>('santos');
  const radios = useRef<Record<string, HTMLButtonElement | null>>({});
  const existing = order.filter((id) => !(DEMO_IDS as string[]).includes(id) && households[id]);
  const open = (id: string, guided = false) => {
    const st = useApp.getState();
    st.selectHousehold(id); st.enter();
    if (guided) useUi.getState().setTour(true);
    router.push('/workspace');
  };
  const move = (e: KeyboardEvent, i: number) => {
    const next = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? DEMO_IDS.length - 1 : null;
    if (next == null) return;
    e.preventDefault();
    const k = DEMO_IDS[(next + DEMO_IDS.length) % DEMO_IDS.length];
    setSel(k); radios.current[k]?.focus();
  };
  const name = t(`demo.${sel}.name`);
  return (
    <div className="entry">
      <div className="entry-copy">
        <div className="entry-head">
          <h1 className="h1">{t('entry.title')}</h1>
          <p className="lede">{t('entry.sub')}</p>
        </div>

        <section aria-labelledby="entry-demo" className="entry-block">
          <h2 className="h3" id="entry-demo">{t('v4.hm.ch.explore')}</h2>
          <div className="entry-list" role="radiogroup" aria-label={t('v4.hm.ch.stories')}>
            {DEMO_IDS.map((k, i) => (
              <button key={k} ref={(el) => { radios.current[k] = el; }} role="radio" aria-checked={sel === k} tabIndex={sel === k ? 0 : -1} className="entry-row" data-testid={`demo-${k}`}
                onClick={() => setSel(k)} onKeyDown={(e) => move(e, i)}>
                <span className="entry-name">{t(`demo.${k}.name`)}</span>
                <span className="entry-res">{t(`v4.hm.ch.${k}`)}</span>
              </button>
            ))}
          </div>
          <div className="row">
            <button className="btn" onClick={() => open(sel)} data-testid="open-demo">{t('v4.hm.ch.start')}</button>
            <button className="btn quiet" onClick={() => open(sel, true)} data-testid="guided-demo">{t('v4.hm.ch.tour')}</button>
          </div>
        </section>

        <section aria-label={t('v4.hm.ch.create')} className="entry-block entry-create">
          <Link href="/start/new" className="btn quiet" data-testid="create-household">{t('v4.hm.ch.create')}</Link>
          <p className="small muted">{t('v4.hm.ch.createNote')}</p>
        </section>

        {existing.length > 0 && (
          <section aria-labelledby="entry-existing" className="entry-block">
            <h2 className="h3" id="entry-existing">{t('v4.hm.ch.continue')}</h2>
            <ul className="entry-existing">
              {existing.map((id) => {
                const h = households[id], pending = h.meta.setup !== 'complete';
                return (
                  <li key={id} className="row sp">
                    <span><b>{h.meta.name}</b>{h.profile.preferredName && <span className="muted"> · {h.profile.preferredName}</span>}</span>
                    {pending ? <Link className="btn quiet sm" href={`/start/new?resume=${id}`}>{t('entry.resume')}</Link> : <button className="btn quiet sm" onClick={() => open(id)}>{t('entry.open')}</button>}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <div className="entry-foot">
          <div className="seg" role="group" aria-label={t('entry.language')}>
            <button aria-pressed={prefs.lang === 'en'} onClick={() => prefs.set({ lang: 'en' })} lang="en">English</button>
            <button aria-pressed={prefs.lang === 'fil'} onClick={() => prefs.set({ lang: 'fil' })} lang="fil">Filipino</button>
          </div>
          <label className="entry-lite"><input type="checkbox" checked={prefs.lite} onChange={(e) => prefs.set({ lite: e.target.checked })} /><span><b>{t('v4.hm.ch.lite')}</b><small>{t('v4.hm.ch.liteNote')}</small></span></label>
        </div>
      </div>

      <figure className="entry-stage" data-testid="entry-preview">
        <div className="entry-pic">
          {DEMO_IDS.map((k) => (
            // eslint-disable-next-line @next/next/no-img-element -- pre-rendered local still; the active one carries the text alternative
            <img key={k} src={`/previews/${k}.webp`} width={960} height={640} alt={sel === k ? t('v4.hm.ch.alt', { name }) : ''} aria-hidden={sel === k ? undefined : true} data-active={sel === k} decoding="async" />
          ))}
        </div>
        <figcaption aria-live="polite">
          <b>{name}</b>
          <span>{t(`demo.${sel}.residence`)}</span>
        </figcaption>
        <p className="small muted entry-notice">{t('v4.hm.ch.notice')}</p>
      </figure>
    </div>
  );
}

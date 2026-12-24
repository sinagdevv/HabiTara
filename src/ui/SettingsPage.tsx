'use client';
import { useEffect, useState } from 'react';
import { useApp } from '@/store/app';
import { usePrefs, DEFAULT_PREFS, type Prefs } from '@/store/prefs';
import { useUi } from '@/store/ui';
import { clearOwn, ownKeys, key, read } from '@/store/storage';
import { Icon } from './Icon';
import { audio } from '@/audio/AudioManager';
import { LanguageBlock, HouseholdsBlock, DemoBlock } from './settings/blocks';

function Seg<T extends string | number>({ label, value, opts, onChange }: { label: string; value: T; opts: { v: T; t: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="field" role="radiogroup" aria-label={label}>
      <span>{label}</span>
      <div className="seg" style={{ justifySelf: 'start' }}>{opts.map((o) => <button key={String(o.v)} role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)}>{o.t}</button>)}</div>
    </div>
  );
}
const Block = ({ id, title, children, note }: { id: string; title: string; children: React.ReactNode; note?: string }) => (
  <section className="cols-2 set-block" aria-labelledby={id} style={{ borderTop: '1px solid var(--line)', paddingTop: '1.6rem' }}>
    <div><h2 id={id} className="h2" style={{ fontSize: '1.55rem' }}>{title}</h2>{note && <p className="small muted" style={{ marginTop: '.4rem', maxWidth: '26ch' }}>{note}</p>}</div>
    <div className="stack-l">{children}</div>
  </section>
);

export function SettingsPage() {
  const p = usePrefs(), set = usePrefs.getState().set, ui = useUi();
  const st = useApp.getState(), active = useApp((s) => s.active), role = useApp((s) => s.role);
  const [keys, setKeys] = useState<{ k: string; n: number }[]>([]);
  useEffect(() => { setKeys(ownKeys().map((k) => ({ k, n: (localStorage.getItem(k) ?? '').length }))); }, [active, p.theme]);
  const up = <K extends keyof Prefs>(k: K) => (v: Prefs[K]) => set({ [k]: v } as Partial<Prefs>);

  const wipe = () => ui.ask({
    title: 'Remove HabiTara data from this browser?',
    body: '<p>This removes <b>everything</b> HabiTara saved in this browser: the demonstrations, <b>households you created, their reminders and care history</b>, and role data. Only HabiTara’s own entries are removed. Your appearance and accessibility settings are kept. To reset only the fictional demonstrations, use Demo mode instead.</p>',
    action: 'Remove data', run: () => { clearOwn(['prefs']); st.resetDemo('reyes'); st.resetTutorial(); st.say('HabiTara data removed from this browser.'); },
  });
  const exportJson = () => {
    const s = useApp.getState();
    const blob = new Blob([JSON.stringify({ app: 'HabiTara', version: 1, fictional: true, dataset: s.active, data: s.households[s.active] }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `habitara-${s.active}.json`; a.click(); URL.revokeObjectURL(a.href);
  };

  return (
    <div className="wrap">
      <header><h1 className="h1" style={{ fontSize: 'clamp(2.2rem,3vw+1rem,3.4rem)' }}>Settings</h1>
        <p className="lede" style={{ maxWidth: '44ch', marginTop: '.8rem' }}>Make the house comfortable to look at, and decide what you keep.</p></header>

      <Block id="s-app" title="Appearance" note="Everything here is kept when you reset the demonstration.">
        <Seg label="Theme" value={p.theme} opts={[{ v: 'light', t: 'Porcelain' }, { v: 'evening', t: 'Evening' }]} onChange={up('theme')} />
        <Seg label="Text size" value={p.textScale} opts={[{ v: 100, t: 'Standard' }, { v: 112, t: 'Larger' }, { v: 125, t: 'Largest' }]} onChange={up('textScale')} />
        <Seg label="Contrast" value={p.contrast} opts={[{ v: 'standard', t: 'Standard' }, { v: 'high', t: 'High' }]} onChange={up('contrast')} />
      </Block>

      <Block id="s-acc" title="Accessibility" note="The whole app works with a keyboard. See Help for the shortcuts.">
        <Seg label="Motion" value={p.motion} opts={[{ v: 'system', t: 'Follow my device' }, { v: 'reduce', t: 'Reduce' }, { v: 'full', t: 'Full' }]} onChange={up('motion')} />
        <p className="small muted measure">Reduced motion removes the opening film’s movement, makes camera moves instant, and jumps the wheelchair straight to where it stops. Nothing is lost: every result is still shown.</p>
        <label className="check"><input type="checkbox" checked={p.roomLabels} onChange={(e) => set({ roomLabels: e.target.checked })} /><span>Show every room name in 3D<small>The floor plan always shows them.</small></span></label>
      </Block>

      <Block id="s-cam" title="Camera" note="The camera never turns by itself. It only moves when you ask.">
        <Seg label="Walls in the 3D view" value={p.cutaway} opts={[{ v: 'auto', t: 'Cut away near walls' }, { v: 'down', t: 'Always low' }, { v: 'up', t: 'Always full height' }]} onChange={up('cutaway')} />
        <Seg label="Graphics" value={p.quality} opts={[{ v: 'auto', t: 'Automatic' }, { v: 'low', t: 'Performance' }, { v: 'balanced', t: 'Balanced' }, { v: 'high', t: 'High quality' }]} onChange={up('quality')} />
        <label className="check"><input type="checkbox" checked={p.shadows} onChange={(e) => set({ shadows: e.target.checked })} /><span>Shadows<small>Soft sun shadows. Turn off on older devices.</small></span></label>
        <p className="small muted measure">Automatic lowers shadow detail and pixel density if the view struggles. Light is a good choice for older phones and laptops.</p>
      </Block>

      <Block id="s-units" title="Measurement units" note="The model always works in centimetres. This only changes how numbers are shown.">
        <Seg label="Show dimensions in" value={p.units} opts={[{ v: 'cm', t: 'Centimetres' }, { v: 'in', t: 'Inches' }]} onChange={up('units')} />
      </Block>

      <Block id="s-sound" title="Sound" note="Optional and original. Everything stays understandable with sound off.">
        <label className="check"><input type="checkbox" checked={p.sound} onChange={(e) => { if (e.target.checked) audio.unlock(); set({ sound: e.target.checked }); if (e.target.checked) setTimeout(() => audio.motif('open'), 80); }} data-testid="sound-toggle" /><span>Sound on<small>Warm, quiet and made in your browser from sine waves and filtered noise. Nothing is downloaded or recorded.</small></span></label>
        {([['vMaster', 'Master volume', 'ui'], ['vMusic', 'Music', 'music'], ['vEnv', 'Environment (rolling, rooms, birds)', 'env'], ['vUi', 'Interface sounds', 'ui']] as const).map(([k, label, bus]) => (
          <label key={k} className="field">{label}
            <input type="range" min={0} max={1} step={0.05} value={p[k]} aria-label={label} onChange={(e) => set({ [k]: Number(e.target.value) } as Partial<Prefs>)} onPointerUp={() => k !== 'vMaster' && audio.preview(bus)} disabled={!p.sound} /></label>
        ))}
        <div className="row"><button className="btn quiet sm" onClick={() => audio.preview('music')} disabled={!p.sound}>Hear the motif</button></div>
      </Block>

      <Block id="s-motion" title="The opening" note="A short film that sets the scene. It plays once.">
        <div className="row"><button className="btn quiet" onClick={() => { usePrefs.getState().setReplay(true); useUi.getState().setIntro('playing'); }}><Icon name="play" size={16} />Replay the opening</button></div>
        <label className="check"><input type="checkbox" checked={p.cinematic} onChange={(e) => set({ cinematic: e.target.checked })} /><span>Cinematic camera movement<small>Gentle drift on the Overview and camera moves that follow the chair. Off keeps the camera still unless you move it.</small></span></label>
      </Block>

      <LanguageBlock />
      <HouseholdsBlock />
      <DemoBlock />

      <Block id="s-data" title="Data management" note="Local only. There is no account and nothing leaves this browser.">
        <div className="row"><button className="btn quiet" onClick={exportJson}>Export this dataset (JSON)</button><button className="btn quiet" onClick={wipe}>Remove HabiTara data from this browser</button></div>
        <details><summary className="small" style={{ cursor: 'pointer' }}>What is stored ({keys.length} entries)</summary>
          <ul className="small stack" style={{ marginTop: '.6rem' }}>{keys.map((x) => <li key={x.k}><code>{x.k}</code> <span className="faint">{Math.round(x.n / 100) / 10} KB</span></li>)}</ul>
          <p className="small muted" style={{ marginTop: '.5rem' }}>All entries use the <code>{key('')}</code> prefix and are versioned. The app never clears storage it did not create. {typeof window !== 'undefined' && read('prefs', null) ? '' : ''}</p></details>
        <button className="btn link sm" onClick={() => set({ ...DEFAULT_PREFS, introSeen: true })}>Restore default settings</button>
      </Block>

      <Block id="s-credits" title="Credits and licenses" note="Everything you see is original or open-licensed. Nothing is paid or fetched from elsewhere.">
        <ul className="list tight small">
          <li><b>Newsreader</b> (headings), Production Type, <a href="/licenses/newsreader-OFL.txt">SIL Open Font License 1.1</a>. Bundled locally.</li>
          <li><b>Manrope</b> (interface), Mikhail Sharanda, <a href="/licenses/manrope-OFL.txt">SIL Open Font License 1.1</a>. Bundled locally.</li>
          <li><b>three.js</b>, <b>React Three Fiber</b>, <b>drei</b>, <b>Zustand</b>, <b>Motion</b>, <b>Next.js</b>, <b>React</b>: MIT licenses. See each package’s LICENSE in <code>node_modules</code>.</li>
          <li><b>The house, furniture, wheelchair and figure</b>: original procedural geometry written for this project. No external 3D models, images or textures. Wood, tile and plaster textures are drawn in code.</li>
          <li><b>The opening’s ambient sound</b> is generated in the browser from sine waves; no recording is used.</li>
          <li><b>People and places</b> are fictional. Any resemblance to real people, patients or clinics is coincidence.</li>
        </ul>
      </Block>
    </div>
  );
}

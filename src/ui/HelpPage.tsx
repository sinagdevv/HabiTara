'use client';
import { useUi } from '@/store/ui';
import { useApp } from '@/store/app';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { usePrefs } from '@/store/prefs';
import { showMe } from './showMe';

const KEYS: [string, string][] = [
  ['Arrow keys', 'Turn the camera. With a movable object selected, move it 10 cm (hold Shift for 1 cm, Alt for 50 cm)'],
  ['R', 'Turn the selected object 90°'], ['+ and −', 'Zoom'], ['Q and E', 'Turn the camera left and right'], ['W A S D', 'Move the view'],
  ['I, T, 0', 'Isometric view, top-down view, reset the camera'], ['1 to 7', 'Focus a room'], ['V', 'Switch between 3D and the plan'], ['M', 'Show or hide measurements'],
  ['Ctrl+Z, Ctrl+Y', 'Undo and redo a rearrangement'], ['Esc', 'Deselect'], ['Alt+←, Alt+→', 'Previous and next step in the guided story'],
];
const LABELS: [string, string][] = [
  ['No obstruction found in this model', 'In the geometric model, a rectangle of the recorded size can travel from the start to the destination. It says nothing about safety or about any person’s ability.'],
  ['Modeled obstruction', 'The modeled chair cannot pass a gap that is narrower than its recorded width, or a step higher than the recorded threshold.'],
  ['Missing measurements', 'A route exists, but something nearby, such as turning space, needs to be measured in the real home.'],
  ['Professional review needed', 'The finding involves the building itself (a doorway, a step) or a hypothetical change to it. Only the care team can say what to do.'],
];

const TOPICS: { id: string; title: string; text: string; path: string; sel?: string; before?: string }[] = [
  { id: 'start', title: 'Getting started', text: 'The Overview shows the house. Begin the rehearsal, or explore the home first.', path: '/', sel: '[data-tour=begin]' },
  { id: 'explore', title: 'Exploring the home', text: 'Choose a room from the list or click it in the house. The camera moves there and nearby walls lower.', path: '/home', sel: '[data-tour=rooms]' },
  { id: 'controls', title: 'Understanding 3D controls', text: 'Drag to turn, scroll or pinch to zoom, right-drag to move. The toolbar and keyboard do the same. The camera never turns by itself unless you allow the Overview drift.', path: '/home', sel: '[data-tour=tools]' },
  { id: 'plan', title: 'Understanding the floor plan', text: 'The plan is drawn from the same model as the 3D house. Walls are solid, door arcs show swing, dashed lines are routes.', path: '/home', sel: '[data-tour=tools]', before: 'plan' },
  { id: 'furniture', title: 'Moving furniture', text: 'Select an object, then drag it, press the arrow keys, or use the arrow buttons. R turns it. Positions inside walls or on other furniture are refused.', path: '/home', sel: '[data-tour=stage]', before: 'dining' },
  { id: 'rehearse', title: 'Running a rehearsal', text: 'Pick a journey and press Begin journey. Pause, resume or replay it.', path: '/rehearse', sel: '[data-testid=run-route]' },
  { id: 'measure', title: 'Understanding measurements', text: 'A finding shows the recorded value and the modeled chair side by side, and what is permanent architecture versus movable furniture.', path: '/rehearse', sel: '[data-testid=route-result]' },
  { id: 'compare', title: 'Comparing layouts', text: 'After moving furniture, compare the original and proposed layouts with linked cameras.', path: '/home', sel: '[data-tour=compare]' },
  { id: 'carers', title: 'Managing caregivers', text: 'See who is marked available and suitable. A request becomes an assignment only when the person says yes.', path: '/care', sel: '[data-testid=tasks-table]' },
  { id: 'day', title: 'Reviewing the first 24 hours', text: 'Drag or play the timeline. Light, rooms and people follow the clock.', path: '/day', sel: '[data-tour=timeline]' },
  { id: 'flag', title: 'Flagging concerns', text: 'Add a finding to your care team review from the rehearsal screen or the Review page.', path: '/rehearse', sel: '[data-testid=flag-route]' },
  { id: 'switch', title: 'Switching workspaces', text: 'Family and Care team are two views of the same fictional data. This is a simulated switch, not a login.', path: '/', sel: '[data-tour=role]' },
  { id: 'demo', title: 'Using Demo Mode', text: 'The demonstration is a complete fictional household you can change freely.', path: '/settings', sel: '#s-demo' },
  { id: 'reset', title: 'Resetting the demonstration', text: 'Restart live demonstration restores everything and replays the opening.', path: '/settings', sel: '[data-testid=restart-live]' },
];

export function HelpPage() {
  const ui = useUi();
  const router = useRouter();
  const go = (t: (typeof TOPICS)[number]) => showMe((p) => router.push(p), t.path, t.sel, () => {
    const st = useApp.getState();
    if (t.before === 'plan') st.setView('2d'); else if (t.id === 'controls') st.setView('3d');
    if (t.before === 'dining') { st.setView('3d'); st.selectRoom('dining'); st.selectObject('dining-set'); }
  });
  return (
    <div className="wrap">
      <header><h1 className="h1" style={{ fontSize: 'clamp(2.2rem,3vw+1rem,3.4rem)' }}>Help</h1>
        <p className="lede" style={{ maxWidth: '46ch', marginTop: '.8rem' }}>HabiTara helps a family rehearse the first day home, in a model of their house, and gives them better questions for the care team.</p>
        <div className="row" style={{ marginTop: '1rem' }}><button className="btn" onClick={() => { useApp.getState().startTutorial(); ui.setTour(true); }}>Start “Ernesto’s first day”</button><button className="btn quiet" onClick={() => { usePrefs.getState().setReplay(true); ui.setIntro('playing'); }} data-testid="replay-opening">Replay the opening</button><Link href="/settings" className="btn quiet">Settings</Link></div></header>

      <section aria-labelledby="topics"><h2 id="topics" className="h2" style={{ marginBottom: '.7rem' }}>How do I…</h2>
        <ul className="list" data-testid="help-topics">{TOPICS.map((t) => (
          <li key={t.id} className="row sp" style={{ alignItems: 'flex-start' }}><div style={{ flex: 1, minWidth: '14rem' }}><b>{t.title}</b><p className="small muted">{t.text}</p></div>
            <button className="btn quiet sm" onClick={() => go(t)} data-testid={`show-${t.id}`}>Show me</button></li>))}</ul></section>

      <section className="cols-2" style={{ alignItems: 'start' }}>
        <div><h2 className="h2" style={{ marginBottom: '.7rem' }}>What the results mean</h2>
          <dl className="stack-l">{LABELS.map(([a, b]) => <div key={a}><dt><b>{a}</b></dt><dd style={{ margin: '.2rem 0 0' }} className="small muted">{b}</dd></div>)}</dl>
          <p className="small" style={{ marginTop: '1rem' }}>The model is a simplified rectangle moving on a plan, with 5 cm steps and about 1 cm of refinement. Gaps within about a centimetre of the chair’s width are reported cautiously. It does not know about door swings in use, soft floors, ramps, or anything else it was not told.</p></div>
        <div><h2 className="h2" style={{ marginBottom: '.7rem' }}>Keyboard</h2>
          <table className="table"><tbody>{KEYS.map(([k, v]) => <tr key={k}><td style={{ whiteSpace: 'nowrap' }}><kbd style={{ font: 'inherit', fontWeight: 700 }}>{k}</kbd></td><td className="small">{v}</td></tr>)}</tbody></table>
          <p className="small muted" style={{ marginTop: '.6rem' }}>On a touch screen, select an object and use the arrow buttons that appear above the toolbar, or drag it.</p></div>
      </section>

      <section><h2 className="h2" style={{ marginBottom: '.7rem' }}>What this is not</h2>
        <ul className="stack small measure" style={{ listStyle: 'disc', paddingLeft: '1.2rem' }}>
          <li>It is not a medical device, an electronic health record or a hospital system. It has no accounts and no server.</li>
          <li>It never approves a discharge, gives a readiness score, or recommends treatment, exercises or medicine.</li>
          <li>Every person, number and instruction is fictional. Wheelchair width and door openings are demonstration inputs.</li>
          <li>Moving furniture here is a what-if. Structural changes are only ever hypothetical and need professional review.</li>
          <li>The teach-back check is rule-based. It compares dates, times and key details and refers anything uncertain to a professional. It does not use AI.</li>
        </ul>
      </section>
    </div>
  );
}

'use client';
import { useState } from 'react';
import { useApp } from '@/store/app';
import { can, whyNot } from '@/domain/permissions';
import { INSTRUCTIONS } from '@/domain/instructions-seed';
import { compareResponse, renderHighlights, type Instruction } from '@/domain/teachback';
import { useModel } from './useModel';
import { Icon } from './Icon';
import { Disclaimer } from './kit';

const EXAMPLES: Record<string, string[]> = {
  followup: ['Babalik po kami sa December 30 ng 9 PM.', 'Sa ika-30 ng Disyembre, alas-nuebe ng umaga po, pupunta kami sa rehab clinic dala ang discharge folder.'],
  'rehab-visit': ['Alas-diyes ng umaga po, may magbabantay kay Tatay.', 'At 10 AM, I think. Someone stays nearby.'],
  questions: ['Magtatanong po kami kay Nurse Bea bago ang appointment.'],
};

export function InstructionsPage() {
  const m = useModel();
  return (
    <div className="wrap">
      <header>
        <h1 className="h1" style={{ fontSize: 'clamp(2.2rem,3vw+1rem,3.4rem)' }}>In your own words</h1>
        <p className="lede" style={{ maxWidth: '48ch', marginTop: '.8rem' }}>Nurse Bea shares a few instructions. Tell her what you understood, in English, Filipino or Taglish. We compare dates, times and key details side by side and turn any difference into a question for her.</p>
        <p className="small muted" style={{ marginTop: '.6rem', maxWidth: '58ch' }}>This is a rule-based check, not AI. It reads dates and times and looks for the key details. It does not interpret medical meaning, and it never gives medical advice.</p>
      </header>
      {INSTRUCTIONS.map((i) => <Card key={i.id} ins={i} m={m} />)}
      <Disclaimer>Anything that sounds uncertain, or that touches on medicine or treatment, is referred back to the care team. The sample instructions are fictional.</Disclaimer>
    </div>
  );
}

function Card({ ins, m }: { ins: Instruction; m: ReturnType<typeof useModel> }) {
  const { h } = m, st = useApp.getState(), role = useApp((s) => s.role);
  const saved = h.responses[ins.id];
  const [text, setText] = useState(saved?.text ?? '');
  const [checked, setChecked] = useState(!!saved);
  const result = saved ? compareResponse(ins, saved.text) : null;
  const ok = can(role, 'respond-instruction');
  const asked = new Set(h.questions.map((q) => q.text));
  return (
    <section className="cols-2" style={{ alignItems: 'start' }} aria-labelledby={`h-${ins.id}`} data-testid={`teach-${ins.id}`}>
      <div className="stack-l">
        <div>
          <h2 id={`h-${ins.id}`} className="h2" style={{ fontSize: '1.6rem' }}>{ins.title}</h2>
          <p className="small muted" style={{ margin: '.2rem 0 .8rem' }}>What {ins.source} recorded</p>
          <p className="quote-box" lang="en">{ins.text}</p>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; st.respond(ins.id, text); setChecked(true); }} className="stack">
          <label className="field" htmlFor={`r-${ins.id}`}>What did you understand? Write it your way.</label>
          <textarea id={`r-${ins.id}`} value={text} onChange={(e) => { setText(e.target.value); setChecked(false); }} lang="tl" placeholder="e.g. Babalik po kami sa…" disabled={!ok} />
          <div className="row">
            <button className="btn" type="submit" disabled={!ok || !text.trim()} data-testid={`check-${ins.id}`}><Icon name="check" size={16} />Check my understanding</button>
            {(EXAMPLES[ins.id] ?? []).map((ex, i) => <button type="button" key={i} className="btn link sm" onClick={() => { setText(ex); setChecked(false); }} disabled={!ok}>Try example {i + 1}</button>)}
          </div>
          {!ok && <p className="small muted">{whyNot(role, 'respond-instruction')}</p>}
        </form>
      </div>

      <div aria-live="polite" className="stack-l">
        {result && checked ? (
          <>
            <div className="row sp"><h3 className="h3">What we found</h3>
              <span className={`tag ${result.status === 'matches' ? 'ok' : result.status === 'refer-to-professional' ? 'bad' : 'warn'}`}>{result.status === 'matches' ? 'Matches' : result.status === 'please-confirm' ? 'Please confirm' : result.status === 'incomplete' ? 'Some details missing' : 'Refer to the care team'}</span></div>
            <p className="serif-i" style={{ fontSize: '1.3rem', lineHeight: 1.4 }} data-testid={`heard-${ins.id}`}>
              <span className="heard">{renderHighlights(result).map((s, i) => s.kind ? <mark key={i} className={s.kind}>{s.text}</mark> : <span key={i}>{s.text}</span>)}</span>
            </p>
            <p className="small muted">{result.summary} <span className="faint">(Language noticed: {result.language === 'fil' ? 'Filipino' : result.language === 'taglish' ? 'Taglish' : result.language === 'en' ? 'English' : 'not sure'}.)</span></p>
            <ul className="list tight" data-testid={`findings-${ins.id}`}>
              {result.findings.map((f, i) => (
                <li key={i}><div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                  <span className={`dot ${f.kind === 'match' ? 'ok' : f.kind === 'missing' ? 'warn' : 'bad'}`} style={{ marginTop: '.45rem' }} />
                  <span><b className="small">{f.kind === 'match' ? 'Matches' : f.kind === 'mismatch' ? 'Different' : f.kind === 'missing' ? 'Not mentioned' : 'Unsure'}: {f.label}</b>
                    <span className="small" style={{ display: 'block' }}>{f.message}</span></span></div></li>
              ))}
            </ul>
            {result.questions.length > 0 && (
              <div>
                <h3 className="h3" style={{ marginBottom: '.4rem' }}>Questions for Nurse Bea</h3>
                <ul className="stack">{result.questions.map((q) => (
                  <li key={q} className="row sp"><span className="small" style={{ flex: 1, minWidth: '12rem' }}>{q}</span>
                    <button className="btn quiet sm" disabled={asked.has(q) || !can(role, 'ask-question')} onClick={() => st.addQuestion(q)}>{asked.has(q) ? 'Added to Review' : 'Add to my questions'}</button></li>))}</ul>
              </div>
            )}
          </>
        ) : <p className="muted small" style={{ paddingTop: '2.4rem' }}>Your answer and the comparison will appear here, side by side with what was recorded.</p>}
      </div>
    </section>
  );
}

'use client';
import Link from 'next/link';
import { useT } from '@/i18n';
import { StepIllustration } from '../diagrams';
import { STEPS, STEP_HREF, currentStep, type StepId, type StepState } from './roadmap';
import './home-v4.css';

/** A state glyph that reads without colour: empty ring, half ring, question mark, tick. The words are always next to it. */
function Glyph({ state }: { state: StepState }) {
  return (
    <svg className="pr-glyph" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="8" r="6.2" />
      {state === 'in-progress' && <path d="M8 1.8a6.2 6.2 0 0 0 0 12.4z" fill="currentColor" stroke="none" />}
      {state === 'needs-info' && <path d="M6.2 6.4a1.9 1.9 0 1 1 2.7 1.7c-.6.3-.9.7-.9 1.3M8 11.6h.01" />}
      {state === 'reviewed' && <path d="M5 8.3l2.2 2.2L11.2 6" />}
    </svg>
  );
}

/** Profile, Home, Routes, Schedule, Review as one connected sequence. Each step is a link to its page. */
export function PreparationRoadmap({ states }: { states: Record<StepId, StepState> }) {
  const t = useT(), cur = currentStep(states);
  return (
    <nav className="pr" aria-label={t('v4.hm.map')} data-tour="roadmap">
      <ol>
        {STEPS.map((k) => (
          <li key={k} data-state={states[k]}>
            <Link href={STEP_HREF[k]} aria-current={cur === k ? 'step' : undefined} data-testid={`step-${k}`}>
              <span className="pr-ill"><StepIllustration kind={k} size={40} /></span>
              <span className="pr-name">{t(`v4.hm.step.${k}`)}</span>
              <span className="pr-state"><Glyph state={states[k]} /><span className="pr-long">{t(`v4.hm.state.${states[k]}`)}</span><span className="pr-short">{t(`v4.hm.short.${states[k]}`)}</span></span>
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

import { describe, expect, it } from 'vitest';
import { INSTRUCTIONS } from './instructions-seed';
import { compareResponse, detectLanguage, extractDates, extractTimes, renderHighlights } from './teachback';
import type { Instruction } from './teachback';

const byId = (id: string): Instruction => {
  const i = INSTRUCTIONS.find((x) => x.id === id);
  if (!i) throw new Error(id);
  return i;
};
const followup = byId('followup');
const kindOf = (r: ReturnType<typeof compareResponse>, factId: string) =>
  r.findings.find((f) => f.factId === factId)?.kind;

describe('compareResponse', () => {
  it('key Taglish example: 9 PM vs 9 AM', () => {
    const r = compareResponse(followup, 'Babalik po kami sa December 30 ng 9 PM.');
    const t = r.findings.find((f) => f.factId === 'time');
    expect(t?.kind).toBe('mismatch');
    expect(t?.message).toBe('The recorded appointment says 9 AM. You mentioned 9 PM. Please confirm the time.');
    expect(kindOf(r, 'date')).toBe('match');
    expect(r.language).toBe('taglish');
    expect(r.status).toBe('please-confirm');
    expect(r.needsReview).toBe(true);
    expect(r.questions).toContain('Could you confirm the appointment time is 9:00 AM?');
  });

  it('full English response matches; incomplete without place/bring', () => {
    const full = compareResponse(followup, 'We will come back on December 30 at 9 AM to the rehabilitation clinic and bring the discharge folder.');
    expect(full.status).toBe('matches');
    expect(full.needsReview).toBe(false);
    const partial = compareResponse(followup, 'I will come on December 30 at 9 AM.');
    expect(partial.status).toBe('incomplete');
  });

  it('Filipino response matches; evening time mismatches', () => {
    const ok = 'Sa ika-30 ng Disyembre, alas-nuebe ng umaga po, pupunta kami sa rehab clinic dala ang discharge folder';
    expect(compareResponse(followup, ok).status).toBe('matches');
    const bad = compareResponse(followup, ok.replace('umaga', 'gabi'));
    expect(kindOf(bad, 'time')).toBe('mismatch');
  });

  it('date mismatch', () => {
    const r = compareResponse(followup, 'We will be at the clinic on December 31 at 9 AM with the folder.');
    const d = r.findings.find((f) => f.factId === 'date');
    expect(d?.kind).toBe('mismatch');
    expect(d?.message).toBe('The recorded appointment says December 30. You mentioned December 31. Please confirm the date.');
  });

  it('bare hour is ambiguous, not a mismatch', () => {
    const r = compareResponse(followup, 'Babalik po kami sa December 30 ng 9');
    expect(kindOf(r, 'time')).toBe('match');
    expect(r.questions.some((q) => q.includes('AM or PM'))).toBe(true);
    expect(r.findings.some((f) => f.kind === 'mismatch')).toBe(false);
  });

  it('uncertainty cue is an inconsistency', () => {
    const r = compareResponse(followup, 'Baka December 30 at 9 AM po, hindi sigurado, sa rehab clinic dala folder');
    expect(r.findings.some((f) => f.kind === 'inconsistency')).toBe(true);
    expect(r.status).toBe('please-confirm');
  });

  it('two different times for one fact is an inconsistency', () => {
    const r = compareResponse(followup, 'December 30 at 9 AM, no, 10 AM');
    expect(kindOf(r, 'time')).toBe('inconsistency');
  });

  it('medication-like text refers to a professional', () => {
    const r = compareResponse(followup, 'December 30 at 9 AM at the clinic with the folder, and the gamot dose?');
    expect(r.status).toBe('refer-to-professional');
    expect(r.findings.some((f) => f.label === 'Outside this instruction'
      && f.message === 'This sounds like a medical detail. Please ask the care team directly.')).toBe(true);
  });

  it('empty response refers to a professional', () => {
    const r = compareResponse(followup, '   ');
    expect(r.status).toBe('refer-to-professional');
    expect(r.needsReview).toBe(true);
  });

  it('contact instruction and recorded-noun fallback', () => {
    const q = byId('questions');
    expect(compareResponse(q, 'Magtatanong kami kay Nars Bea po').status).toBe('matches');
    const rv = compareResponse(byId('rehab-visit'), 'alas-nuebe ng umaga, may nasa tabi po');
    expect(rv.findings.find((f) => f.factId === 'time')?.message)
      .toBe('The recorded activity says 10 AM. You mentioned 9 AM. Please confirm the time.');
  });

  it('is deterministic', () => {
    const a = compareResponse(followup, 'Babalik po kami sa December 30 ng 9 PM.');
    const b = compareResponse(followup, 'Babalik po kami sa December 30 ng 9 PM.');
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});

describe('renderHighlights', () => {
  it('segments cover the response exactly, in order', () => {
    const resp = 'Babalik po kami sa December 30 ng 9 PM sa rehab clinic.';
    const segs = renderHighlights(compareResponse(followup, resp));
    expect(segs.map((s) => s.text).join('')).toBe(resp);
    expect(segs.every((s) => s.text.length > 0)).toBe(true);
    expect(segs.find((s) => s.kind === 'mismatch')?.text).toBe('9 PM');
    expect(segs.find((s) => s.kind === 'match' && s.text === 'December 30')).toBeTruthy();
  });
  it('empty response yields no segments', () => {
    expect(renderHighlights(compareResponse(followup, ''))).toEqual([]);
  });
});

describe('extractTimes', () => {
  const m = (s: string) => extractTimes(s).map((t) => t.minutes);
  it('handles noon and midnight forms', () => {
    expect(m('12 NN')).toEqual([720]);
    expect(m('at noon')).toEqual([720]);
    expect(m('tanghali')).toEqual([720]);
    expect(m('midnight')).toEqual([0]);
  });
  it('handles 24h and Filipino forms', () => {
    expect(m('21:00')).toEqual([1260]);
    expect(m('alas-dose ng tanghali')).toEqual([720]);
    expect(m('9:30 ng umaga')).toEqual([570]);
    expect(m('9 ng gabi')).toEqual([1260]);
    expect(m('alas nuwebe ng umaga')).toEqual([540]);
    expect(m('9am')).toEqual([540]);
    expect(m('9:30 pm')).toEqual([1290]);
    expect(m('9 ng madaling araw')).toEqual([540]);
  });
  it('flags bare hours as ambiguous and ignores date numbers', () => {
    expect(extractTimes('sa 9')[0]?.ambiguous).toBe(true);
    expect(extractTimes('December 30th')).toEqual([]);
    expect(extractTimes('9 PM.')[0]?.raw).toBe('9 PM');
  });
});

describe('extractDates', () => {
  const d = (s: string) => extractDates(s).map((x) => `${x.month}/${x.day}`);
  it('parses English and Filipino forms', () => {
    for (const s of ['December 30', 'Dec 30', 'ika-30 ng Disyembre', '30 Disyembre', '12/30', '30 December', 'December 30th']) {
      expect(d(s)).toEqual(['12/30']);
    }
  });
});

describe('detectLanguage', () => {
  it('detects en, fil, taglish, unknown', () => {
    expect(detectLanguage('I will bring the folder to the clinic')).toBe('en');
    expect(detectLanguage('Pupunta kami sa Disyembre po')).toBe('fil');
    expect(detectLanguage('Babalik po kami sa December 30 ng 9 PM')).toBe('taglish');
    expect(detectLanguage('12345')).toBe('unknown');
  });
});

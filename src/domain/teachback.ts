// Deterministic teach-back comparison. Rule-based text matching only; no models, no randomness.
// It never produces medical content: it only compares a response with a recorded instruction.

export type FactKind = 'date' | 'time' | 'place' | 'bring' | 'contact' | 'who';
export interface InstructionFact {
  id: string;
  kind: FactKind;
  label: string;
  value: string;
  month?: number;
  day?: number;
  minutes?: number;
  synonyms?: string[];
}
export interface Instruction {
  id: string;
  title: string;
  source: string;
  text: string;
  facts: InstructionFact[];
}
export type FindingKind = 'match' | 'mismatch' | 'missing' | 'inconsistency';
export interface Finding {
  kind: FindingKind;
  factId?: string;
  label: string;
  recorded?: string;
  heard?: string;
  message: string;
  span?: [number, number];
}
export type Language = 'en' | 'fil' | 'taglish' | 'unknown';
export interface TeachBackResult {
  instructionId: string;
  response: string;
  language: Language;
  findings: Finding[];
  questions: string[];
  needsReview: boolean;
  status: 'matches' | 'please-confirm' | 'incomplete' | 'refer-to-professional';
  summary: string;
}
type Span = [number, number];
interface TimeHit { minutes: number; span: Span; raw: string; ambiguous: boolean }
interface DateHit { month: number; day: number; span: Span; raw: string }

// Lowercase + strip accents, keeping string length so spans index the original text.
function norm(s: string): string {
  let o = '';
  for (const c of s) {
    const d = c.normalize('NFD');
    const base = d.length > 1 && /[\u0300-\u036f]/.test(d[1] ?? '') ? (d[0] ?? c) : c;
    const l = base.toLowerCase();
    o += l.length === base.length ? l : base;
  }
  return o.length === s.length ? o : s.toLowerCase();
}
const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const overlaps = (a: Span, b: Span): boolean => a[0] < b[1] && b[0] < a[1];

// ---------- dates ----------
const MONTH_LIST = [
  ['january', 'jan', 'enero'], ['february', 'feb', 'pebrero'], ['march', 'mar', 'marso'],
  ['april', 'apr', 'abril'], ['may', 'mayo'], ['june', 'jun', 'hunyo'], ['july', 'jul', 'hulyo'],
  ['august', 'aug', 'agosto'], ['september', 'sept', 'sep', 'setyembre'],
  ['october', 'oct', 'oktubre'], ['november', 'nov', 'nobyembre'], ['december', 'dec', 'disyembre'],
] as const;
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December'];
const MONTHS: Record<string, number> = {};
MONTH_LIST.forEach((names, i) => names.forEach((w) => { MONTHS[w] = i + 1; }));
const MONTH_RE = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');
const DATE_A = new RegExp(`(?<![a-z])(${MONTH_RE})\\.?\\s*(?:ng\\s+)?(?:ika-?\\s*)?(\\d{1,2})(?:st|nd|rd|th)?(?![a-z\\d:/])`, 'g');
const DATE_B = new RegExp(`(?<![a-z\\d])(?:ika[\\s-]*)?(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:ng\\s+|of\\s+)?(${MONTH_RE})(?![a-z])`, 'g');
const DATE_C = /(?<![\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/g;

const fmtDate = (m: number, d: number): string => `${MONTH_NAMES[m - 1] ?? m} ${d}`;

export function extractDates(text: string): DateHit[] {
  const n = norm(text);
  const out: DateHit[] = [];
  const add = (m: RegExpMatchArray, month: number, day: number, monthPos: number): void => {
    if (month < 1 || month > 12 || day < 1 || day > 31) return;
    // "may" is also a common Tagalog word ("there is"): only accept it capitalised.
    if (n.slice(monthPos, monthPos + 3) === 'may' && text[monthPos] === text[monthPos]?.toLowerCase()) return;
    const start = m.index ?? 0;
    const span: Span = [start, start + m[0].length];
    if (out.some((o) => overlaps(o.span, span))) return;
    out.push({ month, day, span, raw: text.slice(span[0], span[1]) });
  };
  for (const m of n.matchAll(DATE_A)) add(m, MONTHS[m[1] ?? ''] ?? 0, Number(m[2]), m.index ?? 0);
  for (const m of n.matchAll(DATE_B)) {
    add(m, MONTHS[m[2] ?? ''] ?? 0, Number(m[1]), (m.index ?? 0) + m[0].length - (m[2] ?? '').length);
  }
  for (const m of n.matchAll(DATE_C)) {
    let a = Number(m[1]);
    let b = Number(m[2]);
    if (a > 12) [a, b] = [b, a]; // d/m fallback; otherwise m/d
    add(m, a, b, -1);
  }
  return out.sort((x, y) => x.span[0] - y.span[0]);
}

// ---------- times ----------
const NUM_WORDS: Record<string, number> = {
  uno: 1, una: 1, dos: 2, tres: 3, kwatro: 4, kuwatro: 4, singko: 5, sinko: 5, sais: 6, siyete: 7,
  otso: 8, nuwebe: 9, nuebe: 9, diyes: 10, onse: 11, dose: 12,
  isa: 1, dalawa: 2, tatlo: 3, apat: 4, lima: 5, anim: 6, pito: 7, walo: 8, siyam: 9, sampu: 10,
};
const WORD_RE = Object.keys(NUM_WORDS).sort((a, b) => b.length - a.length).join('|');
const MER = '(umaga|madaling araw|tanghaling tapat|tanghali|hapon|gabi|morning|afternoon|evening|night|noon|nn|midnight|hatinggabi)';
const PRE = '(?:(?:ng|sa|in the|of the)\\s+)?';
const ALAS_RE = new RegExp(`(?<![a-z])alas[\\s-]*(\\d{1,2}|${WORD_RE})(?![a-z\\d])(?:\\s+po)?(?:\\s+${PRE}${MER}(?![a-z]))?`, 'g');
const WORD_MER_RE = new RegExp(`(?<![a-z])(${WORD_RE})\\s+(?:ng|sa)\\s+${MER}(?![a-z])`, 'g');
const NUM_RE = new RegExp(
  `(?<![\\d:/a-z-])(\\d{1,2})(?::(\\d{2}))?(?![\\d:/])(?:\\s*(a\\.m\\.|p\\.m\\.|am|pm)(?![a-z])|\\s*${PRE}${MER}(?![a-z])|\\s*(o'?clock)(?![a-z]))?`, 'g');
const STANDALONE_RE = /(?<![a-z])(noon|tanghaling tapat|tanghali|midnight|hatinggabi)(?![a-z])/g;
const UNIT_AFTER = /^\s*(araw|linggo|buwan|days?|weeks?|months?|minutes?|minuto|oras|hours?|tao|people|beses|times|mg)\b/;
const BARE_CONTEXT = /(?:^|\s)(?:at|sa|ng|around|by|mga|bandang)?\s*$/;

function toMinutes(h: number, mm: number, mer: string): number | null {
  if (h < 1 || h > 12 || mm > 59) return null;
  let h24: number | null;
  switch (mer) {
    case 'am': case 'umaga': case 'madaling araw': case 'morning': h24 = h % 12; break;
    case 'pm': case 'hapon': case 'afternoon': h24 = (h % 12) + 12; break;
    case 'gabi': case 'evening': case 'night': h24 = h === 12 ? 0 : (h % 12) + 12; break;
    // "tanghali" is midday: 10-11 stay morning, 12 is noon, 1-9 are afternoon.
    case 'tanghali': case 'tanghaling tapat': h24 = h === 10 || h === 11 ? h : (h % 12) + 12; break;
    case 'noon': case 'nn': h24 = h === 12 ? 12 : null; break;
    case 'midnight': case 'hatinggabi': h24 = h === 12 ? 0 : null; break;
    default: h24 = null;
  }
  return h24 === null ? null : h24 * 60 + mm;
}

export function extractTimes(text: string): TimeHit[] {
  const n = norm(text);
  const blocked: Span[] = extractDates(text).map((d) => d.span);
  const out: TimeHit[] = [];
  const add = (m: RegExpMatchArray, minutes: number | null, ambiguous: boolean): void => {
    if (minutes === null) return;
    const start = m.index ?? 0;
    const span: Span = [start, start + m[0].length];
    if (out.some((o) => overlaps(o.span, span)) || blocked.some((b) => overlaps(b, span))) return;
    out.push({ minutes, span, raw: text.slice(span[0], span[1]), ambiguous });
  };
  const hourOf = (s: string | undefined): number => (s && s in NUM_WORDS ? NUM_WORDS[s] ?? 0 : Number(s));

  for (const m of n.matchAll(ALAS_RE)) {
    const h = hourOf(m[1]);
    add(m, m[2] ? toMinutes(h, 0, m[2]) : h >= 1 && h <= 12 ? h * 60 : null, !m[2]);
  }
  for (const m of n.matchAll(WORD_MER_RE)) add(m, toMinutes(hourOf(m[1]), 0, m[2] ?? ''), false);
  for (const m of n.matchAll(NUM_RE)) {
    const h = Number(m[1]);
    const mm = m[2] ? Number(m[2]) : 0;
    if (mm > 59) continue;
    const mer = m[3] ? (m[3].startsWith('a') ? 'am' : 'pm') : m[4];
    if (mer) { add(m, toMinutes(h, mm, mer), false); continue; }
    if (m[5]) { add(m, h >= 1 && h <= 12 ? h * 60 : null, true); continue; }
    if (m[2]) { // "21:00" is explicit 24h; "9:30" has no meridiem
      if (h >= 13 && h <= 23) add(m, h * 60 + mm, false);
      else if (h >= 1 && h <= 12) add(m, h * 60 + mm, true);
      else if (h === 0) add(m, mm, false);
      continue;
    }
    // Bare number: only a time if it follows a linking word and is not a quantity.
    const start = m.index ?? 0;
    const end = start + m[0].length;
    if (h < 1 || h > 12 || !BARE_CONTEXT.test(n.slice(Math.max(0, start - 9), start))) continue;
    if (/^(st|nd|rd|th)/.test(n.slice(end)) || UNIT_AFTER.test(n.slice(end))) continue;
    add(m, h * 60, true);
  }
  for (const m of n.matchAll(STANDALONE_RE)) {
    add(m, m[1] === 'midnight' || m[1] === 'hatinggabi' ? 0 : 720, false);
  }
  return out.sort((x, y) => x.span[0] - y.span[0]);
}

// ---------- language ----------
const FIL = new Set(['po', 'opo', 'ng', 'sa', 'ang', 'kami', 'ako', 'namin', 'babalik', 'pupunta', 'dadalhin',
  'tatawag', 'magtatanong', 'kailangan', 'ay', 'mga', 'ko', 'natin', 'kayo', 'siya', 'dala', 'dalhin', 'umaga',
  'gabi', 'hapon', 'tanghali', 'alas', 'ika', 'hindi', 'di', 'ito', 'yung', 'para', 'kasama', 'nasa', 'doon',
  'dito', 'rin', 'din', 'lang', 'disyembre', 'enero', 'pebrero', 'marso', 'abril', 'mayo', 'hunyo', 'hulyo',
  'agosto', 'setyembre', 'oktubre', 'nobyembre', 'nuebe', 'nuwebe', 'siyam']);
const EN = new Set(['the', 'and', 'to', 'will', 'we', 'our', 'i', 'at', 'on', 'is', 'are', 'bring', 'going', 'back',
  'with', 'for', 'my', 'of', 'in', 'it', 'that', 'this', 'come', 'am', 'pm', 'appointment', 'folder', 'clinic',
  'january', 'february', 'march', 'april', 'june', 'july', 'august', 'september', 'october', 'november',
  'december', 'dec', 'jan', 'feb', 'sept', 'oct', 'nov']);

export function detectLanguage(text: string): Language {
  const words = norm(text).match(/[a-z]+/g) ?? [];
  const fil = new Set(words.filter((w) => FIL.has(w))).size;
  const en = new Set(words.filter((w) => EN.has(w))).size;
  if (fil >= 2 && en >= 2) return 'taglish';
  if (fil === 0 && en === 0) return 'unknown';
  if (fil > en) return 'fil';
  if (en > fil) return 'en';
  return 'taglish';
}

// ---------- comparison ----------
const CUES = ['hindi sigurado', 'di sigurado', 'di ako sigurado', 'hindi ako sigurado', 'di ko po alam',
  'di ko alam', 'hindi ko alam', 'hindi ko po alam', 'not sure', 'not certain', 'unsure', 'baka', 'siguro',
  'maybe', 'i think', 'i guess', 'ata', 'yata'];
const MEDICAL = ['gamot', 'medicine', 'medicines', 'medication', 'dose', 'doses', 'dosage', 'tablet', 'tablets',
  'tableta', 'mg', 'pill', 'pills', 'insulin', 'injection', 'capsule', 'antibiotic', 'reseta', 'prescription'];
const wordsRe = (list: string[]): RegExp =>
  new RegExp(`(?<![a-z])(?:${list.map((w) => esc(norm(w)).replace(/ /g, '\\s+')).join('|')})(?![a-z])`, 'g');
const CUE_RE = wordsRe(CUES);
const MED_RE = wordsRe(MEDICAL);

const nounOf = (label: string): string =>
  label.toLowerCase().replace(/\b(time|date)\b/g, '').trim() || 'instruction';
const fmtTime = (min: number, bare = false): string => {
  const h24 = Math.floor(min / 60) % 24;
  const mm = min % 60;
  const h = `${bare ? h24 % 12 || 12 : h24 % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''}`;
  return bare ? h : `${h} ${h24 < 12 ? 'AM' : 'PM'}`;
};
const UNCERTAIN = 'The response sounds uncertain about this detail.';

export function compareResponse(instruction: Instruction, response: string): TeachBackResult {
  const n = norm(response);
  const empty = response.trim() === '';
  const language = detectLanguage(response);
  const dates = extractDates(response);
  const times = extractTimes(response);
  const findings: Finding[] = [];
  const questions: string[] = [];
  const ask = (q: string): void => { if (!questions.includes(q)) questions.push(q); };
  let ambiguous = false;

  for (const f of instruction.facts) {
    const noun = nounOf(f.label);
    const base = { factId: f.id, label: f.label };
    if (f.kind === 'date') {
      const rec = f.month && f.day ? fmtDate(f.month, f.day) : f.value;
      const confirm = `Could you confirm the ${noun} date is ${rec}?`;
      const first = dates[0];
      if (!first) {
        findings.push({ ...base, kind: 'missing', recorded: rec, message: 'The date was not mentioned.' });
        ask(`Could you repeat the ${noun} date?`);
      } else if (new Set(dates.map((d) => `${d.month}/${d.day}`)).size > 1) {
        const other = dates.find((d) => d.month !== first.month || d.day !== first.day) ?? first;
        findings.push({ ...base, kind: 'inconsistency', recorded: rec, heard: dates.map((d) => fmtDate(d.month, d.day)).join(' / '), message: UNCERTAIN, span: other.span });
        ask(confirm);
      } else if (first.month === f.month && first.day === f.day) {
        findings.push({ ...base, kind: 'match', recorded: rec, heard: fmtDate(first.month, first.day), message: 'The date matches.', span: first.span });
      } else {
        const heard = fmtDate(first.month, first.day);
        findings.push({ ...base, kind: 'mismatch', recorded: rec, heard, message: `The recorded ${noun} says ${rec}. You mentioned ${heard}. Please confirm the date.`, span: first.span });
        ask(confirm);
      }
    } else if (f.kind === 'time') {
      if (f.minutes === undefined) continue;
      const rec = fmtTime(f.minutes);
      const confirm = `Could you confirm the ${noun} time is ${f.value}?`;
      const explicit = times.filter((t) => !t.ambiguous);
      const first = times[0];
      if (!first) {
        findings.push({ ...base, kind: 'missing', recorded: rec, message: 'The time was not mentioned.' });
        ask(`Could you repeat the ${noun} time?`);
        continue;
      }
      const hours = new Set(times.map((t) => t.minutes % 720));
      if (new Set(explicit.map((t) => t.minutes)).size > 1 || hours.size > 1) {
        const other = times.find((t) => t.minutes % 720 !== first.minutes % 720 || (!t.ambiguous && !first.ambiguous && t.minutes !== first.minutes)) ?? first;
        findings.push({ ...base, kind: 'inconsistency', recorded: rec, heard: times.map((t) => fmtTime(t.minutes, t.ambiguous)).join(' / '), message: UNCERTAIN, span: other.span });
        ask(confirm);
        continue;
      }
      const t = explicit[0] ?? first;
      const heard = fmtTime(t.minutes, t.ambiguous);
      const same = t.ambiguous ? t.minutes % 720 === f.minutes % 720 : t.minutes === f.minutes;
      if (same) {
        findings.push({ ...base, kind: 'match', recorded: rec, heard, message: 'The time matches.', span: t.span });
        if (t.ambiguous) { ambiguous = true; ask(`Could you confirm whether the ${noun} time is ${f.value} (AM or PM)?`); }
      } else {
        findings.push({ ...base, kind: 'mismatch', recorded: rec, heard, message: `The recorded ${noun} says ${rec}. You mentioned ${heard}. Please confirm the time.`, span: t.span });
        ask(confirm);
      }
    } else {
      const syn = wordsRe((f.synonyms?.length ? f.synonyms : [f.value]).flatMap((s) => [s, `${s}s`]));
      const hit = syn.exec(n);
      if (hit) {
        findings.push({ ...base, kind: 'match', recorded: f.value, heard: response.slice(hit.index, hit.index + hit[0].length), message: `${f.label} was mentioned.`, span: [hit.index, hit.index + hit[0].length] });
      } else {
        findings.push({ ...base, kind: 'missing', recorded: f.value, message: `${f.label} was not mentioned.` });
        ask(f.kind === 'place' ? `Could you repeat the ${f.label.toLowerCase()} name?` : `Could you repeat this detail: ${f.label}?`);
      }
    }
  }

  const factMissing = findings.filter((f) => f.kind === 'missing').length;
  const factMatched = findings.some((f) => f.kind === 'match');

  for (const m of n.matchAll(CUE_RE)) {
    const s = m.index ?? 0;
    findings.push({ kind: 'inconsistency', label: 'Uncertain detail', heard: response.slice(s, s + m[0].length), message: UNCERTAIN, span: [s, s + m[0].length] });
    ask('Could you go over these details again to be sure?');
  }
  const med = MED_RE.exec(n);
  if (med) {
    findings.push({ kind: 'inconsistency', label: 'Outside this instruction', heard: response.slice(med.index, med.index + med[0].length), message: 'This sounds like a medical detail. Please ask the care team directly.', span: [med.index, med.index + med[0].length] });
    ask('Please ask the care team directly about that medical detail.');
  }

  const total = instruction.facts.length;
  const conflict = findings.some((f) => f.kind === 'mismatch' || f.kind === 'inconsistency');
  let status: TeachBackResult['status'];
  if (empty || med || (total > 0 && factMissing * 2 > total) || (language === 'unknown' && !factMatched)) status = 'refer-to-professional';
  else if (conflict || ambiguous) status = 'please-confirm';
  else if (factMissing > 0) status = 'incomplete';
  else status = 'matches';

  const summary = empty ? 'No response was entered yet.'
    : med ? 'This mentions a medical detail, which is outside this instruction. Please ask the care team directly.'
    : {
      matches: 'Your explanation matches the recorded instruction.',
      'please-confirm': 'Some details differ or are unclear. Please confirm them with the care team.',
      incomplete: 'Nothing conflicts, but some details were not mentioned.',
      'refer-to-professional': 'This needs a person to review. Please check with the care team.',
    }[status];

  return { instructionId: instruction.id, response, language, findings, questions, needsReview: status !== 'matches', status, summary };
}

// Non-overlapping, ordered segments covering the whole response. Conflicts win over matches.
export function renderHighlights(result: TeachBackResult): { text: string; kind: FindingKind | null }[] {
  const rank: Record<FindingKind, number> = { mismatch: 0, inconsistency: 0, missing: 1, match: 2 };
  const picked: { span: Span; kind: FindingKind }[] = [];
  const withSpan = result.findings.filter((f): f is Finding & { span: Span } => f.span !== undefined)
    .sort((a, b) => rank[a.kind] - rank[b.kind]);
  for (const f of withSpan) {
    if (f.span[1] > f.span[0] && !picked.some((p) => overlaps(p.span, f.span))) picked.push({ span: f.span, kind: f.kind });
  }
  picked.sort((a, b) => a.span[0] - b.span[0]);
  const out: { text: string; kind: FindingKind | null }[] = [];
  let at = 0;
  for (const p of picked) {
    if (p.span[0] > at) out.push({ text: result.response.slice(at, p.span[0]), kind: null });
    out.push({ text: result.response.slice(p.span[0], p.span[1]), kind: p.kind });
    at = p.span[1];
  }
  if (at < result.response.length) out.push({ text: result.response.slice(at), kind: null });
  return out;
}

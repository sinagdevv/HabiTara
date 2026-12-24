import type { Household } from '@/store/model';
import { houseOf } from '@/store/model';
import { EQUIPMENT_LABEL, STATUS_LABEL } from './equipment';

// Alalay: generic categories of assistance. No real organisations, contact details, programmes, eligibility, hours or funding
// appear anywhere. Examples are labelled fictional and exist only to make the prototype concrete.
export type AlalayCategory = 'barangay' | 'welfare' | 'hospital' | 'pwd' | 'lending' | 'community' | 'family';
export const ALALAY_CATEGORIES: AlalayCategory[] = ['barangay', 'welfare', 'hospital', 'pwd', 'lending', 'community', 'family'];

export interface InquiryForm { concern: string; category: AlalayCategory; includeEquipment: boolean; measurements: string[]; questions: string[]; notes: string }
export interface InquiryLine { label: string; value: string }

/** Measurements a family could share, from the recorded household. Unknown values are labelled unknown, never zero. */
export function knownMeasurements(h: Household): { id: string; text: string }[] {
  const e = h.profile.equipment;
  const out = [
    { id: 'eq-width', text: `Equipment overall width: ${e.width != null ? `${e.width} cm (${STATUS_LABEL[e.status]})` : 'unknown'}` },
    { id: 'eq-length', text: `Equipment overall length: ${e.length != null ? `${e.length} cm (${STATUS_LABEL[e.status]})` : 'unknown'}` },
  ];
  for (const o of houseOf(h).openings.filter((x) => x.kind === 'door')) out.push({ id: `door-${o.id}`, text: `${o.label}: ${h.structural.openingWidth[o.id] ?? o.width} cm recorded opening` });
  return out;
}

/** Plain lines for the printable inquiry. `categoryLabel` is passed in so the caller controls the language. */
export function buildInquiry(h: Household, f: InquiryForm, categoryLabel: string, now = new Date()): InquiryLine[] {
  const e = h.profile.equipment;
  const m = knownMeasurements(h).filter((x) => f.measurements.includes(x.id));
  const lines: InquiryLine[] = [
    { label: 'Household', value: h.meta.name },
    { label: 'Concern', value: f.concern || 'Not specified' },
    { label: 'Assistance being explored', value: categoryLabel },
  ];
  if (f.includeEquipment) lines.push({ label: 'Recorded equipment', value: `${EQUIPMENT_LABEL[e.type]}${e.width != null ? `, ${e.width} cm wide` : ''}${e.length != null ? `, ${e.length} cm long` : ''} (${STATUS_LABEL[e.status]})` });
  if (m.length) lines.push({ label: 'Known measurements', value: m.map((x) => x.text).join('; ') });
  if (f.questions.length) lines.push({ label: 'Family questions', value: f.questions.join('; ') });
  if (f.notes.trim()) lines.push({ label: 'Additional notes', value: f.notes.trim() });
  lines.push({ label: 'Prepared', value: now.toISOString().slice(0, 10) });
  return lines;
}

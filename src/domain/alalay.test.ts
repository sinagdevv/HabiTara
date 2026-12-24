import { describe, it, expect } from 'vitest';
import { ALALAY_CATEGORIES, buildInquiry, knownMeasurements } from './alalay';
import { freshDemo } from '@/store/model';
import { translate } from '@/i18n';

describe('alalay', () => {
  const h = freshDemo('santos');
  it('inquiry carries recorded values and unknowns honestly', () => {
    const l = buildInquiry(h, { concern: 'Door', category: 'lending', includeEquipment: true, measurements: knownMeasurements(h).map((m) => m.id), questions: ['Q?'], notes: '' }, 'Equipment lending programs');
    expect(l.find((x) => x.label === 'Recorded equipment')!.value).toContain('62 cm wide');
    const blank = { ...h, profile: { ...h.profile, equipment: { ...h.profile.equipment, width: null } } };
    expect(knownMeasurements(blank)[0].text).toContain('unknown');
  });
  it('no invented contact details in any category text', () => {
    for (const c of ALALAY_CATEGORIES) for (const k of ['name', 'about', 'example']) for (const lang of ['en', 'fil'] as const) {
      const key = `alalay.cat.${c}.${k}`, s = translate(lang, key);
      expect(s).not.toBe(key); expect(s).not.toMatch(/\d{3,}/); expect(s).not.toMatch(/https?:|@/);
    }
  });
});

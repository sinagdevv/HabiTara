import { describe, expect, it } from 'vitest';
import { compileCached } from '@/domain/house';
import { DEMO_PLANS } from '@/domain/demos';
import { templatePlan } from '@/domain/templates';
import { trName } from './names';

describe('Filipino names of application-owned places and things', () => {
  const plans = [...Object.values(DEMO_PLANS).map((f) => f()), ...(['compact', 'bungalow', 'multigenerational'] as const).map((k) => templatePlan(k))];
  const all = new Set<string>();
  for (const p of plans) { const h = compileCached(p); h.rooms.forEach((r) => all.add(r.name)); h.furniture.forEach((f) => all.add(f.label)); h.openings.forEach((o) => all.add(o.label)); if (h.step) all.add(h.step.label); }
  it('every demonstration and template name has a Filipino form', () => {
    const missing = [...all].filter((n) => trName(n, 'fil') === n);
    expect(missing).toEqual([]);
  });
  it('English and user-entered names are untouched', () => {
    expect(trName('Living room', 'en')).toBe('Living room');
    expect(trName("Lola's reading nook", 'fil')).toBe("Lola's reading nook");
  });
  it('patterns', () => {
    expect(trName("Andrea's door", 'fil')).toBe('Pinto ni Andrea');
    expect(trName('Bathroom door', 'fil')).toBe('Pinto ng banyo');
    expect(trName("Parents' room", 'fil')).toBe('Kuwarto ng mga magulang');
  });
});

import { trMsg } from './names';
describe('Filipino engine messages', () => {
  it('keeps the numbers', () => {
    expect(trMsg('Modeled wheelchair width exceeds the recorded door opening by 8 cm. (Bathroom door: 60 cm recorded, 68 cm modeled.)', 'fil')).toBe('Mas malapad nang 8 cm ang wheelchair sa modelo kaysa sa naitalang bukana ng pinto. (Pinto ng banyo: 60 cm ang naitala, 68 cm sa modelo.)');
    expect(trMsg('Modeled wheelchair width exceeds the available gap by 6 cm (sofa and dining table and chairs).', 'fil')).toContain('sopa at mesa at mga upuan');
    expect(trMsg('Assistance has not been arranged for this activity.', 'fil')).toBe('Wala pang kumpirmadong tutulong.');
  });
  it('English and unknown text pass through', () => {
    expect(trMsg('Anything else', 'fil')).toBe('Anything else');
    expect(trMsg('Assistance has not been arranged for this activity.', 'en')).toBe('Assistance has not been arranged for this activity.');
  });
});

describe('route names', () => {
  it('compose from place names', () => {
    expect(trName('Bedroom to bathroom', 'fil')).toBe('Silid-tulugan papuntang banyo');
    expect(trName('Bedroom to dining area', 'fil')).toBe('Silid-tulugan papuntang kainan');
    expect(trName('Entrance to bedroom', 'fil')).toBe('Pasukan papuntang silid-tulugan');
  });
});

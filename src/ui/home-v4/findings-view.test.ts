import { describe, it, expect } from 'vitest';
import { buildFindings, kindOf, groupOf } from './findings-view';
import { scheduleItems } from '@/domain/findings';
import { freshDemo, houseOf, scheduleStateOf } from '@/store/model';
import { translate } from '@/i18n';

describe('review findings view', () => {
  it('groups by kind', () => {
    expect(groupOf(kindOf({ id: 'obs:doorway:x' } as never))).toBe('home');
    expect(groupOf(kindOf({ id: 'task:rehab:unassigned' } as never))).toBe('day');
    expect(groupOf(kindOf({ id: 'instr:a' } as never))).toBe('team');
  });
  it('turns the Reyes schedule findings into short results in EN and FIL, with the activity time', () => {
    const h = freshDemo('reyes'), house = houseOf(h), sched = scheduleStateOf(h);
    const items = scheduleItems(h.tasks, h.caregivers, sched);
    expect(items.length).toBeGreaterThan(0);
    const en = buildFindings(items, { t: (k, v) => translate('en', k, v), house, routes: {}, tasks: h.tasks });
    const fil = buildFindings(items, { t: (k, v) => translate('fil', k, v), house, routes: {}, tasks: h.tasks });
    expect(en.every((x) => x.group === 'day')).toBe(true);
    expect(en[0].title).toMatch(/\d{1,2}:\d{2} (AM|PM)/);
    expect(en[0].result).not.toMatch(/[{}]/);
    expect(fil[0].result).not.toBe(en[0].result);
  });
});

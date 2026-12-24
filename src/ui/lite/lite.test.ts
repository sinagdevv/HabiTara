import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { shownLayout, viewBoxOf } from './plan';
import { freshDemo, houseOf } from '@/store/model';

const root = join(process.cwd(), 'src');
const files = [join(root, 'ui/LiteStage.tsx'), ...readdirSync(join(root, 'ui/lite')).filter((f) => !f.endsWith('.test.ts')).map((f) => join(root, 'ui/lite', f))];
const imports = (f: string) => [...readFileSync(f, 'utf8').matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]);
const FORBIDDEN = /^(three|three\/.*|@react-three\/.*)$|spatial\/(HouseScene|models|CameraRig|materials|SceneCanvas|Plan2D)/;

describe('Gaan keeps three.js out', () => {
  it('no Lite file imports three, r3f or the 3D scene modules', () => {
    for (const f of files) for (const i of imports(f)) expect(i, f).not.toMatch(FORBIDDEN);
  });
  it('the only local ui modules it pulls in are lite-safe (useModel is checked one level deep)', () => {
    for (const i of imports(join(root, 'ui/useModel.ts'))) expect(i).not.toMatch(FORBIDDEN);
  });
});

describe('plan helpers', () => {
  const h = freshDemo('santos');
  it('viewBox covers the compiled house bounds', () => { const b = houseOf(h).bounds; expect(viewBoxOf(houseOf(h)).split(' ').map(Number)[0]).toBe(b.x0 - 20); });
  it('previewing a proposal never mutates the current layout', () => {
    const before = JSON.stringify(h.layout);
    const shown = shownLayout(h.layout, [{ id: 'p', title: 'p', createdAt: 0, layout: { 'dining-set': { x: 1, y: 2, rot: 0 } }, moved: ['dining-set'], source: 'search', basis: '', note: '' }], 'p');
    expect(shown['dining-set'].x).toBe(1); expect(JSON.stringify(h.layout)).toBe(before);
    expect(shownLayout(h.layout, [], null)).toBe(h.layout);
  });
});

import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, waitRoutes, routeStatusOf } from './helpers';
import fs from 'node:fs';

const PAGES = ['/', '/profile', '/home', '/rehearse', '/plan', '/plan/assistance', '/day', '/care', '/instructions', '/review', '/start', '/start/new', '/clinical', '/clinical/assessment', '/clinical/plan', '/clinical/questions', '/clinical/summary', '/settings', '/help'];

test.describe('accessibility (axe, serious and critical only)', () => {
  for (const p of PAGES) {
    test(`no serious violations on ${p}`, async ({ page }) => {
      await open(page, p);
      await page.waitForTimeout(1200);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      const bad = r.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''));
      fs.mkdirSync('.evidence/axe', { recursive: true });
      fs.writeFileSync(`.evidence/axe/${p.replace(/\//g, '_') || '_root'}.json`, JSON.stringify(r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, sample: v.nodes[0]?.html.slice(0, 160) })), null, 1));
      expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`)).toEqual([]);
    });
  }
});

test.describe('responsive: no horizontal overflow at the review sizes', () => {
  const sizes = [[360, 800], [390, 844], [768, 1024], [1366, 768], [1440, 900], [1920, 1080]];
  for (const [w, h] of sizes) {
    test(`${w}x${h}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      for (const p of ['/', '/rehearse', '/care', '/settings', '/profile', '/plan', '/start']) {
        await open(page, p);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(over, `${p} overflows by ${over}px`).toBeLessThanOrEqual(1);
      }
      await open(page, '/rehearse');
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `.evidence/size-${w}x${h}.png` });
    });
  }
});

test('before/after comparison: honest when nothing changed, rich once furniture moves', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, '/rehearse');
  await routeStatusOf(page, 'Bedroom to dining area');                                   // every journey is calculated before the compare view picks what to try
  await page.locator('nav.rail').getByRole('link', { name: 'Home', exact: true }).click();
  await page.getByRole('link', { name: 'Edit', exact: true }).first().click();
  await page.getByRole('button', { name: /Compare original and proposed/ }).click();
  await expect(page.getByTestId('compare-empty')).toContainText('Nothing to compare yet');
  await page.getByTestId('try-rearranging').click();
  await expect.poll(async () => (await page.evaluate(() => document.querySelector('[data-testid=state]')?.textContent)) ?? '').toContain('dining-set');
  await page.getByTestId('viewport').focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
  await page.getByRole('button', { name: /Compare original and proposed/ }).click();
  await expect(page.getByTestId('compare-before')).toBeVisible();
  await expect(page.getByTestId('compare-after')).toBeVisible();
  await expect(page.getByTestId('compare-ready')).toContainText('ready', { timeout: 30_000 });
  await expect(page.getByTestId('compare-summary')).toContainText('dining table and chairs: 30 cm south');
  await expect(page.getByTestId('compare-summary')).toContainText('Remaining modeled obstructions');
  await expect(page.getByTestId('compare-summary')).toContainText('Architectural measurements stay unresolved');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: '.evidence/compare.png' });
});

test('performance: load, frame cost while orbiting, heap after repeated mounts', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const t0 = Date.now();
  await open(page, '/rehearse');
  await waitRoutes(page);
  const ready = Date.now() - t0;
  const nav = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming; return { dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) }; });
  const fps = await page.evaluate(async () => {
    const el = document.querySelector('[data-testid=viewport]') as HTMLElement;
    const frames: number[] = []; let last = performance.now(), stop = false;
    const loop = (t: number) => { frames.push(t - last); last = t; if (!stop) requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    for (let i = 0; i < 40; i++) { el.dispatchEvent(new KeyboardEvent('keydown', { key: i % 2 ? 'q' : 'e', bubbles: true })); await new Promise((res) => setTimeout(res, 40)); }
    stop = true; frames.shift();
    const sorted = [...frames].sort((a, b) => a - b);
    return { avgMs: Math.round((frames.reduce((a, b) => a + b, 0) / frames.length) * 10) / 10, p95Ms: Math.round(sorted[Math.floor(sorted.length * 0.95)] * 10) / 10, frames: frames.length };
  });
  const cdp = await page.context().newCDPSession(page);
  const heap0 = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  for (let i = 0; i < 8; i++) { await page.getByRole('button', { name: /^Plan$/ }).click(); await page.getByRole('button', { name: /^3D$/ }).click(); }
  await page.goto('/care'); await page.goto('/rehearse', { waitUntil: 'networkidle' }); await waitRoutes(page);
  await cdp.send('HeapProfiler.collectGarbage');
  const heap1 = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  const gl = await page.evaluate(() => { const c = document.querySelector('canvas') as HTMLCanvasElement; return { w: c.width, h: c.height, dpr: window.devicePixelRatio }; });
  const out = { readyMs: ready, ...nav, orbit: fps, heapMB: { before: Math.round(heap0 / 1e5) / 10, after: Math.round(heap1 / 1e5) / 10 }, canvas: gl };
  fs.mkdirSync('.evidence', { recursive: true }); fs.writeFileSync('.evidence/perf.json', JSON.stringify(out, null, 1));
  console.log('PERF', JSON.stringify(out));
  expect(ready).toBeLessThan(20_000);
});

test('WebGL context loss is survivable: the plan stays usable and the view recovers', async ({ page }) => {
  await open(page, '/rehearse');
  await waitRoutes(page);
  await page.evaluate(() => {
    const c = document.querySelector('[data-testid=view-3d] canvas') as HTMLCanvasElement;
    const g = (c.getContext('webgl2') ?? c.getContext('webgl')) as WebGL2RenderingContext;
    const ext = g.getExtension('WEBGL_lose_context')!;
    (window as unknown as { __lose: typeof ext }).__lose = ext; ext.loseContext();
  });
  await expect(page.locator('.ribbon')).toContainText(/paused|Recovering/, { timeout: 5000 });
  await page.evaluate(() => (window as unknown as { __lose: { restoreContext(): void } }).__lose.restoreContext());
  await expect(page.locator('.ribbon')).toHaveCount(0, { timeout: 8000 });
  await page.getByRole('button', { name: /^Plan$/ }).click();
  await expect(page.locator('svg.plan')).toBeVisible();
});

test('drag with a real mouse moves furniture, and an invalid drop is refused', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, '/home');
  await page.getByRole('button', { name: /^Plan$/ }).click();
  const svg = page.locator('svg.plan');
  const box = (await svg.boundingBox())!;
  const vb = (await svg.getAttribute('viewBox'))!.split(' ').map(Number);
  const k = Math.min(box.width / vb[2], box.height / vb[3]);          // preserveAspectRatio meet
  const at = (x: number, y: number) => ({ x: box.x + box.width / 2 + (x - (vb[0] + vb[2] / 2)) * k, y: box.y + box.height / 2 + (y - (vb[1] + vb[3] / 2)) * k });
  const s = at(425, 209.5);
  await page.mouse.move(s.x, s.y); await page.mouse.down();
  await page.mouse.move(s.x, s.y + 12, { steps: 4 }); const e = at(425, 239.5); await page.mouse.move(e.x, e.y, { steps: 8 }); await page.mouse.up();
  await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('habitara:v1:hh:reyes') ?? 'null')))?.layout?.['dining-set']?.y).toBeGreaterThan(235);
  const s2 = at(425, 239.5), t = at(300, 60);                              // onto the sofa
  await page.mouse.move(s2.x, s2.y); await page.mouse.down(); await page.mouse.move(t.x, t.y, { steps: 10 }); await page.mouse.up();
  await expect(page.locator('.toast')).toContainText(/overlaps|outside|wall/i);
});

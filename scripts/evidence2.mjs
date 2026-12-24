// Evidence for the final review: rehearsal sequence, measurement close-up, comparison, day/night, mobile, hardware.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const B = 'http://127.0.0.1:3200';
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ver = browser.version();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() => { try { if (!localStorage.getItem('habitara:v1:prefs')) localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high' })); } catch {} });
const page = await ctx.newPage();
const snap = (n) => page.screenshot({ path: `.evidence/${n}.png` });
const slider = (v) => page.evaluate((x) => { const s = document.querySelector('[data-testid=time-slider]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(s, String(x)); s.dispatchEvent(new Event('input', { bubbles: true })); }, v);

await page.goto(B + '/rehearse', { waitUntil: 'networkidle' });
const hw = await page.evaluate(() => { const c = document.createElement('canvas'); const g = c.getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return { renderer: e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a', vendor: e ? g.getParameter(e.UNMASKED_VENDOR_WEBGL) : 'n/a', ua: navigator.userAgent, cores: navigator.hardwareConcurrency, memGB: navigator.deviceMemory }; });
fs.writeFileSync('.evidence/hardware.json', JSON.stringify({ ...hw, browser: 'Edge ' + ver, os: 'Windows 11, 16 GB (see renderer: the browser used the integrated GPU)' }, null, 1));
await page.waitForTimeout(2500); await snap('r1-before-begin');
await page.getByTestId('run-route').click();
for (const [t, n] of [[900, 'r2-start'], [3000, 'r3-travelling'], [5000, 'r4-hallway']]) { await page.waitForTimeout(t === 900 ? 900 : 2000); await snap(n); }
await page.waitForTimeout(9000); await snap('r5-stopped-measurement');
await page.getByRole('button', { name: 'Inspect obstruction' }).click(); await page.waitForTimeout(1600); await snap('r6-inspect-closeup');
await page.getByRole('button', { name: /^Plan$/ }).click(); await page.waitForTimeout(1500); await snap('r7-plan-finding');
await page.getByRole('button', { name: /^3D$/ }).click();
await page.goto(B + '/home', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /Dining area/ }).first().click(); await page.getByRole('button', { name: /Dining table/ }).first().click();
await page.getByRole('button', { name: /Compare original and proposed/ }).click(); await page.waitForTimeout(800); await snap('c1-compare-empty');
await page.getByTestId('try-rearranging').click(); await page.waitForTimeout(800);
await page.evaluate(() => document.querySelector('[data-testid=viewport]').focus()); for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
await page.waitForTimeout(500); await page.getByRole('button', { name: /Compare original and proposed/ }).click(); await page.waitForTimeout(6000); await snap('c2-compare-3d');
await page.getByRole('button', { name: /^Plan$/ }).click(); await page.waitForTimeout(2500); await snap('c3-compare-plan');
await page.goto(B + '/day', { waitUntil: 'networkidle' }); await page.getByRole('button', { name: /^3D$/ }).click().catch(() => {});
for (const [m, n] of [[450, 'd1-0730'], [615, 'd2-1015-gap'], [900, 'd3-1500'], [1110, 'd4-1830'], [1290, 'd5-2130'], [120, 'd6-0200']]) { await slider(m); await page.waitForTimeout(2600); await snap(n); }
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
await mctx.addInitScript(() => { try { localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'auto' })); } catch {} });
const mp = await mctx.newPage();
for (const [p, n] of [['/', 'm1-overview'], ['/home', 'm2-home'], ['/rehearse', 'm3-rehearse'], ['/day', 'm4-day'], ['/review', 'm5-review']]) { await mp.goto(B + p, { waitUntil: 'networkidle' }); await mp.waitForTimeout(2400); await mp.screenshot({ path: `.evidence/${n}.png` }); }
await browser.close(); console.log('done');

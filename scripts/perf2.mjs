// Measures real frame intervals during the heavy moments. Usage: node scripts/perf2.mjs  (against the running production build)
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const B = 'http://127.0.0.1:3200';
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const out = {};
const probe = () => page.evaluate(() => { window.__f = []; let last = performance.now(); window.__stop = false; const l = (t) => { window.__f.push(t - last); last = t; if (!window.__stop) requestAnimationFrame(l); }; requestAnimationFrame(l); });
const report = (name) => page.evaluate((n) => { window.__stop = true; const f = window.__f.slice(1).sort((a, b) => a - b); const avg = f.reduce((a, b) => a + b, 0) / f.length; return { n, frames: f.length, avgMs: +avg.toFixed(1), p95Ms: +f[Math.floor(f.length * 0.95)].toFixed(1), maxMs: +f[f.length - 1].toFixed(1), approxFps: +(1000 / avg).toFixed(1) }; }, name);

// opening film (silent)
await page.goto(B + '/', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=prelude]'); await page.click('[data-testid=begin-silent]');
await page.waitForTimeout(800); await probe(); await page.waitForTimeout(16000); out.openingFilm = await report('opening film, 16 s');
await page.waitForSelector('[data-testid=intro]', { state: 'detached', timeout: 30000 });
await page.evaluate(() => localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'auto' })));
// route playback + camera follow
await page.goto(B + '/rehearse', { waitUntil: 'networkidle' }); await page.waitForTimeout(2500);
await probe(); await page.getByTestId('run-route').click(); await page.waitForTimeout(12000); out.routePlaybackWithCameraFollow = await report('route playback, 12 s');
// camera transition (room focus x4)
await page.goto(B + '/home', { waitUntil: 'networkidle' }); await page.waitForTimeout(2000); await probe();
for (const r of ['Bathroom', 'Kitchen', 'bedroom', 'Living room']) { try { await page.locator('[data-tour=rooms] button', { hasText: new RegExp(r, 'i') }).first().click({ timeout: 5000 }); } catch {} await page.waitForTimeout(1400); }
out.cameraTransitions = await report('4 room focus transitions');
// orbit
await probe(); const el = page.getByTestId('viewport'); await el.focus(); for (let i = 0; i < 40; i++) { await page.keyboard.press(i % 2 ? 'q' : 'e'); await page.waitForTimeout(40); } out.orbit = await report('orbit via keys');
// furniture movement
await page.getByRole('button', { name: /Dining area/ }).first().click(); await page.getByRole('button', { name: /Dining table/ }).first().click(); await el.focus(); await probe();
for (let i = 0; i < 6; i++) { await page.keyboard.press(i % 2 ? 'ArrowUp' : 'ArrowDown'); await page.waitForTimeout(150); } await page.waitForTimeout(1200); out.furnitureMovementAndReplanning = await report('6 nudges + replanning');
// timeline playback (with sound off), at 4x
await page.goto(B + '/day', { waitUntil: 'networkidle' }); await page.waitForTimeout(2000); await page.getByRole('button', { name: '4×' }).click(); await probe();
await page.getByRole('button', { name: /Play the day/ }).click(); await page.waitForTimeout(9000); out.timelinePlayback4x = await report('timeline playing at 4x, 9 s');
const mem = await page.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e5) / 10 : null);
out.jsHeapMBAfter = mem;
fs.writeFileSync('.evidence/perf2.json', JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1));
await browser.close();

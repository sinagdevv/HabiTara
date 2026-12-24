// Quick screenshot helper. Usage: node scripts/shot-v4.mjs <path> <out.png> [WxH] [household] [lang|lite]  (BASE env overrides the origin; default dev server 3201)
import { chromium } from '@playwright/test';
const [path = '/', out = 'shot.png', size = '1366x768', hh = 'reyes', extra = ''] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
const base = process.env.BASE || 'http://127.0.0.1:3201';
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800 });
await ctx.addInitScript(([hh, extra]) => { try { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1');
  localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high', lang: extra === 'fil' ? 'fil' : 'en', lite: extra === 'lite' }));
  localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: hh, entered: true })); } } catch {} }, [hh, extra]);
const page = await ctx.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
await page.goto(base + path, { waitUntil: 'networkidle' }); await page.waitForTimeout(/rehearse|home|day|^\/$/.test(path) ? 3000 : 1200);
await page.screenshot({ path: out, fullPage: process.env.FULL === '1' });
console.log('saved', out, errs.length ? errs : 'no errors');
await browser.close();

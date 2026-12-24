// Screens x viewports sweep. One browser, sequential. Usage: node scripts/sweep.mjs  (against the running production build)
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const OUT = '.evidence/v41/after-sweep';
const VIEWS = process.argv[3] ? [process.argv[3].split('x').map(Number)] : [[390, 844], [1366, 768]];
const SCREENS = [
  ['chooser', '/start', 'reyes'], ['setup', '/start/new', 'reyes'], ['overview-reyes', '/', 'reyes'], ['kalagayan', '/profile', 'reyes'], ['tahanan', '/home', 'reyes'], ['lakbay-reyes', '/rehearse', 'reyes'],
  ['ayos', '/plan', 'santos'], ['araw', '/day', 'reyes'], ['katuwang', '/care', 'delacruz'], ['alalay', '/plan/assistance', 'santos'], ['review', '/review', 'reyes'], ['settings', '/settings', 'reyes'],
  ['lakbay-santos', '/rehearse', 'santos'], ['lakbay-delacruz', '/rehearse', 'delacruz'], ['tahanan-santos', '/home', 'santos'], ['araw-delacruz', '/day', 'delacruz'],
  ['filipino-lakbay', '/rehearse', 'reyes', { lang: 'fil' }], ['filipino-ayos', '/plan', 'santos', { lang: 'fil' }], ['gaan-lakbay', '/rehearse', 'reyes', { lite: true }], ['gaan-araw', '/day', 'delacruz', { lite: true }],
];
const only = process.argv[2] === '-' ? '' : process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const report = [];
for (const [w, h] of VIEWS) {
  for (const [name, path, hh, o = {}] of SCREENS) {
    if (only && !name.includes(only)) continue;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 800, isMobile: false });
    await ctx.addInitScript(([hh, o]) => { try { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high', lang: o.lang || 'en', lite: !!o.lite })); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: hh, entered: true })); } } catch {} }, [hh, o]);
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 160)));
    page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
    await page.goto('http://127.0.0.1:3200' + path, { waitUntil: 'networkidle' }); await page.waitForTimeout(name.startsWith('lakbay') || name.startsWith('tahanan') ? 3500 : 1800);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.screenshot({ path: `${OUT}/${w}x${h}-${name}.png` });
    report.push({ w, h, name, over, errs }); console.log(w, h, name, 'over', over, errs.length ? errs : '');
    await ctx.close();
  }
}
fs.writeFileSync(`${OUT}/sweep.json`, JSON.stringify(report, null, 1));
await browser.close();

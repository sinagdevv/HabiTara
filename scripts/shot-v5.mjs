// Quick screenshots: node scripts/shot-v5.mjs <base> <outdir> <w>x<h> path[:name] ...
import { chromium } from '@playwright/test';
const [base, out, size, ...paths] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 600, hasTouch: w < 600 });
await ctx.addInitScript(() => { try {
  if (!localStorage.getItem('habitara:v1:prefs')) localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true }));
  if (!localStorage.getItem('habitara:v1:index')) localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: 'reyes', entered: true }));
} catch { /* ignore */ } });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
for (const p of paths) {
  const [path, name] = p.split(':');
  await page.goto(base + path, { waitUntil: 'networkidle' }); await page.waitForTimeout(2500);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.screenshot({ path: `${out}/${name ?? path.replace(/\W/g, '_')}-${size}.png` });
  console.log(path, 'overflow', over);
}
console.log('errors', JSON.stringify(errs.slice(0, 5)));
await b.close();

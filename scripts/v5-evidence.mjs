// V5 evidence: screens at the required widths + Alaga, history, people card, demo reset, presentation, Gaan, Filipino.
// node scripts/v5-evidence.mjs [base]   -> .evidence/v5/screens/*.png, .evidence/v5/screens/report.json
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
const base = process.argv[2] ?? 'http://127.0.0.1:3200';
const out = '.evidence/v5/screens'; mkdirSync(out, { recursive: true });
const WIDTHS = [[320, 700], [360, 800], [390, 844], [768, 1024], [1024, 768], [1366, 768], [1440, 900], [1920, 1080]];
const PAGES = ['/', '/rehearse', '/alaga', '/day', '/care', '/plan', '/review', '/settings'];
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const report = [];
async function ctxFor(w, h, prefs = { introSeen: true }) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 });
  await ctx.addInitScript((p) => { if (!sessionStorage.getItem('ev')) { sessionStorage.setItem('ev', '1'); localStorage.clear(); localStorage.setItem('habitara:v1:prefs', JSON.stringify(p)); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: 'reyes', entered: true })); } }, prefs);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  return { ctx, page, errs };
}
const shot = async (page, name) => { await page.waitForTimeout(1800); await page.screenshot({ path: `${out}/${name}.png` }); };
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const [w, h] of WIDTHS) {
  const { ctx, page, errs } = await ctxFor(w, h);
  for (const p of PAGES) {
    await page.goto(base + p, { waitUntil: 'networkidle' });
    await shot(page, `${w}${p === '/' ? '-home' : p.replace(/\//g, '-')}`);
    report.push({ w, page: p, overflow: await overflow(page) });
  }
  report.push({ w, errors: errs.slice(0, 5) });
  await ctx.close();
}

// Alaga flows (desktop and phone)
for (const [w, h] of [[1366, 768], [390, 844]]) {
  const { ctx, page, errs } = await ctxFor(w, h);
  await page.goto(base + '/alaga', { waitUntil: 'networkidle' });
  await shot(page, `alaga-list-${w}`);
  await page.getByTestId('alaga-record').first().click(); await shot(page, `alaga-record-dialog-${w}`);
  await page.getByTestId('alaga-save-record').click(); await shot(page, `alaga-recorded-${w}`);
  await page.getByTestId('alaga-history').locator('summary').click(); await page.getByTestId('alaga-history').scrollIntoViewIfNeeded(); await shot(page, `alaga-history-${w}`);
  await page.getByTestId('alaga-add').click(); await page.getByTestId('alaga-f-category').selectOption('medication'); await shot(page, `alaga-form-medication-${w}`);
  await page.getByTestId('alaga-f-category').selectOption('hydration'); await shot(page, `alaga-form-hydration-${w}`);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByTestId('alaga-more').first().click(); await page.getByTestId('alaga-show').first().click(); await shot(page, `alaga-show-in-house-${w}`);
  await page.getByTestId('person-patient').click(); await shot(page, `people-patient-${w}`);
  await page.goto(base + '/day', { waitUntil: 'networkidle' }); await page.locator('.pp-chip').nth(1).click(); await shot(page, `people-member-${w}`);
  await page.goto(base + '/settings', { waitUntil: 'networkidle' }); await page.locator('#s-demo').scrollIntoViewIfNeeded(); await shot(page, `demo-mode-${w}`);
  await page.getByTestId('reset-demo').click(); await shot(page, `demo-reset-confirm-${w}`); await page.getByRole('alertdialog').getByRole('button', { name: /cancel/i }).click();
  await page.getByTestId('household-switch').selectOption('__reset'); await shot(page, `demo-reset-header-${w}`); await page.getByRole('alertdialog').getByRole('button', { name: /cancel/i }).click();
  await page.getByTestId('present-start').click(); await shot(page, `presentation-home-${w}`);
  await page.getByTestId('present-bar').getByRole('link', { name: 'Lakbay' }).click(); await shot(page, `presentation-lakbay-${w}`);
  await page.keyboard.press('Escape');
  report.push({ flow: 'alaga', w, errors: errs.slice(0, 5) });
  await ctx.close();
}
// Filipino and Gaan
{
  const { ctx, page, errs } = await ctxFor(390, 844, { introSeen: true, lang: 'fil' });
  for (const p of ['/', '/alaga', '/settings']) { await page.goto(base + p, { waitUntil: 'networkidle' }); await shot(page, `fil${p === '/' ? '-home' : p.replace(/\//g, '-')}-390`); }
  report.push({ flow: 'fil', errors: errs.slice(0, 5) }); await ctx.close();
}
{
  const { ctx, page, errs } = await ctxFor(1366, 768, { introSeen: true, lite: true });
  for (const p of ['/alaga', '/rehearse', '/day']) { await page.goto(base + p, { waitUntil: 'networkidle' }); await shot(page, `gaan${p.replace(/\//g, '-')}-1366`); }
  report.push({ flow: 'gaan', canvases: await page.locator('canvas').count(), errors: errs.slice(0, 5) }); await ctx.close();
}
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report.filter((r) => r.overflow > 0 || (r.errors && r.errors.length))));
await b.close();

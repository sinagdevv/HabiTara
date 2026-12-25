// Final V5 walkthrough on the production build, fresh browser (no seeded state): film -> entry -> Home -> Lakbay -> Ayos -> Araw
// -> Alaga (create, record, history) -> Review. Screenshots to .evidence/v5/final/walkthrough-<w>/NN-name.png.
// node scripts/v5-walkthrough.mjs [lang]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const B = 'http://127.0.0.1:3200', lang = process.argv[2] ?? 'en';
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const log = [];
for (const [w, h] of [[1366, 768], [390, 844]]) {
  const dir = `.evidence/v5/final/walkthrough-${lang}-${w}`; mkdirSync(dir, { recursive: true });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 });
  if (lang === 'fil') await ctx.addInitScript(() => { if (!localStorage.getItem('habitara:v1:prefs')) localStorage.setItem('habitara:v1:prefs', JSON.stringify({ lang: 'fil' })); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  let n = 0; const shot = async (name) => { await p.waitForTimeout(1500); await p.screenshot({ path: `${dir}/${String(++n).padStart(2, '0')}-${name}.png` }); };
  const step = async (name, fn) => { try { await fn(); await shot(name); log.push([w, name, 'ok']); } catch (e) { log.push([w, name, 'FAIL ' + String(e.message).split('\n')[0]]); await shot(name + '-FAIL'); } };
  await p.goto(B + '/', { waitUntil: 'networkidle' });
  await step('opening-choice', async () => { await p.getByTestId('intro').waitFor(); });
  await step('film', async () => { await p.getByTestId('intro').getByRole('button').last().click(); await p.waitForTimeout(3500); });
  await step('entry', async () => { await p.keyboard.press('Escape'); await p.waitForURL(/\/start/, { timeout: 20000 }); });
  await step('home', async () => { await p.getByTestId('demo-reyes').click(); await p.getByTestId('open-demo').click(); await p.getByTestId('overview-headline').waitFor(); });
  await step('lakbay-start', async () => { await p.locator('a[href="/rehearse"]').first().click(); await p.waitForURL(/rehearse/); await p.getByRole('combobox').first().selectOption({ label: /Bath|Banyo/ }).catch(() => {}); });
  await step('lakbay-obstruction', async () => { await p.getByRole('button', { name: /Start rehearsal|Simulan/ }).first().click(); await p.getByTestId('obstruction-headline').waitFor({ timeout: 40000 }); });
  await step('ayos', async () => { await p.goto(B + '/plan', { waitUntil: 'networkidle' }); });
  await step('araw', async () => { await p.goto(B + '/day', { waitUntil: 'networkidle' }); await p.getByTestId('next-activity').click(); });
  await step('alaga', async () => { await p.goto(B + '/alaga', { waitUntil: 'networkidle' }); await p.getByTestId('alaga-list').waitFor(); });
  await step('alaga-create', async () => {
    await p.getByTestId('alaga-add').click(); await p.getByTestId('alaga-f-title').fill('Walk to the window'); await p.getByTestId('alaga-f-repeat').selectOption('weekdays'); await shot('alaga-form');
    await p.getByTestId('alaga-f-save').click(); await p.getByText('Walk to the window').first().waitFor();
  });
  await step('alaga-recorded', async () => { await p.getByTestId('alaga-record').first().click(); await p.getByTestId('alaga-save-record').click(); await p.getByText(/Completion recorded|Naitalang nagawa/).first().waitFor(); });
  await step('alaga-history', async () => { await p.getByTestId('alaga-history').locator('summary').click(); await p.getByTestId('alaga-history').scrollIntoViewIfNeeded(); });
  await step('review', async () => { await p.goto(B + '/review', { waitUntil: 'networkidle' }); await p.getByTestId('care-log').first().scrollIntoViewIfNeeded(); });
  log.push([w, 'errors', JSON.stringify(errs.slice(0, 4))]);
  await ctx.close();
}
for (const l of log) console.log(l.join(' | '));
await b.close();

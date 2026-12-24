// V4.1 evidence: the full-resolution screens requested for the final review. One browser, sequential. Run against the production build.
// Usage: node scripts/v41-evidence.mjs [only]
import { chromium } from '@playwright/test';
const base = process.env.BASE || 'http://127.0.0.1:3200';
const OUT = '.evidence/v41/after';
const only = process.argv[2] || '';
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });

async function shot(name, path, o = {}) {
  if (only && !name.includes(only)) return;
  const { hh = 'reyes', w = 1366, h = 768, lang = 'en', lite = false, wait = 3000, run } = o;
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800 });
  await c.addInitScript(([hh, lang, lite]) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high', lang, lite })); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: hh, entered: true })); } }, [hh, lang, lite]);
  const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 100)));
  await p.goto(base + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(wait);
  if (run) await run(p);
  await p.screenshot({ path: `${OUT}/${name}.png` });
  console.log(name, errs.length ? errs : 'ok');
  await c.close();
}
const runRoute = async (p) => { await p.getByTestId('run-route').click(); await p.getByTestId('run-route').waitFor({ timeout: 45000 }); await p.waitForTimeout(1500); };
const midRoute = async (p) => { await p.getByTestId('run-route').click(); await p.waitForTimeout(4500); };

await shot('e01-chooser', '/start');
await shot('e02-overview', '/');
await shot('e03-mobility-selector', '/profile', { run: async (p) => { await p.getByTestId('pf-edit-2').click(); await p.waitForTimeout(700); } });
await shot('e04-wheelchair-editor', '/profile', { run: async (p) => { await p.getByTestId('pf-edit-3').click(); await p.waitForTimeout(700); } });
await shot('e05-lakbay-before', '/rehearse');
await shot('e06-lakbay-during', '/rehearse', { run: midRoute });
await shot('e07-lakbay-doorway-obstruction', '/rehearse', { run: runRoute });
await shot('e08-lakbay-furniture-obstruction', '/rehearse', { hh: 'santos', run: runRoute });
await shot('e09-lakbay-turning-obstruction', '/rehearse', { hh: 'delacruz', run: runRoute });
await shot('e10-ayos-compare', '/plan', { hh: 'santos', run: async (p) => {
  await p.getByTestId('explore').click().catch(() => {}); await p.waitForTimeout(6000);
  await p.getByRole('button', { name: /Preview/i }).first().click().catch(() => {}); await p.waitForTimeout(2500);
  await p.getByRole('button', { name: /^Compare$/ }).first().click().catch(() => {}); await p.waitForTimeout(1500);
} });
await shot('e11-araw-conflict', '/day', { hh: 'delacruz', run: async (p) => { await p.getByTestId('time-slider').focus(); for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowRight'); await p.getByRole('button', { name: /next activity|susunod/i }).first().click().catch(() => {}); await p.getByRole('button', { name: /next activity|susunod/i }).first().click().catch(() => {}); await p.waitForTimeout(1200); } });
await shot('e12-katuwang-matrix', '/care', { hh: 'delacruz', h: 1500, run: async (p) => { await p.getByTestId('availability-matrix').scrollIntoViewIfNeeded().catch(() => {}); } });
await shot('e13-review', '/review');
await shot('e14-filipino-lakbay', '/rehearse', { lang: 'fil', run: runRoute });
await shot('e15-filipino-tahanan', '/home', { hh: 'santos', lang: 'fil' });
await shot('e16-gaan-lakbay', '/rehearse', { lite: true, run: runRoute });
await shot('e17-gaan-filipino', '/rehearse', { lite: true, lang: 'fil', hh: 'santos', run: runRoute });
// phone: collapsed, half-open, expanded (rehearsal and home editor)
for (const [tag, path, hh] of [['rehearse', '/rehearse', 'reyes'], ['tahanan', '/home', 'santos']]) {
  for (const [w, hgt] of [[390, 844], [360, 800]]) {
    const name = `m-${tag}-${w}`;
    if (only && !name.includes(only)) continue;
    const c = await b.newContext({ viewport: { width: w, height: hgt }, hasTouch: true });
    await c.addInitScript(([hh]) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high' })); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: hh, entered: true })); } }, [hh]);
    const p = await c.newPage(); await p.goto(base + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(3500);
    await p.screenshot({ path: `${OUT}/${name}-half.png` });
    await p.getByRole('button', { name: /Collapse panel/ }).click(); await p.waitForTimeout(800); await p.screenshot({ path: `${OUT}/${name}-collapsed.png` });
    await p.getByRole('button', { name: /Expand panel/ }).click(); await p.getByRole('button', { name: /Expand panel/ }).click(); await p.waitForTimeout(800); await p.screenshot({ path: `${OUT}/${name}-expanded.png` });
    console.log(name, 'ok'); await c.close();
  }
}
await b.close();

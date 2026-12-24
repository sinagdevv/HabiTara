// V4 automated accessibility sweep (axe-core, WCAG 2 A/AA). One browser context at a time. Automated results are not a substitute for assistive-technology or human testing.
import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
const PAGES = [['/start', 'reyes'], ['/start/new', 'reyes'], ['/', 'reyes'], ['/profile', 'reyes'], ['/home', 'santos'], ['/rehearse', 'reyes'], ['/rehearse', 'santos', 'run'], ['/plan', 'santos'], ['/day', 'delacruz'], ['/care', 'delacruz'], ['/review', 'reyes'], ['/settings', 'reyes'], ['/help', 'reyes'], ['/alaga', 'reyes'], ['/alaga', 'reyes', 'lite'], ['/rehearse', 'reyes', 'lite']];
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const [ONLY_LANG, ONLY_W] = [process.argv[2], Number(process.argv[3] || 0)];
const rows = []; let blocking = 0;
for (const lang of ['en', 'fil']) for (const [w, h] of [[1366, 768], [390, 844]]) for (const [p, hh, mode] of PAGES) {
  if ((ONLY_LANG && lang !== ONLY_LANG) || (ONLY_W && w !== ONLY_W)) continue;
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800 });
  await c.addInitScript(([hh, lang, mode]) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high', lang, lite: mode === 'lite' })); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: hh, entered: true })); } }, [hh, lang, mode]);
  const pg = await c.newPage(); await pg.goto('http://127.0.0.1:3200' + p, { waitUntil: 'networkidle' }); await pg.waitForTimeout(1800);
  if (mode === 'run') { const bt = pg.getByTestId('run-route'); if (await bt.count()) { await bt.click(); await pg.waitForTimeout(16000); } }
  const r = await new AxeBuilder({ page: pg }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const v = r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, sample: x.nodes[0]?.html.slice(0, 110) }));
  const bad = v.filter((x) => ['serious', 'critical'].includes(x.impact)); blocking += bad.length;
  rows.push({ lang, w, p, hh, mode: mode || '', violations: v });
  if (v.length) console.log(lang, w, p, hh, mode || '', JSON.stringify(v));
  await c.close();
}
fs.mkdirSync('.evidence/v4', { recursive: true }); fs.writeFileSync(`.evidence/v4/axe-v4-${ONLY_LANG || 'all'}-${ONLY_W || 'all'}.json`, JSON.stringify(rows, null, 1));
console.log('axe v4: scans', rows.length, '| serious/critical violations:', blocking, '| any violations:', rows.filter((r) => r.violations.length).length, 'scans');
await b.close();

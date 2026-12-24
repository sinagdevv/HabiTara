import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const pages = ['/', '/start', '/start/new', '/profile', '/home', '/rehearse', '/plan', '/plan/assistance', '/day', '/care', '/review', '/settings'];
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const hh of ['reyes', 'santos']) for (const p of pages) {
  const c = await b.newContext({ viewport: { width: 1366, height: 768 } });
  await c.addInitScript((hh) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high', lang: 'fil' })); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: hh, entered: true })); } }, hh);
  const pg = await c.newPage(); await pg.goto('http://127.0.0.1:3200' + p, { waitUntil: 'networkidle' }); await pg.waitForTimeout(1500);
  const r = await new AxeBuilder({ page: pg }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const v = r.violations.filter((x) => ['serious', 'critical'].includes(x.impact));
  if (v.length) { bad++; console.log(hh, p, v.map((x) => x.id + ': ' + x.nodes[0].html.slice(0, 100))); }
  await c.close();
}
console.log('filipino axe: pages checked', pages.length * 2, 'with serious/critical:', bad);
await b.close();

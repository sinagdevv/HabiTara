// Screenshots every route at a given viewport. Usage: node scripts/pages.mjs [width] [height] [prefix]
import { chromium } from '@playwright/test';
const [, , w = '1440', h = '900', prefix = 'p'] = process.argv;
const routes = (process.env.ROUTES ? process.env.ROUTES.split(',') : ['', 'home', 'rehearse', 'day', 'care', 'instructions', 'review', 'clinical', 'clinical/assessment', 'clinical/plan', 'clinical/questions', 'clinical/summary', 'settings', 'help']);
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h } });
await ctx.addInitScript(() => { try { localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high' })); } catch {} });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console error]', m.text().slice(0, 200)); });
for (const r of routes) {
  await page.goto('http://127.0.0.1:3200/' + r, { waitUntil: 'networkidle' });
  await page.waitForTimeout(r === '' || ['home', 'rehearse', 'day', 'clinical/assessment'].includes(r) ? 2600 : 700);
  const name = r === '' ? 'overview' : r.replace('/', '-');
  await page.screenshot({ path: `.evidence/${prefix}-${name}.png` });
  console.log('shot', name);
}
await browser.close();

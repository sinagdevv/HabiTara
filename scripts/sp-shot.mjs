// Tahanan interaction shots. node scripts/sp-shot.mjs <hh> <WxH> <step...>  steps: room:<name> obj:<name> door:<name> plan dims view out:<file>
import { chromium } from '@playwright/test';
const [hh = 'reyes', size = '1366x768', ...steps] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800 });
await ctx.addInitScript(([hh, fil]) => { try { if (!sessionStorage.getItem('v3seed')) { sessionStorage.setItem('v3seed', '1'); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: hh, entered: true })); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high', lang: fil ? 'fil' : 'en' })); } } catch {} }, [hh, !!process.env.FIL]);
const page = await ctx.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
await page.goto('http://127.0.0.1:3201/home', { waitUntil: 'networkidle' }); await page.waitForTimeout(2500);
for (const s of steps) {
  const [k, ...r] = s.split(':'); const v = r.join(':');
  if (k === 'click') await page.getByRole('button', { name: new RegExp(v) }).first().click();
  else if (k === 'text') await page.getByText(new RegExp(v)).first().click();
  else if (k === 'wait') await page.waitForTimeout(Number(v));
  else if (k === 'key') await page.keyboard.press(v);
  else if (k === 'out') { await page.waitForTimeout(1300); await page.screenshot({ path: v }); console.log('saved', v); }
}
console.log(errs.length ? errs : 'no errors');
await browser.close();

// README screenshots from the production build (fictional demonstration data only). node scripts/readme-shots.mjs
import { chromium } from '@playwright/test';
const B = 'http://127.0.0.1:3200', out = 'docs/images';
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 860 } });
await ctx.addInitScript(() => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1'); localStorage.clear(); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true })); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: 'reyes', entered: true })); });
const p = await ctx.newPage();
const shot = async (path, name, fn) => { await p.goto(B + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(2500); if (fn) { await fn(); await p.waitForTimeout(1800); } await p.screenshot({ path: `${out}/${name}.png` }); };
await shot('/', 'landing');
await shot('/workspace', 'home');
await shot('/rehearse', 'lakbay', async () => { await p.getByRole('button', { name: /Start rehearsal/ }).first().click(); await p.getByTestId('obstruction-headline').waitFor({ timeout: 40000 }); });
await shot('/plan', 'ayos');
await shot('/day', 'araw');
await shot('/alaga', 'alaga');
await shot('/review', 'review');
await b.close(); console.log('ok');

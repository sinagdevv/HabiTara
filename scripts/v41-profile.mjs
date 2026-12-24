// Kalagayan step screenshots on a fresh household: node scripts/v41-profile.mjs <WxH> <tag> [lang]
import { chromium } from '@playwright/test';
const [size = '1366x768', tag = 'k', lang = 'en'] = process.argv.slice(2); const [w, h] = size.split('x').map(Number); const base = process.env.BASE || 'http://127.0.0.1:3201';
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11'] });
const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800 });
await c.addInitScript((lang) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high', lang })); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: 'reyes', entered: true })); } }, lang);
const p = await c.newPage(); await p.goto(base + '/profile', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
await p.getByTestId('pf-edit-2').click(); await p.waitForTimeout(600); await p.screenshot({ path: `.evidence/v41/after/kalagayan-mobility-${tag}.png` });
await p.getByTestId('mv-wheelchair').check().catch(() => {}); await p.getByRole('button', { name: /done|tapos|susunod|next/i }).first().click().catch(() => {});
await p.goto(base + '/profile', { waitUntil: 'networkidle' }); await p.waitForTimeout(800); await p.getByTestId('pf-edit-3').click(); await p.waitForTimeout(700); await p.screenshot({ path: `.evidence/v41/after/kalagayan-measure-${tag}.png` });
await b.close(); console.log('ok');

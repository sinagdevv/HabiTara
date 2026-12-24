// Cinematic frame sequence of one rehearsal: node scripts/v41-frames.mjs <household> <WxH> [lang] [tag]  (dev server 3201, or BASE)
import { chromium } from '@playwright/test';
const [hh = 'reyes', size = '1366x768', lang = 'en', tag = ''] = process.argv.slice(2); const [w, h] = size.split('x').map(Number); const base = process.env.BASE || 'http://127.0.0.1:3201';
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800 });
await c.addInitScript(([hh, lang]) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high', lang })); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: hh, entered: true })); } }, [hh, lang]);
const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 100)));
await p.goto(base + '/rehearse', { waitUntil: 'networkidle' }); await p.waitForTimeout(3500);
const out = (n) => `.evidence/v41/frames/${hh}${tag}-${w}-${n}.png`;
await p.screenshot({ path: out('0-before') });
await p.getByTestId('run-route').click();
const t0 = Date.now(); const marks = [1200, 3500, 6500, 10000]; let i = 1;
for (const m of marks) { await p.waitForTimeout(Math.max(0, m - (Date.now() - t0))); await p.screenshot({ path: out(`${i++}-during-${m}ms`) }); }
await p.getByTestId('run-route').waitFor({ timeout: 40000 }).catch(() => {}); await p.waitForTimeout(1500);
await p.screenshot({ path: out(`${i}-obstruction`) });
console.log('frames', i + 1, errs);
await b.close();

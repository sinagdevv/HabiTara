// Mobile sheet states on a spatial screen. Usage: node scripts/v41-sheet.mjs <path> <household> <WxH> <tag>   (dev server 3201 unless BASE is set)
import { chromium } from '@playwright/test';
const [path = '/rehearse', hh = 'reyes', size = '390x844', tag = 'rehearse', lang = 'en'] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number); const base = process.env.BASE || 'http://127.0.0.1:3201';
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true });
await c.addInitScript(([hh, lang]) => { try { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high', lang })); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: hh, entered: true })); } } catch {} }, [hh, lang]);
const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 120)));
await p.goto(base + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(3500);
const out = (s) => `.evidence/v41/mobile/${tag}-${w}-${s}.png`;
await p.screenshot({ path: out('half') });
await p.getByRole('button', { name: /collapse panel|itiklop/i }).click(); await p.waitForTimeout(700); await p.screenshot({ path: out('collapsed') });
await p.getByRole('button', { name: /expand panel|buksan nang mas malaki/i }).click(); await p.getByRole('button', { name: /expand panel|buksan nang mas malaki/i }).click(); await p.waitForTimeout(700); await p.screenshot({ path: out('expanded') });
console.log('ok', errs);
await b.close();

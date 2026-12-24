// Usage: node scripts/shot.mjs <path> <out.png> [width] [height] [actions.json]
// Opens the running local app in the installed Edge, waits for the 3D view to settle, and saves a screenshot.
import { chromium } from '@playwright/test';
const [, , path0 = '', out = '.evidence/shot.png', w = '1440', h = '900', actions] = process.argv;
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const HH = process.env.HH || 'reyes', LANG = process.env.LANG_ID || 'en', LITE = process.env.LITE === '1';
await ctx.addInitScript(([hh, lang, lite]) => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high', lang, lite })); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: hh, entered: true })); } } catch {} }, [HH, LANG, LITE]);
const page = await ctx.newPage();
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log('[console]', m.type(), m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 400)));
const path = '/' + path0;
await page.goto('http://127.0.0.1:3200' + path, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
if (actions) { for (const a of JSON.parse(actions)) { if (a.click) await page.click(a.click); if (a.key) await page.keyboard.press(a.key); if (a.wait) await page.waitForTimeout(a.wait); if (a.eval) await page.evaluate(a.eval); } }
await page.screenshot({ path: out });
await browser.close();
console.log('saved', out);

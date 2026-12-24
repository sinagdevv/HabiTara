import { chromium } from '@playwright/test';
const [path, hh, js] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: 1366, height: 768 } });
await c.addInitScript((hh) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, lang: 'fil' })); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: hh, entered: true })); } }, hh);
const p = await c.newPage(); await p.goto('http://127.0.0.1:3201' + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
console.log(await p.evaluate(js));
await b.close();

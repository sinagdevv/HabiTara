import { chromium } from '@playwright/test';
const b = await chromium.launch({ channel: 'msedge' });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
await ctx.addInitScript(() => { try { localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, lite: true })); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: 'reyes', entered: true })); } catch {} });
const p = await ctx.newPage(); await p.goto('http://127.0.0.1:3200/review', { waitUntil: 'networkidle' });
const n = await p.getByRole('button', { name: 'Care team', exact: true }).count();
const fam = await p.getByRole('button', { name: 'Family', exact: true }).count();
console.log('care-team button by accessible name:', n, '| family:', fam);
await b.close();

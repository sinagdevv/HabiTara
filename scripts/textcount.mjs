// Visible-text measurement. Usage: BASE=http://127.0.0.1:3200 node scripts/textcount.mjs out.json   (words a user can see on screen, excluding sr-only text and the dev badge)
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const base = process.env.BASE || 'http://127.0.0.1:3200';
const STATES = [
  ['chooser', '/start', 'reyes'], ['overview', '/', 'reyes'], ['kalagayan', '/profile', 'reyes'], ['tahanan', '/home', 'reyes'],
  ['lakbay-start', '/rehearse', 'reyes'], ['lakbay-obstruction', '/rehearse', 'reyes', 'obstruction'], ['lakbay-santos', '/rehearse', 'santos', 'obstruction-santos'],
  ['ayos', '/plan', 'santos'], ['araw', '/day', 'delacruz'], ['katuwang', '/care', 'delacruz'], ['review', '/review', 'reyes'],
];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const out = {};
for (const [w, h] of [[1366, 768]]) for (const [name, path, hh, act] of STATES) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript((hh) => { try { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high', lang: 'en' })); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: hh, entered: true })); } } catch {} }, hh);
  const page = await ctx.newPage();
  await page.goto(base + path, { waitUntil: 'networkidle' }); await page.waitForTimeout(2500);
  if (act?.startsWith('obstruction')) { // run the journey until it stops, as a user would
    if (act === 'obstruction-santos') { const r = page.getByRole('radio', { name: /dining/i }).first(); if (await r.count()) await r.click().catch(() => {}); await page.waitForTimeout(800); }
    const b = page.getByTestId('run-route'); if (await b.count()) { await b.click().catch(() => {}); } else { const b2 = page.getByRole('button', { name: /begin|simulan/i }).first(); if (await b2.count()) await b2.click().catch(() => {}); }
    await page.waitForTimeout(14000);
  }
  const words = await page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n, txt = [];
    while ((n = walker.nextNode())) { const p = n.parentElement; if (!p || /SCRIPT|STYLE|NOSCRIPT|OPTION/.test(p.tagName) || p.closest('.sr, nextjs-portal, [data-nextjs-toast]') || !vis(p)) continue; const t = n.textContent.trim(); if (t) txt.push(t); }
    return txt.join(' ').split(/\s+/).filter(Boolean).length;
  });
  out[name] = words; console.log(name, words); await ctx.close();
}
fs.writeFileSync(process.argv[2] || 'textcount.json', JSON.stringify(out, null, 1)); await browser.close();

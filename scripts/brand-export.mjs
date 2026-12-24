// Renders the brand SVGs to PNG (favicon, Apple touch icon, PWA icons, Open Graph). node scripts/brand-export.mjs
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const b = await chromium.launch({ channel: 'msedge' });
const svg = (f) => readFileSync(`public/brand/${f}`, 'utf8');
const render = async (html, w, h, out) => { const p = await b.newPage({ viewport: { width: w, height: h } }); await p.setContent(`<html><body style="margin:0">${html}</body></html>`); await p.screenshot({ path: out, omitBackground: true }); await p.close(); };
const icon = svg('habitara-icon.svg');
for (const [n, out] of [[16, 'public/favicon-16.png'], [32, 'public/favicon-32.png'], [180, 'public/apple-touch-icon.png'], [192, 'public/icon-192.png'], [512, 'public/icon-512.png']]) await render(icon.replace('<svg ', `<svg width="${n}" height="${n}" `), n, n, out);
// maskable: symbol inside the 80% safe zone on a full-bleed porcelain square
const sym = svg('habitara-symbol.svg').replace(/<\/?svg[^>]*>/g, '');
await render(`<svg width="512" height="512" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" fill="#F7F5EF"/><g transform="translate(12.8 12.8) scale(.6)">${sym}</g></svg>`, 512, 512, 'public/icon-maskable-512.png');
for (const f of ['habitara-logo-primary', 'habitara-logo-horizontal-light', 'habitara-logo-horizontal-dark', 'habitara-symbol', 'directions']) {
  const s = svg(`${f}.svg`), vb = s.match(/viewBox="0 0 (\d+) (\d+)"/), k = f === 'directions' ? 2 : 4, w = +vb[1] * k, h = +vb[2] * k;
  await render(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;700&family=Newsreader:ital,opsz@0,6..72;1,6..72&display=block"><div style="background:${f.includes('dark') ? '#121D20' : 'transparent'}">${s.replace('<svg ', `<svg width="${w}" height="${h}" `)}</div>`, w, h, `public/brand/${f}.png`);
}
// Open Graph 1200x630: logo, tagline and a still of the real scene
const og = readFileSync('public/previews/reyes.webp').toString('base64');
await render(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;700&family=Newsreader:ital,opsz@0,6..72;1,6..72&display=block">
<div style="width:1200px;height:630px;background:#F7F5EF;display:flex;align-items:center;font-family:Manrope">
 <div style="padding:0 0 0 80px;width:520px">${svg('habitara-logo-horizontal-light.svg').replace('<svg ', '<svg width="420" height="90" ')}
  <p style="font-family:Newsreader;font-size:52px;line-height:1.05;color:#182729;margin:48px 0 18px">Before they come home.</p>
  <p style="font-size:22px;color:#435558;line-height:1.45;margin:0">Prepare the home and plan everyday care for a loved one returning from the hospital.</p></div>
 <img src="data:image/webp;base64,${og}" style="width:640px;margin-left:10px">
</div>`, 1200, 630, 'public/og.png');
await b.close(); console.log('done');

// Pre-render the three household miniatures from the dev server (default http://127.0.0.1:3201) into public/previews/<id>.webp.
// Usage: node scripts/previews.mjs   (one browser, closed at the end)
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
const base = process.env.BASE || 'http://127.0.0.1:3201';
const W = 1600, H = 1000, OUT_W = 960, OUT_H = 640;
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  for (const id of ['reyes', 'santos', 'delacruz']) {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    await ctx.addInitScript((id) => { try {
      localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high', lang: 'en', lite: false, motion: 'reduce' }));
      localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: id, entered: true })); } catch {} }, id);
    const page = await ctx.newPage();
    await page.goto(base + '/', { waitUntil: 'networkidle' }); await page.waitForTimeout(4500);
    await page.addStyleTag({ content: '.hero,.facts,.tools,.toast,.lead-layer,nextjs-portal{display:none!important}' });
    await page.waitForTimeout(400);
    const bb = await page.locator('.stagewrap').boundingBox();
    const png = (await page.screenshot({ clip: bb })).toString('base64');
    const webp = await page.evaluate(async ([b64, OW, OH]) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data, bg = [d[0], d[1], d[2]];
      let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
      for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) { const i = (y * c.width + x) * 4; if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      const pad = 24; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
      let w = x1 - x0, h = y1 - y0; const ar = OW / OH;
      if (w / h < ar) { const nw = h * ar; x0 -= (nw - w) / 2; w = nw; } else { const nh = w / ar; y0 -= (nh - h) / 2; h = nh; }
      const o = document.createElement('canvas'); o.width = OW; o.height = OH; const og = o.getContext('2d');
      og.fillStyle = `rgb(${bg})`; og.fillRect(0, 0, OW, OH); og.drawImage(img, x0, y0, w, h, 0, 0, OW, OH);
      return { data: o.toDataURL('image/webp', 0.88).split(',')[1], bg: `rgb(${bg})`, box: [x0, y0, w, h].map(Math.round) };
    }, [png, OUT_W, OUT_H]);
    writeFileSync(`public/previews/${id}.webp`, Buffer.from(webp.data, 'base64'));
    console.log(id, webp.bg, webp.box);
    await ctx.close();
  }
} finally { await browser.close(); }

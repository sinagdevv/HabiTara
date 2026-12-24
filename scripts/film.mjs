// Captures frames of the opening film at fixed times, for visual review. Usage: node scripts/film.mjs [reduced]
import { chromium } from '@playwright/test';
const reduced = process.argv[2] === 'reduced';
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: reduced ? 'reduce' : 'no-preference' });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 200)); });
await page.goto('http://127.0.0.1:3200/', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=prelude]', { timeout: 20000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: `.evidence/film${reduced ? '-r' : ''}-00prelude.png` });
await page.click('[data-testid=begin-silent]');
const t0 = Date.now();
const times = reduced ? [1500, 5000, 8700, 12300, 15500] : [900, 2600, 4800, 6500, 9000, 10800, 12300, 14000, 15800, 17500];
for (const t of times) {
  const wait = t - (Date.now() - t0); if (wait > 0) await page.waitForTimeout(wait);
  await page.screenshot({ path: `.evidence/film${reduced ? '-r' : ''}-${String(t).padStart(5, '0')}.png` });
  console.log('frame', t, 'intro present:', await page.locator('[data-testid=intro]').count());
}
await browser.close();

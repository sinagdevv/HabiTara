// Kalagayan stepped screenshots. Usage: node scripts/shot-kal.mjs <WxH> <en|fil> <tag>
import { chromium } from '@playwright/test';
const [size = '1366x768', lang = 'en', tag = 'k'] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
const base = 'http://127.0.0.1:3201', out = `.evidence/v4/after/kalagayan-${tag}-${size}-${lang}`;
const browser = await chromium.launch({ channel: 'msedge' });
try {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800 });
  await ctx.addInitScript(([lang]) => { try { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1');
    localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high', lang }));
    localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: 'reyes', entered: true })); } } catch {} }, [lang]);
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  await page.goto(base + '/profile', { waitUntil: 'networkidle' }); await page.waitForTimeout(800);
  await page.screenshot({ path: out + '-summary.png' });
  await page.getByTestId('pf-edit-2').click(); await page.getByTestId('mobility-selector').waitFor(); await page.waitForTimeout(500);
  await page.screenshot({ path: out + '-s2.png' });
  await page.getByTestId('mv-wheelchair').click(); await page.getByTestId('pf-done').click();
  await page.getByTestId('pf-edit-3').click(); await page.waitForTimeout(500);
  await page.screenshot({ path: out + '-s3.png' });
  await page.getByTestId('eq-width').fill(''); await page.waitForTimeout(400);
  await page.screenshot({ path: out + '-s3-unknown.png' });
  await page.getByTestId('pf-done').click();
  await page.getByTestId('pf-edit-4').click(); await page.getByTestId('need-bathroom').click(); await page.waitForTimeout(300);
  await page.screenshot({ path: out + '-s4.png' });
  await page.getByTestId('pf-done').click();
  await page.getByTestId('pf-edit-5').click(); await page.waitForTimeout(300);
  await page.screenshot({ path: out + '-s5.png', fullPage: true });
  console.log('ok', errs);
} finally { await browser.close(); }

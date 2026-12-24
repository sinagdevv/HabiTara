import { chromium } from '@playwright/test';
const [size = '1366x768', lang = 'en'] = process.argv.slice(2); const [w, h] = size.split('x').map(Number);
const browser = await chromium.launch({ channel: 'msedge' });
try {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800 });
  await ctx.addInitScript(([lang]) => { try { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1');
    localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high', lang })); } } catch {} }, [lang]);
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:3201/start/new', { waitUntil: 'networkidle' });
  await page.getByTestId('wiz-name').fill('Lina'); await page.getByTestId('wiz-next').click();
  await page.getByTestId('mobility-selector').waitFor();
  await page.getByTestId('mv-wheelchair').click(); await page.getByTestId('wiz-width').fill('64'); await page.getByTestId('wiz-length').fill('100');
  await page.screenshot({ path: `.evidence/v4/after/wizard-s2-${size}-${lang}.png`, fullPage: true });
  console.log('ok');
} finally { await browser.close(); }

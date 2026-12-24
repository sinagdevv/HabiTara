// Mini regression for the Tahanan flows e2e relies on. node scripts/sp-check.mjs
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('v3seed')) { sessionStorage.setItem('v3seed', '1'); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: 'reyes', entered: true })); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high' })); } } catch {} });
const page = await ctx.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('habitara:v1:hh:reyes') ?? 'null'));
const ok = (n, c) => console.log(c ? 'PASS' : 'FAIL', n);
const state = async () => JSON.parse(await page.locator('[data-testid=state]').first().textContent());
await page.goto('http://127.0.0.1:3201/home', { waitUntil: 'networkidle' }); await page.waitForTimeout(2500);
// 1 list selection + keyboard + undo/redo
await page.getByRole('button', { name: /Dining area/ }).first().click();
await page.getByRole('button', { name: /Dining table/ }).first().click();
ok('object selected', (await state()).object === 'dining-set');
await page.getByTestId('viewport').focus(); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(300);
ok('moved 10cm', (await saved()).layout['dining-set'].y === 219.5);
ok('one Undo button', (await page.getByRole('button', { name: 'Undo', exact: true }).count()) === 1);
await page.keyboard.press('Control+z'); await page.waitForTimeout(300); ok('ctrl+z', (await saved()).layout['dining-set'].y === 209.5);
await page.keyboard.press('Control+y'); await page.waitForTimeout(300); ok('ctrl+y', (await saved()).layout['dining-set'].y === 219.5);
ok('objbar text', (await page.locator('.objbar').count()) === 1);
await page.getByRole('button', { name: 'Restore original home' }).click();
await page.getByRole('alertdialog').getByRole('button', { name: 'Restore original home' }).click(); await page.waitForTimeout(400);
ok('restore', (await saved()).layout['dining-set'].y === 209.5);
// fixed object
await page.getByRole('button', { name: /^Kitchen/ }).first().click(); await page.getByRole('button', { name: /Refrigerator/ }).first().click();
ok('fixed text', (await page.locator('.objbar').textContent()).includes('Fixed in this home'));
// 2 door width via room
await page.goto('http://127.0.0.1:3201/home', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /Bathroom/ }).first().click();
const f = page.getByLabel('Opening width').first();
await f.fill('500'); await f.press('Enter'); await page.waitForTimeout(300);
ok('refused alert', await page.getByRole('alert').first().isVisible());
await f.fill('70'); await f.press('Enter'); await page.waitForTimeout(400);
ok('70 saved', (await saved()).plan.openings.find((o) => o.id === 'bathroom-door').width === 70);
await page.getByRole('button', { name: 'Undo', exact: true }).click(); await page.waitForTimeout(300);
ok('undo 60', (await saved()).plan.openings.find((o) => o.id === 'bathroom-door').width === 60);
await page.getByRole('button', { name: 'Redo', exact: true }).click(); await page.waitForTimeout(300);
ok('redo 70', (await saved()).plan.openings.find((o) => o.id === 'bathroom-door').width === 70);
// 3 door selection: anchored control
await page.getByRole('button', { name: 'Bathroom door' }).first().click(); await page.waitForTimeout(500);
ok('door in state', (await state()).door === 'bathroom-door');
const g = page.locator('.selbar').getByLabel('Opening width'); await g.fill('68'); await g.press('Enter'); await page.waitForTimeout(300);
ok('anchored edit 68', (await saved()).plan.openings.find((o) => o.id === 'bathroom-door').width === 68);
await page.getByRole('button', { name: 'How to measure', exact: true }).last().click();
ok('howto figure', (await page.locator('.howto svg[role=img]').count()) === 1);
await page.keyboard.press('Escape');
// 4 view menu
await page.getByRole('button', { name: 'View', exact: true }).click();
ok('menu open', (await page.getByRole('menuitem').count()) === 4);
await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
ok('menu closed after pick', (await page.getByRole('menuitem').count()) === 0);
await page.getByRole('button', { name: 'View', exact: true }).click(); await page.keyboard.press('Escape');
ok('esc closes + focus back', (await page.getByRole('menuitem').count()) === 0 && (await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'View');
// 5 wall limit
await page.goto('http://127.0.0.1:3201/home', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /Dining area/ }).first().click(); await page.getByRole('button', { name: /Potted plant/ }).first().click();
await page.getByTestId('viewport').focus(); for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
ok('wall stops plant', (await saved()).layout['plant-dining'].x <= 640);
// 6 overview toolbar
await page.goto('http://127.0.0.1:3201/', { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
ok('overview has no Measurements/Undo', (await page.getByRole('button', { name: /Measurements|Undo/ }).count()) === 0);
// 7 rehearse: undo not shown
await page.goto('http://127.0.0.1:3201/rehearse', { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
ok('rehearse no stage undo', (await page.getByRole('button', { name: 'Undo', exact: true }).count()) === 0);
console.log(errs.length ? errs : 'no page errors');
await browser.close();

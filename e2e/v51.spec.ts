import { test, expect, type Page } from '@playwright/test';

// V5.1: landing page, entry flow, film hand-off, returning sessions, fallbacks.
const fresh = (page: Page, prefs: Record<string, unknown> = { introSeen: true }) => page.addInitScript((p) => {
  if (sessionStorage.getItem('v51')) return; sessionStorage.setItem('v51', '1'); localStorage.clear();
  if (p) localStorage.setItem('habitara:v1:prefs', JSON.stringify(p));
}, prefs);
const returning = (page: Page, active = 'santos') => page.addInitScript((a) => {
  if (sessionStorage.getItem('v51')) return; sessionStorage.setItem('v51', '1'); localStorage.clear();
  localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true }));
  localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: a, entered: true }));
}, active);

test('the root is the landing page, without the app shell; /welcome is an alias', async ({ page }) => {
  await fresh(page, { introSeen: true });
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
  await expect(page.getByTestId('ld-hero')).toHaveText('Before they come home.');
  await expect(page.locator('nav.rail')).toHaveCount(0);
  await expect(page.locator('.tools')).toHaveCount(0);
  await page.goto('/welcome', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('ld-hero')).toHaveText('Before they come home.');
  for (const n of ['The Experience', 'How It Works']) await expect(page.getByRole('link', { name: n })).toBeVisible({ visible: true }).catch(async () => { expect(page.viewportSize()!.width).toBeLessThan(900); });
  await expect(page.getByTestId('ld-enter-nav')).toHaveCount(0);                                // V6: no duplicate entry button in the header
  await expect(page.getByTestId('ld-resume')).toHaveCount(0);                                     // nothing to resume yet
});

test('the six chapters say what the app does; the Reyes figures are marked fictional', async ({ page }) => {
  await fresh(page);
  await page.goto('/welcome', { waitUntil: 'networkidle' });
  for (const h of ['Tomorrow, Tatay Ernesto comes home.', 'Will the wheelchair fit?', 'Make room with what you have.', 'Care, one day at a time.', 'Every house is different.', "Let's prepare for home."]) await expect(page.getByRole('heading', { name: h })).toBeAttached();
  const m = page.getByTestId('ld-measure');
  await expect(m).toContainText('60 cm'); await expect(m).toContainText('68 cm'); await expect(m).toContainText('8 cm');
  await expect(page.getByTestId('ld-ch-2')).toContainText('Fictional demonstration');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('Set up my home opens setup; Try the story opens the Reyes story in one click', async ({ page }) => {
  await fresh(page);
  await page.goto('/welcome', { waitUntil: 'networkidle' });
  await page.getByTestId('ld-enter').click();
  await expect(page).toHaveURL(/\/start\/new$/);
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.getByTestId('ld-demo-hero').click();
  await expect(page).toHaveURL(/\/story$/);
  await expect(page.getByTestId('story-q')).toContainText('Ernesto');
  await page.goto('/welcome', { waitUntil: 'networkidle' });
  await page.getByTestId('ld-create').click();
  await expect(page).toHaveURL(/\/start\/new/);
});

test('the opening plays once per browsing session: a refresh does not replay it, a new tab does', async ({ page, context }, info) => {
  test.skip(info.project.name === 'mobile', 'desktop opening');
  await page.addInitScript(() => { try { localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: 'reyes', entered: true })); } catch { /* ignore */ } });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('ld-skip')).toBeVisible();                                       // even for a returning visitor
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ld-skip')).toHaveCount(0);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await expect(page.getByTestId('ld-skip')).toHaveCount(0);
  await page.goto('/workspace', { waitUntil: 'networkidle' });                                  // a deep link is never interrupted
  await expect(page.getByTestId('ld-skip')).toHaveCount(0);
  const tab = await context.newPage();
  await tab.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(tab.getByTestId('ld-skip')).toBeVisible({ timeout: 10_000 });
  await tab.close();
});

test('a returning visitor sees no opening and can Resume their household directly', async ({ page }) => {
  await returning(page, 'santos');
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('ld-resume')).toHaveText('Continue my home');
  await expect(page.locator('#ld-main')).toContainText('Santos');
  await page.getByTestId('ld-resume').click();
  await expect(page.getByTestId('household-switch')).toHaveValue('santos');
});

test('the landing scene shows the fictional Reyes house and never replaces the visitor\'s active household', async ({ page }) => {
  await returning(page, 'delacruz');
  await page.goto('/welcome', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const idx = await page.evaluate(() => JSON.parse(localStorage.getItem('habitara:v1:index')!));
  expect(idx.active).toBe('delacruz');
  await page.goto('/workspace', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: /Ramon is coming home/ })).toBeVisible();      // the app still shows their household
});

test('Filipino: the landing page switches language and keeps it', async ({ page }) => {
  await fresh(page);
  await page.goto('/welcome', { waitUntil: 'networkidle' });
  await page.getByRole('radio', { name: 'FIL' }).click();
  await expect(page.getByTestId('ld-hero')).toHaveText('Bago sila umuwi.');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByTestId('ld-hero')).toHaveText('Bago sila umuwi.');
});

test('phones and Gaan get still renders, not a WebGL canvas; the page stays usable', async ({ page }, info) => {
  await fresh(page, { lite: true });
  await page.goto('/welcome', { waitUntil: 'networkidle' });
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.locator('img.ld-still').first()).toBeVisible();
  await expect(page.getByTestId('ld-enter')).toBeVisible();
  if (info.project.name === 'desktop') {
    await page.evaluate(() => { localStorage.setItem('habitara:v1:prefs', JSON.stringify({ lite: false })); });
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('canvas')).toHaveCount(1);                                         // exactly one scene for the whole page
  }
});

test('keyboard: skip link, navigation and the main action are reachable', async ({ page }) => {
  await fresh(page);
  await page.goto('/welcome', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  if (await page.getByTestId('ld-skip').count()) await page.keyboard.press('Escape');            // the opening's Skip has focus first
  await page.reload({ waitUntil: 'networkidle' });                                                // same session: no opening, a normal page load
  await expect(page.getByTestId('ld-skip')).toHaveCount(0);
  await page.keyboard.press('Tab');
  await expect(page.locator('a.skip')).toBeFocused();
  await page.getByTestId('ld-enter').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/start\/new$/);
});

test('V6: exploring Home never exposes editing tools, and nothing selected follows into Daily Care', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'pointer selection in 3D');
  await page.addInitScript(() => { if (sessionStorage.getItem('v6s')) return; sessionStorage.setItem('v6s', '1'); localStorage.clear(); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true })); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: 'reyes', entered: true })); });
  await page.goto('/home', { waitUntil: 'networkidle' });                                         // the editor: select a piece of furniture
  await page.getByRole('button', { name: /Kitchen/ }).first().click();
  await page.getByRole('button', { name: /counter/i }).first().click();
  await expect(page.locator('.objbar')).toBeVisible();
  await page.locator('nav.rail').getByRole('link', { name: 'Daily Care', exact: true }).click();
  await expect(page).toHaveURL(/\/alaga$/);
  await expect(page.locator('.objbar')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Remove/ })).toHaveCount(0);
  await page.locator('nav.rail').getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page.locator('.objbar')).toHaveCount(0);                                          // Home explores; it does not edit
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem('habitara:v1:hh:reyes') ?? '{}')).selectedObject ?? null).toBeNull();
});

// V7: the default demo is a story told with the house; one question and one action per stage; nothing saved changes.
test('V7 story: six stages with one obvious action each, real route result, then Explore freely; saved data untouched', async ({ page }) => {
  await page.addInitScript(() => { if (sessionStorage.getItem('v7s')) return; sessionStorage.setItem('v7s', '1'); localStorage.clear(); sessionStorage.setItem('habitara:opening', '1'); });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.getByTestId('ld-demo-hero').click();
  await expect(page.getByTestId('story')).toBeVisible();
  await expect(page.locator('nav.rail')).toBeHidden();                                            // no workspace chrome in the story
  await expect(page.locator('.tools')).toHaveCount(0);
  const act = page.getByTestId('story-action');
  await expect(page.getByTestId('story-q')).toContainText('first day');
  await act.click();                                                                               // 1 -> 2
  await expect(page.getByTestId('story-q')).toContainText('Where will he spend');
  await act.click(); await expect(act).toHaveText(/Next/); await act.click();                       // show his bedroom -> 3
  await expect(page.getByTestId('story-q')).toContainText('bathroom');
  await act.click();                                                                               // try the route
  await expect(act).toHaveText(/Next/, { timeout: 40_000 });
  await expect(page.getByTestId('story-figure')).toContainText('8 cm');
  await act.click();                                                                               // -> 4
  await act.click(); await expect(page.getByTestId('story-whatif')).toBeVisible({ timeout: 40_000 });
  await expect(act).toHaveText(/Next/, { timeout: 40_000 }); await act.click();                     // -> 5
  await expect(page.getByTestId('story-day')).toContainText('Nobody yet');
  await act.click(); await expect(page.getByTestId('story-day')).toContainText('waiting');           // a request, not a yes
  await act.click();                                                                               // -> 6
  await expect(page.getByTestId('story-review')).toContainText('8 cm');
  await act.click();                                                                               // finish
  await page.getByTestId('story-end-free').click();
  await expect(page).toHaveURL(/\/workspace$/);
  await expect(page.getByTestId('household-switch')).toHaveValue('reyes');
  const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('habitara:v1:hh:reyes') ?? 'null') ?? 'null');
  expect(saved?.structural?.openingWidth?.['bathroom-door'] ?? null).toBeNull();                   // the what-if never touched the saved household
  expect(Object.keys(saved?.requests ?? {})).toHaveLength(0);
});

test('V7 landing: one fixed canvas that never resizes while scrolling down and back up', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'desktop 3D landing');
  await page.addInitScript(() => { try { sessionStorage.setItem('habitara:opening', '1'); } catch { /* */ } });
  await page.goto('/', { waitUntil: 'networkidle' });
  const size = () => page.locator('canvas').first().evaluate((c) => `${c.clientWidth}x${c.clientHeight}`);
  const s0 = await size();
  for (let i = 0; i < 30; i++) await page.mouse.wheel(0, 300);
  await page.waitForTimeout(500);
  expect(await size()).toBe(s0);
  for (let i = 0; i < 30; i++) await page.mouse.wheel(0, -300);
  await page.waitForTimeout(500);
  expect(await size()).toBe(s0);
  expect(await page.locator('canvas').count()).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('V7 Family: a plain day schedule first; everyone\'s hours are behind a disclosure', async ({ page }) => {
  await page.addInitScript(() => { if (sessionStorage.getItem('v7f')) return; sessionStorage.setItem('v7f', '1'); localStorage.clear(); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true })); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: 'reyes', entered: true })); });
  await page.goto('/care', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('family-day')).toContainText('Nobody yet');
  await expect(page.getByTestId('availability-matrix')).toBeHidden();
  await page.getByText("See everyone's hours").click();
  await expect(page.getByTestId('availability-matrix')).toBeVisible();
});

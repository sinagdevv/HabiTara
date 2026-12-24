import { test, expect, type Page } from '@playwright/test';

// V5.1: landing page, entry flow, film hand-off, returning sessions, fallbacks.
const fresh = (page: Page, prefs?: Record<string, unknown>) => page.addInitScript((p) => {
  if (sessionStorage.getItem('v51')) return; sessionStorage.setItem('v51', '1'); localStorage.clear();
  if (p) localStorage.setItem('habitara:v1:prefs', JSON.stringify(p));
}, prefs);
const returning = (page: Page, active = 'santos') => page.addInitScript((a) => {
  if (sessionStorage.getItem('v51')) return; sessionStorage.setItem('v51', '1'); localStorage.clear();
  localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true }));
  localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: a, entered: true }));
}, active);

test('a first visit lands on the landing page, without the app shell and without auto-playing the film', async ({ page }) => {
  await fresh(page);
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(page.getByTestId('ld-hero')).toHaveText('Before they come home.');
  await expect(page.locator('nav.rail')).toHaveCount(0);
  await expect(page.locator('.tools')).toHaveCount(0);
  await expect(page.getByTestId('intro')).toHaveCount(0);
  for (const n of ['The Experience', 'How It Works']) await expect(page.getByRole('link', { name: n })).toBeVisible({ visible: true }).catch(async () => { expect(page.viewportSize()!.width).toBeLessThan(900); });
  await expect(page.getByTestId('ld-enter-nav')).toBeVisible();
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

test('Enter goes to household selection; Explore and Create reach the entry flow', async ({ page }) => {
  await fresh(page);
  await page.goto('/welcome', { waitUntil: 'networkidle' });
  await page.getByTestId('ld-enter').click();
  await expect(page).toHaveURL(/\/start$/);
  await page.goto('/welcome', { waitUntil: 'networkidle' });
  await page.getByTestId('ld-create').click();
  await expect(page).toHaveURL(/\/start\/new/);
});

test('Watch the introduction plays the film once and hands over to household selection; Escape skips', async ({ page }) => {
  await fresh(page);
  await page.goto('/welcome', { waitUntil: 'networkidle' });
  await page.getByTestId('ld-watch').click();
  await expect(page.getByTestId('prelude')).toBeVisible();
  await page.getByTestId('begin-silent').click();
  await expect(page.getByTestId('intro')).toHaveAttribute('data-phase', 'film');
  await page.waitForTimeout(1500);
  await expect(page.getByTestId('intro')).toHaveAttribute('data-phase', 'film');                  // not remounted back to the prelude
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('intro')).toHaveCount(0);
  await expect(page).toHaveURL(/\/start$/);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByTestId('intro')).toHaveCount(0);                                        // never replays on its own
});

test('a returning visitor opens straight into their household; the landing page offers Resume', async ({ page }) => {
  await returning(page, 'santos');
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
  await expect(page.getByTestId('household-switch')).toHaveValue('santos');
  await page.goto('/welcome', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('ld-resume')).toContainText('Santos');
  await page.getByTestId('ld-resume').click();
  await expect(page.getByTestId('household-switch')).toHaveValue('santos');
});

test('the landing scene shows the fictional Reyes house and never replaces the visitor\'s active household', async ({ page }) => {
  await returning(page, 'delacruz');
  await page.goto('/welcome', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const idx = await page.evaluate(() => JSON.parse(localStorage.getItem('habitara:v1:index')!));
  expect(idx.active).toBe('delacruz');
  await page.goto('/', { waitUntil: 'networkidle' });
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
  await page.keyboard.press('Tab');
  await expect(page.locator('a.skip')).toBeFocused();
  await page.getByTestId('ld-enter').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/start$/);
});

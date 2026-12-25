import { test, expect, type Page } from '@playwright/test';
import { beginRoute } from './helpers';

/** Open a path as a given household and language. */
async function openAs(page: Page, path: string, hh: string, extra: Record<string, unknown> = {}) {
  await page.addInitScript(([hh, extra]) => {
    try {
      if (!sessionStorage.getItem('s41')) {
        sessionStorage.setItem('s41', '1');
        localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high', ...(extra as object) }));
        localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: hh, entered: true }));
      }
    } catch { /* ignore */ }
  }, [hh, extra] as const);
  await page.goto(path, { waitUntil: 'networkidle' });
}

test.describe('V4.1 phone sheet', () => {
  test('three states: collapsed keeps Begin in reach, half and expanded step by step, keyboard works', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'phone layout');
    await openAs(page, '/rehearse', 'reyes');
    const work = page.locator('.work');
    await expect(work).toHaveAttribute('data-sheet', 'half');
    await page.getByRole('button', { name: /Collapse panel/ }).click();
    await expect(work).toHaveAttribute('data-sheet', 'collapsed');
    const begin = page.locator('.sheet-bar').getByRole('button', { name: /Start rehearsal/ });
    await expect(begin).toBeVisible();                                                     // the primary action survives the collapse
    const box = await begin.boundingBox();
    expect(box && box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
    await page.getByRole('button', { name: /Expand panel/ }).click();
    await page.getByRole('button', { name: /Expand panel/ }).click();
    await expect(work).toHaveAttribute('data-sheet', 'full');
    const grip = page.locator('.sheet-handle');
    await grip.focus();
    await page.keyboard.press('ArrowDown');
    await expect(work).toHaveAttribute('data-sheet', 'half');
    await page.keyboard.press('End');
    await expect(work).toHaveAttribute('data-sheet', 'full');
    await page.keyboard.press('Home');
    await expect(work).toHaveAttribute('data-sheet', 'collapsed');
  });

  test('dragging the grip up opens the sheet', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'phone layout');
    await openAs(page, '/rehearse', 'reyes');
    await page.getByRole('button', { name: /Collapse panel/ }).click();
    await expect(page.locator('.sheet-bar')).toBeVisible();
    await page.waitForTimeout(600);                                                        // let the height transition finish so the grip is where we measure it
    const grip = page.locator('.sheet-handle'), b = (await grip.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y - 260, { steps: 8 });
    await page.mouse.up();
    await expect(page.locator('.work')).not.toHaveAttribute('data-sheet', 'collapsed');
  });

  test('the Care team switch and household name are not cut off at 360 px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openAs(page, '/day', 'delacruz');
    await expect(page.getByRole('button', { name: 'Care team', exact: true })).toBeVisible();
    const sel = page.getByTestId('household-switch');
    const clipped = await sel.evaluate((el: HTMLSelectElement) => el.scrollWidth > el.clientWidth + 1);
    expect(clipped).toBe(false);
  });
});

test.describe('V4.1 focused rehearsal', () => {
  test('while the chair travels the chrome steps back; Stop and Exit are there; the finding returns the chrome', async ({ page }) => {
    await openAs(page, '/rehearse', 'reyes');
    await page.getByTestId('run-route').click();
    await expect(page.getByTestId('journey-bar')).toBeVisible();
    await expect(page.locator('.rail')).toBeHidden();
    await expect(page.getByTestId('journey-bar').getByRole('button', { name: /Pause|Resume/ })).toBeVisible();
    await expect(page.getByTestId('journey-bar').getByRole('button', { name: 'Exit' })).toBeVisible();
    await page.getByTestId('stop-route').click();                                          // Stop ends the run
    await expect(page.getByTestId('journey-bar')).toHaveCount(0);
    await expect(page.locator('.rail')).toBeVisible();
    await beginRoute(page);                                                                // a full run still ends in the finding
    await expect(page.getByTestId('obstruction-headline')).toContainText('8 cm too narrow');
    await expect(page.locator('.rail')).toBeVisible();
  });
});

test.describe('V4.1 Filipino names', () => {
  test('rooms and furniture of the demonstration homes are Filipino; typed names are untouched', async ({ page }) => {
    await openAs(page, '/home', 'santos', { lang: 'fil' });
    await expect(page.locator('.hm-chip', { hasText: 'Tulugan' }).first()).toBeVisible();
    await expect(page.locator('.hm-chip', { hasText: 'Sala at kainan' }).first()).toBeVisible();
    await expect(page.getByText('Sleeping area', { exact: true })).toHaveCount(0);
  });
  test('the screen reader name of the 3D view and the timeline buttons follow the language', async ({ page }) => {
    await openAs(page, '/day', 'delacruz', { lang: 'fil' });
    await expect(page.getByTestId('prev-activity')).toHaveAttribute('title', 'Nakaraang gawain');
    await expect(page.getByTestId('viewport')).toHaveAttribute('aria-label', /ang tahanan/);
  });
});

test.describe('V4.1 Katuwang', () => {
  test('the heading counts everything that is listed, grouped by kind', async ({ page }) => {
    await openAs(page, '/care', 'delacruz');
    const section = page.getByTestId('needs-someone');
    const rows = await section.locator('.kw-row').count();
    expect(rows).toBeGreaterThan(1);
    await expect(section.getByRole('heading', { level: 2 })).toContainText(new RegExp(`${rows} things need attention`));
    await expect(section.getByRole('heading', { level: 3 }).first()).toBeVisible();        // grouped: waiting, not available, double-booked
    await page.getByText("See everyone's hours").click();                                       // V7: the grid and its legend are the detailed view
    await expect(page.locator('.kw-legend')).toBeVisible();
  });
});

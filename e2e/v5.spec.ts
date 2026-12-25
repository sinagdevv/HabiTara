import { test, expect, type Page } from '@playwright/test';

// V5: four destinations, Alaga (real daily care reminders), real vs simulated separation, scoped demo resets, presentation mode, Gaan.
const SEED = 'v5seed';
async function openV5(page: Page, path: string, prefs: Record<string, unknown> = { introSeen: true }, extra?: () => void) {
  await page.addInitScript(([p, k]) => { try { if (!sessionStorage.getItem(k as string)) {
    sessionStorage.setItem(k as string, '1');
    localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: 'reyes', entered: true }));
    localStorage.setItem('habitara:v1:prefs', JSON.stringify(p));
  } } catch { /* ignore */ } }, [prefs, SEED] as [Record<string, unknown>, string]);
  if (extra) await page.addInitScript(extra);
  await page.goto(path === '/' ? '/workspace' : path, { waitUntil: 'networkidle' });
}
const hh = (page: Page, id = 'reyes') => page.evaluate((i) => JSON.parse(localStorage.getItem('habitara:v1:hh:' + i) ?? 'null'), id);
const flushed = async (page: Page, id: string, pred: (h: { alaga: { reminders: { title: string }[]; records: Record<string, { state: string | null }> } }) => boolean) =>
  expect.poll(async () => { const h = await hh(page, id); return !!h && pred(h); }, { timeout: 5000 }).toBe(true);

test.describe('V5 navigation', () => {
  test('four primary destinations with plain-language section tabs', async ({ page }, info) => {
    await openV5(page, '/alaga');
    const nav = page.locator('nav.rail');
    for (const n of ['Home', 'Rehearse', 'Daily Care', 'Review']) await expect(nav.getByRole('link', { name: n, exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Daily Care', exact: true })).toHaveAttribute('aria-current', 'page');
    const tabs = page.locator('nav.tabs');
    for (const n of ["Today's care", 'Day plan', 'Family']) await expect(tabs.getByRole('link', { name: n })).toBeVisible();
    await page.goto('/plan', { waitUntil: 'networkidle' });
    await expect(nav.getByRole('link', { name: 'Home', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('back-home')).toBeVisible();                                     // V6: Home's sub-pages say where you are and how to go back
    await expect(page.locator('nav.tabs').getByRole('link')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), info.project.name).toBeLessThanOrEqual(0);
  });
});

test.describe('Alaga', () => {
  test('create, record with reported time, correct with history, and the record persists across reload', async ({ page }) => {
    await openV5(page, '/alaga');
    await page.getByTestId('alaga-add').click();
    await page.getByTestId('alaga-f-category').selectOption('medication');
    await page.getByTestId('alaga-f-med').fill('Test medicine X');
    await page.getByTestId('alaga-f-time').fill('00:01');
    await page.getByTestId('alaga-f-save').click();
    const item = page.getByTestId('alaga-item').filter({ hasText: 'Test medicine X' });
    await expect(item).toBeVisible();
    await expect(item.getByTestId('alaga-status')).toHaveText(/Unconfirmed|Due/);            // nothing is "done" until someone says so
    await item.getByTestId('alaga-record').click();
    await expect(page.getByTestId('alaga-dialog')).toBeVisible();
    await page.getByTestId('alaga-dialog').locator('input[type=time]').fill('00:05');
    await page.getByTestId('alaga-save-record').click();
    await expect(item.getByTestId('alaga-status')).toContainText('Completion recorded');
    await flushed(page, 'reyes', (h) => Object.values(h.alaga.records).some((r) => r.state === 'done'));
    await page.reload({ waitUntil: 'networkidle' });
    await expect(item.getByTestId('alaga-status')).toContainText('Completion recorded');
    // correction: back to unconfirmed, history kept
    await item.getByTestId('alaga-correct').click();
    await page.getByTestId('alaga-clear').click();
    await expect(item.getByTestId('alaga-status')).not.toContainText('Completion recorded');
    await page.getByTestId('alaga-history').locator('summary').click();
    await expect(page.getByTestId('alaga-history')).toContainText('Test medicine X');
    await flushed(page, 'reyes', (h) => Object.values(h.alaga.records).some((r) => (r as unknown as { history: unknown[] }).history.length === 2));
  });

  test('selected weekdays and editing from today on', async ({ page }) => {
    await openV5(page, '/alaga');
    await page.getByTestId('alaga-add').click();
    await page.getByTestId('alaga-f-title').fill('Therapy sheet');
    await page.getByTestId('alaga-f-repeat').selectOption('weekdays');
    await page.getByTestId('alaga-f-save').click();
    await flushed(page, 'reyes', (h) => h.alaga.reminders.some((r) => r.title === 'Therapy sheet'));
    const r = (await hh(page)).alaga.reminders.find((x: { title: string }) => x.title === 'Therapy sheet');
    expect(r.repeat).toBe('weekdays');
    expect(r.days).toEqual([1, 2, 3, 4, 5]);
  });

  test('snooze is not completion', async ({ page }) => {
    await openV5(page, '/alaga');
    await page.getByTestId('alaga-add').click();
    await page.getByTestId('alaga-f-title').fill('Snooze me');
    const now = new Date(); const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    await page.getByTestId('alaga-f-time').fill(hhmm);
    await page.getByTestId('alaga-f-save').click();
    const item = page.getByTestId('alaga-item').filter({ hasText: 'Snooze me' });
    await item.getByTestId('alaga-more').click();                                                   // V6: secondary actions behind More
    await item.getByTestId('alaga-snooze').click();
    await expect(item.getByTestId('alaga-status')).toHaveText('Snoozed');
    await flushed(page, 'reyes', (h) => Object.values(h.alaga.records).some((x) => (x as unknown as { title: string }).title === 'Snooze me' && x.state === null));
  });

  test('the simulated day never changes real care records', async ({ page }) => {
    await openV5(page, '/day');
    await expect(page.getByTestId('today-real')).toBeVisible();
    const before = JSON.stringify((await hh(page))?.alaga ?? null);
    await page.getByTestId('next-activity').click(); await page.getByTestId('next-activity').click();
    await page.getByTestId('restart-day').click();
    await page.waitForTimeout(800);
    const after = (await hh(page))?.alaga ?? null;
    if (before !== 'null') expect(JSON.stringify(after)).toBe(before);
    await expect(page.getByTestId('today-real').getByRole('button')).toHaveCount(0);   // read-only in the simulation
  });

  test('notifications are asked for only when turned on; denied permission is explained', async ({ page, context }) => {
    await context.clearPermissions();
    await openV5(page, '/alaga');
    await page.getByTestId('alaga-alerts').locator('summary').click();
    const perm = await page.evaluate(() => ('Notification' in window ? Notification.permission : 'unsupported'));
    if (perm === 'denied') { await expect(page.getByTestId('alaga-denied')).toBeVisible(); await expect(page.getByTestId('alaga-notify')).toBeDisabled(); }
    else if (perm !== 'unsupported') {
      await context.grantPermissions(['notifications']);
      await page.getByTestId('alaga-notify').check();
      expect(JSON.parse(await page.evaluate(() => localStorage.getItem('habitara:v1:prefs') ?? '{}')).alagaNotify).toBe(true);
    }
  });
});

test.describe('Demo resets', () => {
  test('resetting demonstrations restores seeded reminders and never touches a custom household or preferences', async ({ page }) => {
    await openV5(page, '/alaga', { introSeen: true, theme: 'evening' });
    // a custom household with a real reminder
    await page.evaluate(() => {
      const r = JSON.parse(localStorage.getItem('habitara:v1:hh:reyes')!);
      const c = { ...r, meta: { ...r.meta, id: 'mine', kind: 'custom', name: 'Our home', demoKey: undefined }, alaga: { reminders: [{ ...r.alaga.reminders[0], id: 'real-1', title: 'Real reminder' }], records: {} } };
      localStorage.setItem('habitara:v1:hh:mine', JSON.stringify(c));
      const ix = JSON.parse(localStorage.getItem('habitara:v1:index')!); ix.ids.push('mine'); localStorage.setItem('habitara:v1:index', JSON.stringify(ix));
    });
    const custom = await page.evaluate(() => localStorage.getItem('habitara:v1:hh:mine'));
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByTestId('alaga-add').click();
    await page.getByTestId('alaga-f-title').fill('Added to demo');
    await page.getByTestId('alaga-f-save').click();
    await flushed(page, 'reyes', (h) => h.alaga.reminders.some((r) => r.title === 'Added to demo'));
    await page.goto('/settings', { waitUntil: 'networkidle' });
    await page.getByTestId('reset-demo').click();
    await page.getByRole('alertdialog').getByRole('button').first().click();
    await flushed(page, 'reyes', (h) => !h || !h.alaga.reminders.some((r) => r.title === 'Added to demo'));
    await page.goto('/alaga', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('alaga-item').first()).toBeVisible();          // seeded fictional reminders are back
    await expect(page.getByText('Added to demo')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('habitara:v1:hh:mine'))).toBe(custom);
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('habitara:v1:prefs') ?? '{}')).theme).toBe('evening');
  });

  test('household selector offers a quick reset for the current demonstration, with confirmation', async ({ page }) => {
    await openV5(page, '/alaga');
    await page.getByTestId('household-switch').selectOption('__reset');
    await expect(page.getByRole('alertdialog')).toContainText('never touched');
    await page.getByRole('alertdialog').getByRole('button', { name: /cancel/i }).click();
    await expect(page.getByTestId('household-switch')).toHaveValue('reyes');
  });

  test('preferences reset is separate and keeps households', async ({ page }) => {
    await openV5(page, '/settings', { introSeen: true, theme: 'evening', lang: 'en' });
    const before = await page.evaluate(() => localStorage.getItem('habitara:v1:hh:reyes'));
    await page.getByTestId('reset-prefs').click();
    await page.getByRole('alertdialog').getByRole('button').first().click();
    await expect.poll(async () => JSON.parse(await page.evaluate(() => localStorage.getItem('habitara:v1:prefs') ?? '{}')).theme).toBe('light');
    expect(await page.evaluate(() => localStorage.getItem('habitara:v1:hh:reyes'))).toBe(before);
  });
});

test.describe('Presentation mode and Gaan', () => {
  test('presentation mode hides chrome, keeps the stops in reach, Esc exits', async ({ page }) => {
    await openV5(page, '/settings');
    await page.getByTestId('present-start').click();
    const bar = page.getByTestId('present-bar');
    await expect(bar).toBeVisible();
    await expect(page.locator('header.hdr')).toBeHidden();
    await bar.getByRole('link', { name: 'Lakbay' }).click();
    await expect(page).toHaveURL(/\/rehearse/);
    await bar.getByRole('button', { name: /Santos/ }).click();
    await expect(bar.getByRole('button', { name: /Santos/ })).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(bar).toBeHidden();
    await expect(page.locator('header.hdr')).toBeVisible();
  });

  test('Gaan: reminders work without WebGL and Show in house selects the room on the plan', async ({ page }) => {
    await openV5(page, '/alaga', { introSeen: true, lite: true });
    await expect(page.locator('canvas')).toHaveCount(0);
    const withRoom = page.getByTestId('alaga-item').filter({ has: page.getByTestId('alaga-show') }).first();
    await withRoom.getByTestId('alaga-more').click();
    await withRoom.getByTestId('alaga-show').click();                                                // V6: opens Home with the room selected
    await expect(page).toHaveURL(/\/workspace$/);
    await expect(page.locator('[data-testid=view-lite] [aria-pressed=true]').first()).toBeVisible();
  });
});

// Root cause of the V5 Home regression: only the 3D view kept clear of the narrative; a Plan view chosen on Edit (or Gaan) was drawn under it.
test.describe('Home layout with flat views', () => {
  const overlap = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
    Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  for (const [name, prefs] of [['Plan', { introSeen: true }], ['Gaan', { introSeen: true, lite: true }], ['Plan, evening', { introSeen: true, theme: 'evening' }]] as const) {
    test(`${name}: the narrative never sits on the drawing, after navigation and reload`, async ({ page }) => {
      await openV5(page, '/home', prefs);
      if (!('lite' in prefs)) { await page.getByRole('button', { name: 'Plan', exact: true }).first().click(); }
      await page.goto('/rehearse', { waitUntil: 'networkidle' });
      await page.locator('nav.rail').getByRole('link', { name: 'Home', exact: true }).click();
      for (let pass = 0; pass < 2; pass++) {
        const hero = (await page.locator('.hero').boundingBox())!;
        const drawing = page.locator('lite' in prefs ? 'svg.plan-lite' : '[data-testid=view-2d] svg.plan').first();
        await expect(drawing).toBeVisible();
        // the svg is the container (viewBox "meet" fits the plan inside it); its room shapes must not lie under the text
        const rooms = await page.locator(('lite' in prefs ? 'svg.plan-lite .lroom' : '[data-testid=view-2d] svg.plan rect:not([data-bg])')).evaluateAll((els) => els.slice(0, 40).map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }));
        const worst = Math.max(...rooms.map((r) => overlap(hero, r) / Math.max(1, r.width * r.height)));
        expect(worst, 'share of a room covered by the narrative').toBeLessThan(0.02);
        if ('theme' in prefs) expect(await drawing.evaluate((s) => getComputedStyle(s.querySelector('rect[data-bg]')!).fill)).not.toBe('rgb(247, 245, 240)');
        await page.reload({ waitUntil: 'networkidle' });
      }
    });
  }
});

// Root cause 2: the camera rig's command subscription kept a stale Home shift, and nothing reframed on returning Home,
// so after a rehearsal the house came back zoomed and cropped (or shifted under the text).
test('3D: returning Home frames the house the same way as a fresh load', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'desktop shift');
  await openV5(page, '/');
  await page.waitForTimeout(2500);
  const fresh = await page.evaluate(() => (window as unknown as { __cam: { zoom: number; tx: number; tz: number } }).__cam);
  await page.locator('nav.rail a[href="/rehearse"]').click();
  await page.getByRole('button', { name: /Start rehearsal/ }).first().click().catch(() => {});
  await page.waitForTimeout(3000);
  await page.locator('nav.rail a[href="/workspace"]').click();
  await page.waitForTimeout(2500);
  const back = await page.evaluate(() => (window as unknown as { __cam: { zoom: number; tx: number; tz: number } }).__cam);
  expect(Math.abs(back.zoom - fresh.zoom) / fresh.zoom).toBeLessThan(0.05);
  expect(Math.abs(back.tx - fresh.tx)).toBeLessThan(0.3);
  expect(Math.abs(back.tz - fresh.tz)).toBeLessThan(0.3);
});

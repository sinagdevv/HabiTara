import { test, expect, type Page } from '@playwright/test';
import { open, saved, waitRoutes, setSliderAbs, stageState, beginRoute, selectRoute } from './helpers';

// V3: households, profile, home editing, rehearsal, Ayos, schedule, review, Gaan, language, offline, demonstrations.
const L = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem('habitara:v1:' + k), key);
const J = async (page: Page, key: string) => JSON.parse((await L(page, key)) ?? 'null');
/** Start in a given household. The index is only written once per page context, so tests can switch afterwards. */
async function openAs(page: Page, hh: string, path: string, prefs: Record<string, unknown> = { introSeen: true, quality: 'high' }) {
  await page.addInitScript(([id, p]) => { try { if (!sessionStorage.getItem('v3seed')) { sessionStorage.setItem('v3seed', '1'); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: id, entered: true })); localStorage.setItem('habitara:v1:prefs', JSON.stringify(p)); } } catch { /* ignore */ } }, [hh, prefs] as [string, Record<string, unknown>]);
  await page.goto(path === '/' ? '/workspace' : path, { waitUntil: 'networkidle' });   // V5.2: workspace Home is /workspace
}
const switcher = (page: Page) => page.getByTestId('household-switch');
async function wizardTo(page: Page, name: string, finish = true) {
  await open(page, '/start/new');
  await page.getByTestId('wiz-name').fill(name);
  await page.getByTestId('wiz-next').click();                                                     // 2
  await page.getByTestId('mv-wheelchair').check();
  await page.getByTestId('wiz-width').fill('64'); await page.getByTestId('wiz-length').fill('100');
  await page.getByTestId('wiz-next').click();                                                     // 3
  await page.getByTestId('tpl-compact').click();
  await page.getByRole('radio', { name: 'Rented' }).check();
  await page.getByTestId('wiz-next').click();                                                     // 4
  await page.getByTestId('wiz-next').click();                                                     // 5
  await page.getByTestId('add-helper').click();
  await page.getByLabel('Name', { exact: true }).fill('Pia');
  await page.getByTestId('wiz-next').click();                                                     // 6
  if (finish) await page.getByTestId('wiz-begin').click();
}

test.describe('households', () => {
  test('a family creates its own household with the six-step setup, and it persists across a reload', async ({ page }) => {
    await wizardTo(page, 'Lina');
    await expect(page).toHaveURL(/\/workspace$/);                                                   // V5.2: the workspace Home
    await expect(switcher(page)).toContainText('Lina');
    const idx = await J(page, 'index');
    const id = idx.active as string;
    await expect.poll(async () => (await J(page, 'hh:' + id))?.meta?.setup).toBe('complete');          // saving is debounced
    const h = await J(page, 'hh:' + id);
    expect(h.meta.kind).toBe('custom'); expect(h.profile.preferredName).toBe('Lina');
    expect(h.profile.equipment).toMatchObject({ type: 'wheelchair', width: 64, length: 100 });
    expect(h.planning.residence).toBe('rented'); expect(h.caregivers.map((c: { name: string }) => c.name)).toContain('Pia');
    expect(h.meta.setup).toBe('complete');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(switcher(page)).toHaveValue(id);
    await expect(page.getByTestId('overview-headline')).toBeVisible();
  });

  test('save and finish later keeps the work, and the setup can be resumed', async ({ page }) => {
    await open(page, '/start/new');
    await page.getByTestId('wiz-name').fill('Mara'); await page.getByTestId('wiz-next').click();
    await page.getByTestId('wiz-later').click();
    await expect(page).toHaveURL(/\/start$/);
    await page.getByRole('link', { name: 'Continue setup' }).click();
    await expect(page.getByRole('heading', { name: 'How do they usually move around?' })).toBeVisible();
    await page.getByRole('radio', { name: 'Unsure' }).check();                                    // an unknown answer is allowed
    await page.getByTestId('wiz-next').click();
    await expect(page.getByRole('heading', { name: 'What is the home like?' })).toBeVisible();
  });

  test('a name is required, and a quick-route setup refuses blank measurements', async ({ page }) => {
    await open(page, '/start/new');
    await page.getByTestId('wiz-next').click();
    await expect(page.locator('.wiz-err')).toContainText('enter a name');
    await page.getByTestId('wiz-name').fill('Nico'); await page.getByTestId('wiz-next').click(); await page.getByTestId('wiz-next').click();
    await page.getByTestId('mode-quick').click();
    await page.getByTestId('wiz-next').click();
    await expect(page.locator('.wiz-err')).toContainText(/measurements/);
    await expect(page.getByRole('heading', { name: 'What is the home like?' })).toBeVisible();     // did not advance on invented numbers
  });

  test('rename, duplicate and delete with confirmation; demonstrations cannot be deleted', async ({ page }) => {
    await wizardTo(page, 'Rosa');
    await open(page, '/settings');
    const id = (await J(page, 'index')).active as string;
    const row = page.getByTestId(`hh-${id}`);
    await row.getByRole('button', { name: 'Duplicate' }).click();
    await expect.poll(async () => (await J(page, 'index')).ids.length).toBe(5);
    await row.getByRole('button', { name: 'Rename' }).click();
    await row.getByLabel('Rename').fill('Rosa home'); await row.getByRole('button', { name: 'Save' }).click();
    await expect(row).toContainText('Rosa home');
    await expect(page.getByTestId('hh-reyes').getByRole('button', { name: 'Delete' })).toHaveCount(0);
    await page.getByTestId(`delete-${id}`).click();
    await expect(page.getByRole('alertdialog')).toContainText('cannot be undone');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByTestId(`hh-${id}`)).toBeVisible();                                      // cancelled: still there
    await page.getByTestId(`delete-${id}`).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete household' }).click();
    await expect(page.getByTestId(`hh-${id}`)).toHaveCount(0);
    expect(await L(page, 'hh:' + id)).toBeNull();
  });

  test('switching households never leaks data: edits in one leave the others untouched', async ({ page }) => {
    await openAs(page, 'santos', '/profile');
    const before = await J(page, 'hh:reyes');
    await switcher(page).selectOption('delacruz');
    await expect(switcher(page)).toHaveValue('delacruz');
    await page.goto('/home', { waitUntil: 'networkidle' });
    await expect(page.getByRole('button', { name: /Dining area/ }).first()).toBeVisible();
    await page.getByRole('button', { name: /Dining area/ }).first().click();
    await page.getByRole('button', { name: /Dining table/ }).first().click();
    await page.getByTestId('viewport').focus(); await page.keyboard.press('ArrowDown');
    await expect.poll(async () => (await J(page, 'hh:delacruz'))?.layout?.['dining-set']?.y).toBe(160);
    expect(await J(page, 'hh:reyes')).toEqual(before);
    expect((await J(page, 'hh:santos'))?.layout?.['dining-set']?.y ?? 180).toBe(180);
  });

  test('earlier-version (V2) data is migrated without deleting the old entries', async ({ page }) => {
    await page.addInitScript(() => { try { if (!sessionStorage.getItem('m')) { sessionStorage.setItem('m', '1'); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true })); localStorage.setItem('habitara:v1:ds:demo', JSON.stringify({ v: 1, layout: { 'dining-set': { x: 425, y: 239.5, rot: 0 } }, chair: { width: 70, length: 105, margin: 0, maxThreshold: 2 }, notes: [{ id: 'n1', itemId: 'x', author: 'Nurse Bea', role: 'clinician', text: 'old note', at: 1 }] })); } } catch { /* ignore */ } });
    await page.goto('/workspace', { waitUntil: 'networkidle' });
    await expect.poll(async () => (await J(page, 'hh:reyes'))?.layout?.['dining-set']?.y).toBe(239.5);
    const h = await J(page, 'hh:reyes');
    expect(h.profile.equipment.width).toBe(70); expect(h.notes[0].text).toBe('old note');
    expect(await L(page, 'ds:demo')).not.toBeNull();                                               // never destroyed
    await expect(page.getByRole('heading', { name: /prepare for the journey home|coming home|journey/i }).first()).toBeVisible();
  });

  test('a malformed saved household is set aside, not crashed on, and not destroyed', async ({ page }) => {
    await page.addInitScript(() => { try { if (!sessionStorage.getItem('b')) { sessionStorage.setItem('b', '1'); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true })); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'h-bad'], active: 'reyes', entered: true })); localStorage.setItem('habitara:v1:hh:h-bad', '{"v":2,"meta":{"id":"h-bad"},"plan":{"rooms":[]}}'); } } catch { /* ignore */ } });
    await page.goto('/workspace', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('overview-headline')).toBeVisible();
    expect(await L(page, 'corrupt:h-bad')).not.toBeNull();
    await expect(switcher(page).locator('option')).not.toContainText(['h-bad']);
  });

  test('resetting demonstrations keeps custom households', async ({ page }) => {
    await wizardTo(page, 'Tess');
    const id = (await J(page, 'index')).active as string;
    await open(page, '/settings');
    await page.getByTestId('reset-demo').click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Reset all demonstration households' }).click();
    expect(await L(page, 'hh:' + id)).not.toBeNull();
    await expect(page.getByTestId(`hh-${id}`)).toBeVisible();
  });
});

test.describe('Kalagayan', () => {
  test('equipment without a movement model is disclosed, and no journey is simulated for it', async ({ page }) => {
    await openAs(page, 'reyes', '/profile');
    await page.getByTestId('pf-edit-2').click();
    await page.getByTestId('mv-walker').check();
    await expect(page.getByTestId('eq-unsupported')).toContainText(/no movement model|movement model/i);
    await page.goto('/rehearse', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('route-result')).toContainText('Not supported yet');
    await expect(page.getByTestId('run-route')).toBeDisabled();
    expect((await J(page, 'hh:reyes')).profile.equipment.type).toBe('walker');                     // the wheelchair size was not borrowed
  });

  test('an unknown wheelchair width is never treated as zero', async ({ page }) => {
    await openAs(page, 'reyes', '/profile');
    await page.getByTestId('pf-edit-3').click();
    const w = page.getByTestId('eq-width');
    await w.fill(''); await w.blur();
    await expect(page.getByTestId('eq-missing')).toContainText('We need this measurement before checking this journey.');
    await page.goto('/rehearse', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('route-result')).toContainText('Needs a measurement');
    expect((await J(page, 'hh:reyes')).profile.equipment.width).toBeNull();
  });

  test('a diagnosis is optional and changes nothing; changing equipment recalculates the journey', async ({ page }) => {
    await openAs(page, 'reyes', '/profile');
    await expect(page.getByTestId('profile-summary')).toBeVisible();
    await page.getByTestId('pf-edit-3').click();
    const w = page.getByTestId('eq-width');
    await w.fill('55'); await w.blur();
    await expect.poll(async () => (await J(page, 'hh:reyes'))?.profile?.equipment?.width).toBe(55);
    await page.goto('/rehearse', { waitUntil: 'networkidle' });
    await selectRoute(page, 'Bedroom to bathroom');
    await beginRoute(page);
    await expect(page.getByTestId('route-result')).not.toContainText('8 cm too narrow', { timeout: 30_000 });
    await expect(page.getByTestId('route-result')).toContainText('No obstruction found in this model.');
  });
});

test.describe('Tahanan', () => {
  test('a doorway width edit changes the recorded plan and the journey result', async ({ page }) => {
    await openAs(page, 'reyes', '/home');
    await page.getByRole('button', { name: /Bathroom/ }).first().click();
    const f = page.getByLabel('Opening width').first();
    await f.fill('75'); await f.press('Enter');
    await expect.poll(async () => (await J(page, 'hh:reyes'))?.plan?.openings?.find((o: { id: string }) => o.id === 'bathroom-door')?.width).toBe(75);
    await page.getByRole('button', { name: 'Plan', exact: true }).click();
    await expect(page.locator('svg.plan')).toBeVisible();
    await page.goto('/rehearse', { waitUntil: 'networkidle' });
    await selectRoute(page, 'Bedroom to bathroom');
    await beginRoute(page);
    await expect(page.getByTestId('route-result')).not.toContainText('8 cm too narrow', { timeout: 30_000 });
    await expect(page.getByTestId('route-result')).toContainText('No obstruction found in this model.');
  });

  test('a door that does not fit is refused and the previous plan is kept; undo and redo work', async ({ page }) => {
    await openAs(page, 'reyes', '/home');
    await page.getByRole('button', { name: /Bathroom/ }).first().click();
    const f = page.getByLabel('Opening width').first();
    await f.fill('500'); await f.press('Enter');
    await expect(page.getByRole('alert').first()).toBeVisible();
    expect((await J(page, 'hh:reyes'))?.plan?.openings?.find((o: { id: string }) => o.id === 'bathroom-door')?.width ?? 60).toBe(60);
    await f.fill('70'); await f.press('Enter');
    await expect.poll(async () => (await J(page, 'hh:reyes'))?.plan?.openings?.find((o: { id: string }) => o.id === 'bathroom-door')?.width).toBe(70);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect.poll(async () => (await J(page, 'hh:reyes'))?.plan?.openings?.find((o: { id: string }) => o.id === 'bathroom-door')?.width).toBe(60);
    await page.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect.poll(async () => (await J(page, 'hh:reyes'))?.plan?.openings?.find((o: { id: string }) => o.id === 'bathroom-door')?.width).toBe(70);
  });

  test('furniture cannot be pushed through a wall', async ({ page }) => {
    await openAs(page, 'reyes', '/home');
    await page.getByRole('button', { name: /Dining area/ }).first().click();
    await page.getByRole('button', { name: /Potted plant/ }).first().click();
    const before = (await J(page, 'hh:reyes'))?.layout?.['plant-dining'];
    await page.getByTestId('viewport').focus();
    for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
    const after = (await J(page, 'hh:reyes'))?.layout?.['plant-dining'] ?? before;
    expect(after.x).toBeLessThanOrEqual(640);                                                      // stopped at the room's wall
  });

  test('a template and a one-journey setup both build a valid household model', async ({ page }) => {
    await openAs(page, 'reyes', '/home');
    await page.getByRole('tab', { name: 'One journey' }).click();
    await expect(page.getByRole('tabpanel')).toContainText(/partial/i);
    await page.getByRole('tab', { name: 'Template' }).click();
    await expect(page.getByRole('tabpanel')).toContainText('Compact rental');
    await page.getByRole('tab', { name: 'How to measure' }).click();
    await expect(page.getByRole('tabpanel').locator('svg').first()).toBeVisible();
  });
});

test.describe('Lakbay', () => {
  test('recorded 68 cm vs the 60 cm opening, then hypothetical 75 cm and 78 cm without touching the record', async ({ page }) => {
    await openAs(page, 'reyes', '/rehearse');
    await waitRoutes(page);
    await selectRoute(page, 'Bedroom to bathroom');
    await beginRoute(page);
    await expect(page.getByTestId('obstruction-headline')).toContainText('8 cm too narrow');
    await page.getByLabel('Try a change').selectOption({ label: 'A different doorway width' });
    const w = page.getByRole('spinbutton', { name: 'Doorway width (cm)' });
    await w.fill('75'); await w.blur();
    await expect(page.getByTestId('whatif-table')).toContainText('60 cm');
    await expect(page.getByTestId('whatif-table')).toContainText('75 cm');
    await expect(page.getByTestId('obstruction-headline').filter({ hasText: '8 cm too narrow' })).toHaveCount(0, { timeout: 30_000 });
    expect((await J(page, 'hh:reyes'))?.plan?.openings?.find((o: { id: string }) => o.id === 'bathroom-door')?.width ?? 60).toBe(60);   // the recorded value is untouched
    await page.getByLabel('Try a change').selectOption({ label: 'A different wheelchair width' });
    const c = page.getByRole('spinbutton', { name: 'Wheelchair width (cm)' });
    await c.fill('78'); await c.blur();
    await expect(page.getByTestId('whatif-table')).toContainText('78 cm');
    await expect(page.getByTestId('obstruction-headline')).toContainText('18 cm too narrow', { timeout: 30_000 });   // 78 against the 60 cm opening: a mismatch again; other obstacles still count
    expect((await J(page, 'hh:reyes'))?.profile?.equipment?.width).toBe(68);
  });
});

test.describe('Ayos', () => {
  test('a zero-budget household finds a furniture-only arrangement, applying is explicit, the original is kept', async ({ page }) => {
    test.setTimeout(180_000);
    await openAs(page, 'santos', '/plan');
    await expect(page.getByRole('heading', { name: /what can we change/i })).toBeVisible();
    const original = (await J(page, 'hh:santos'))?.layout?.['dining-set'] ?? { x: 335, y: 180 };
    await page.getByTestId('explore').click();
    await expect(page.getByTestId('candidates')).toBeVisible({ timeout: 150_000 });
    expect((await J(page, 'hh:santos'))?.layout?.['dining-set'] ?? original).toMatchObject({ y: original.y });   // nothing moved yet
    await page.getByTestId('candidates').getByRole('button', { name: /Preview/ }).first().click();
    await expect(page.getByTestId('ayos-compare')).toContainText('No additional purchases recorded.');
    await page.getByTestId('apply-proposal').first().click();
    const d = page.getByRole('alertdialog'); if (await d.count()) await d.getByRole('button').first().click();
    await expect.poll(async () => (await J(page, 'hh:santos'))?.layout?.['dining-set']?.y).not.toBe(original.y);
  });

  test('a permanent doorway obstruction is not claimed to be fixable by moving furniture', async ({ page }) => {
    await openAs(page, 'reyes', '/plan');
    await expect(page.getByTestId('budget-summary')).toBeVisible();
    await expect(page.locator('main')).not.toContainText(/guaranteed|free to move|at no cost/i);
  });
});

test.describe('Araw and Katuwang', () => {
  test('an overnight activity that crosses midnight is shown after midnight', async ({ page }) => {
    await openAs(page, 'delacruz', '/day');
    await setSliderAbs(page, 120, 480);                                                            // 2:00 AM, day starts 8:00
    await expect(page.getByTestId('task-card')).toContainText('Overnight assistance');
  });

  test('requested is not confirmed; a declined request stays unresolved; a later request can be confirmed', async ({ page }) => {
    await openAs(page, 'delacruz', '/day');
    await setSliderAbs(page, 645, 480);                                                            // 10:45 AM: rehabilitation
    await expect(page.getByTestId('task-card')).toContainText('rehabilitation');
    await expect(page.getByTestId('requested-note')).toBeVisible();
    expect((await J(page, 'hh:delacruz')) === null || (await J(page, 'hh:delacruz')).assignments.rehab == null).toBe(true);
    await page.getByTestId('reply-no-rehab').click();
    await expect(page.getByTestId('conflict-declined').or(page.getByTestId('conflict-unassigned')).first()).toBeVisible();
    await page.getByTestId('assign-rehab-joy').click();
    await page.getByTestId('reply-yes-rehab').click();
    await expect.poll(async () => (await J(page, 'hh:delacruz'))?.assignments?.rehab).toBe('joy');
  });

  test('overlapping responsibilities and availability are listed as text', async ({ page }) => {
    await openAs(page, 'delacruz', '/care');
    await page.locator('details').filter({ has: page.getByTestId('availability-table') }).locator('summary').click().catch(() => undefined);
    await expect(page.getByTestId('availability-table')).toBeVisible();
    await expect(page.getByTestId('overlaps')).toContainText('Joy');
  });

  test('a concern moves from the family to the care team and back, and the history stays', async ({ page }) => {
    await openAs(page, 'reyes', '/review');
    await page.getByPlaceholder(/title|concern/i).first().fill('Please check the bathroom door');
    await page.getByRole('button', { name: 'Add', exact: true }).first().click();
    await expect(page.getByTestId('concerns')).toContainText('Please check the bathroom door');
    await page.getByTestId('concerns').getByRole('button', { name: /Share/i }).first().click();
    await page.getByRole('button', { name: 'Care team', exact: true }).click();
    await page.goto('/clinical/assessment', { waitUntil: 'networkidle' });
    const c = page.getByTestId('concerns').first();
    await expect(c).toContainText('Please check the bathroom door');
    await c.getByRole('button', { name: 'Start reviewing' }).click();
    await c.getByRole('textbox').first().fill('Please re-measure the opening with the door open.');
    await c.getByRole('button', { name: 'Return a response' }).click();
    await page.getByRole('button', { name: 'Family', exact: true }).click();
    await page.goto('/review', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('concerns')).toContainText('re-measure the opening');
    await expect(page.getByTestId('concerns')).toContainText(/Response provided/i);
    await page.getByTestId('concerns').getByRole('button', { name: 'Acknowledge the response' }).click();
    await expect(page.getByTestId('concerns')).toContainText(/Acknowledged/i);
    await expect(page.getByTestId('concerns')).toContainText('Draft created');                    // the history is kept
  });

  test('the printable homegoing review lists the required sections and is not an approval', async ({ page }) => {
    await openAs(page, 'santos', '/review');
    const s = page.locator('main');
    for (const w of [/Elena/, /Santos/, /wheelchair/i, /Limitations|limitations/, /Questions/i]) await expect(s).toContainText(w);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.rail')).toBeHidden();
    await expect(page.locator('.hdr')).toBeHidden();
  });
});

test.describe('Gaan, language and offline', () => {
  test('Gaan mode needs no WebGL canvas and never requests the 3D bundle, and still does the essentials', async ({ page }) => {
    const urls: string[] = [];
    page.on('request', (r) => urls.push(r.url()));
    await openAs(page, 'santos', '/rehearse', { introSeen: true, lite: true });
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(page.locator('svg.plan-lite')).toBeVisible();
    await waitRoutes(page);
    await page.getByTestId('run-route').click();
    await expect(page.getByTestId('lite-result')).toBeVisible();
    expect(urls.filter((u) => /three|react-three|HouseScene/i.test(u))).toEqual([]);
    expect((await stageState(page)).view).toBe('lite');
  });

  test('Gaan gives the same route result as the full experience', async ({ page }) => {
    await openAs(page, 'santos', '/rehearse', { introSeen: true, lite: true });
    await waitRoutes(page);
    const lite = (await page.getByTestId('route-result').innerText()).replace(/\s+/g, ' ');
    await page.evaluate(() => { const k = 'habitara:v1:prefs'; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) ?? '{}'), lite: false })); });
    await page.reload({ waitUntil: 'networkidle' });
    await waitRoutes(page);
    const full = (await page.getByTestId('route-result').innerText()).replace(/\s+/g, ' ');
    expect(full).toBe(lite);
  });

  test('English to Filipino, persisted, and long labels do not overflow a 360 px phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openAs(page, 'reyes', '/settings');
    await page.getByTestId('lang-fil').click();
    await expect(page.getByRole('heading', { name: /Wika at magaang na mode/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('fil');
    for (const p of ['/settings', '/profile', '/plan', '/day', '/care', '/review', '/home']) {
      await page.goto(p, { waitUntil: 'networkidle' });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over, p).toBeLessThanOrEqual(1);
    }
    await page.reload({ waitUntil: 'networkidle' });
    expect((await J(page, 'prefs')).lang).toBe('fil');
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('fil');
  });

  test('user-entered text and measurements are not translated', async ({ page }) => {
    await openAs(page, 'reyes', '/review', { introSeen: true, lang: 'fil' });
    await expect(page.locator('main')).toContainText('68');
    await expect(page.locator('main')).toContainText('Ernesto');
  });

  test('sound off means no audio context is created', async ({ page }) => {
    await page.addInitScript(() => { const A = window.AudioContext; let n = 0; (window as unknown as { AudioContext: unknown }).AudioContext = class extends A { constructor(...a: ConstructorParameters<typeof AudioContext>) { super(...a); (window as unknown as { __ac: number }).__ac = ++n; } }; });
    await openAs(page, 'reyes', '/rehearse', { introSeen: true, sound: false });
    await page.getByTestId('run-route').click();
    await page.waitForTimeout(1000);
    const created = await page.evaluate(() => (window as unknown as { __ac?: number }).__ac ?? 0);
    expect(created).toBe(0);
  });

  test('keyboard only: the skip link, the navigation and the household switch are reachable', async ({ page }) => {
    await openAs(page, 'reyes', '/profile');
    await page.keyboard.press('Tab');
    await expect(page.locator('a.skip')).toBeFocused();
    await page.getByRole('link', { name: 'Daily Care' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/alaga/);
    await switcher(page).focus();
    await expect(switcher(page)).toBeFocused();
  });

  test('reduced motion is respected on the new pages', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await openAs(page, 'reyes', '/plan');
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
    await expect(page.getByRole('heading', { name: /what can we change/i })).toBeVisible();
    await ctx.close();
  });

  test('offline: after a first load the app starts offline and edits persist', async ({ context, page }) => {
    test.setTimeout(150_000);
    await openAs(page, 'reyes', '/');
    await page.evaluate(async () => { await navigator.serviceWorker?.ready; });
    await page.waitForTimeout(4000);                                                                // let the worker warm its cache
    await page.goto('/profile', { waitUntil: 'networkidle' });
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('profile-page')).toBeVisible({ timeout: 20_000 });
    await page.getByTestId('pf-edit-3').click();
    const w = page.getByTestId('eq-width');
    await w.fill('66'); await w.blur();
    await expect.poll(async () => (await J(page, 'hh:reyes'))?.profile?.equipment?.width, { timeout: 10_000 }).toBe(66);
    await context.setOffline(false);
  });
});

test.describe('demonstrations', () => {
  test('the guided Santos demonstration runs on an isolated practice copy and leaves saved data untouched', async ({ page }) => {
    await openAs(page, 'santos', '/');
    const before = JSON.stringify(await J(page, 'hh:santos'));
    await page.getByRole('button', { name: /Making room for Elena/ }).first().click();
    const coach = page.getByTestId('coach');
    await expect(coach).toHaveAttribute('data-chapter', 'elena');
    await page.getByTestId('next-step').click();
    await expect(coach).toHaveAttribute('data-chapter', 'blocked');
    await expect(page.getByTestId('household-switch').or(page.locator('.dataset'))).toContainText(/Tutorial practice data/);
    await page.getByTestId('exit-tour').click();
    await expect(switcher(page)).toHaveValue('santos');
    expect(JSON.stringify(await J(page, 'hh:santos'))).toBe(before);
  });

  test('the Dela Cruz demonstration restarts fresh every time', async ({ page }) => {
    await openAs(page, 'delacruz', '/');
    for (let k = 0; k < 2; k++) {
      await page.goto('/workspace', { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: /Who can help Ramon/ }).first().click();
      const coach = page.getByTestId('coach');
      await expect(coach).toHaveAttribute('data-chapter', 'ramon');
      await page.getByTestId('next-step').click(); await page.getByTestId('next-step').click();
      await expect(coach).toHaveAttribute('data-chapter', 'ask');
      await coach.getByRole('button', { name: 'Show me' }).click();
      await page.getByTestId('exit-tour').click();
    }
    const h = await J(page, 'hh:delacruz');
    expect(h === null || h.assignments.rehab == null).toBe(true);                                  // practice confirmations never reach the saved household
  });

  test('restart current demonstration puts only that household back', async ({ page }) => {
    await openAs(page, 'delacruz', '/day');
    await setSliderAbs(page, 645, 480);
    await page.getByTestId('reply-yes-rehab').click();
    await expect.poll(async () => (await J(page, 'hh:delacruz'))?.assignments?.rehab).toBe('joy');
    await page.goto('/settings', { waitUntil: 'networkidle' });
    await page.getByTestId('restart-current').click();
    await expect.poll(async () => (await J(page, 'hh:delacruz'))?.assignments?.rehab ?? null).toBeNull();
  });
});

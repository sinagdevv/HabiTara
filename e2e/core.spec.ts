import { test, expect } from '@playwright/test';
import { open, stageState, waitRoutes, saved, routeStatusOf, selectObjectViaList, beginRoute, selectRoute } from './helpers';

test.describe('spatial core', () => {
  test('the house renders in real 3D and the plan comes from the same model', async ({ page }) => {
    await open(page, '/rehearse');
    await waitRoutes(page);
    await expect(page.locator('[data-testid=view-3d] canvas')).toBeVisible();
    const px = await page.locator('[data-testid=view-3d] canvas').evaluate((c: HTMLCanvasElement) => { const g = c.getContext('webgl2') ?? c.getContext('webgl'); return !!g && c.width > 300; });
    expect(px).toBe(true);
    await page.getByRole('button', { name: /^Plan$/ }).click();
    await expect(page.locator('[data-testid=view-2d] svg.plan')).toBeVisible();
    // walls (poche), door swings, furniture and the chair are all drawn
    expect(await page.locator('svg.plan path[d*=" A "]').count()).toBeGreaterThanOrEqual(4);
    expect(await page.locator('svg.plan g[transform*="rotate"]').count()).toBeGreaterThan(15);
  });

  test('doorway finding: 68 cm modeled chair vs 60 cm recorded opening is 8 cm', async ({ page }) => {
    await open(page, '/rehearse');
    await waitRoutes(page);
    await expect(page.getByTestId('obstruction-headline')).toHaveCount(0);                // nothing is claimed until the journey is run
    await beginRoute(page);
    await expect(page.getByTestId('obstruction-headline')).toContainText('8 cm too narrow');
    await expect(page.getByTestId('obstruction-message')).toContainText('The wheelchair is wider than this doorway.');
    await expect(page.getByTestId('route-result')).toContainText('Model only. Confirm actual access with a professional.');
    const det = page.getByTestId('route-result').locator('details');
    await expect(det).toContainText('60 cm');
    await expect(det).toContainText('68 cm');
    await expect(det).toContainText('Part of the building');
  });

  test('running the route stops the chair before the door and does not claim safety', async ({ page }) => {
    await open(page, '/rehearse');
    await waitRoutes(page);
    await page.getByTestId('run-route').click();
    await expect(page.getByTestId('pause-route')).toBeVisible();
    await expect(page.getByTestId('run-route')).toBeVisible({ timeout: 40_000 });                    // back to 'Replay' once the chair has stopped
    await expect(page.getByTestId('run-route')).toContainText('Replay');
    await expect(page.getByTestId('route-result')).toContainText('Stops here');                      // the chair stops before the obstruction
    await expect(page.getByTestId('route-result')).not.toContainText(/is safe|safely accessible|cleared for|approved/i);
  });

  test('2D and 3D share selection, scenario and position', async ({ page }) => {
    await open(page, '/home');
    await page.getByRole('button', { name: /Bathroom/ }).first().click();
    await expect.poll(async () => (await stageState(page)).room).toBe('bathroom');
    await page.getByRole('button', { name: /^Plan$/ }).click();
    expect((await stageState(page)).room).toBe('bathroom');
    expect((await stageState(page)).view).toBe('2d');
    await page.getByRole('button', { name: /^3D$/ }).click();
    expect((await stageState(page)).room).toBe('bathroom');
  });
});

test.describe('furniture and routes', () => {
  test('moving the dining table opens the sofa gap, and leaves the bathroom doorway alone', async ({ page }) => {
    await open(page, '/rehearse');
    await waitRoutes(page);
    expect(await routeStatusOf(page, 'Bedroom to dining area')).toContain('Something blocks this route');
    await selectObjectViaList(page, 'Dining area', 'Dining table');
    await expect.poll(async () => (await stageState(page)).object).toBe('dining-set');
    await page.getByTestId('viewport').focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');                  // 3 x 10 cm south
    await expect.poll(async () => (await saved(page))?.layout?.['dining-set']?.y).toBe(239.5);
    expect(await routeStatusOf(page, 'Bedroom to dining area')).toContain('Clear in model');
    expect(await routeStatusOf(page, 'Bedroom to bathroom')).toContain('Something blocks this route');
    await selectRoute(page, 'Bedroom to bathroom');
    await beginRoute(page);
    await expect(page.getByTestId('obstruction-headline')).toContainText('8 cm');
  });

  test('invalid placements are refused: through a wall, over furniture, fixed objects', async ({ page }) => {
    await open(page, '/home');
    await selectObjectViaList(page, 'Living room', 'Sofa');
    await page.getByTestId('viewport').focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowUp');                    // the sofa already touches the north wall
    await expect(page.locator('.toast')).toContainText(/outside the room|wall/i);
    expect((await saved(page))?.layout?.sofa?.y ?? 52.5).toBe(52.5);
    await selectObjectViaList(page, 'Kitchen', 'Refrigerator');
    await expect(page.locator('.objbar')).toContainText('Fixed in this home');
  });

  test('undo, redo and restore original layout', async ({ page }) => {
    await open(page, '/home');
    await selectObjectViaList(page, 'Dining area', 'Dining table');
    await page.getByTestId('viewport').focus();
    await page.keyboard.press('ArrowDown');
    await expect.poll(async () => (await saved(page))?.layout?.['dining-set']?.y).toBe(219.5);
    await page.keyboard.press('Control+z');
    await expect.poll(async () => (await saved(page))?.layout?.['dining-set']?.y).toBe(209.5);
    await page.keyboard.press('Control+y');
    await expect.poll(async () => (await saved(page))?.layout?.['dining-set']?.y).toBe(219.5);
    await page.getByRole('button', { name: 'Restore original home' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Restore original home' }).click();
    await expect.poll(async () => (await saved(page))?.layout?.['dining-set']?.y).toBe(209.5);
  });

  test('what-if: one assumption at a time, with a restore', async ({ page }) => {
    await open(page, '/rehearse');
    await waitRoutes(page);
    const pick = page.getByLabel('Try a change');
    await pick.selectOption({ label: 'Furniture in the hallway' });
    await expect(page.getByTestId('whatif-result')).toContainText(/Route result/);
    await expect(page.getByTestId('whatif-result')).toContainText('What-if only. Your recorded sizes are unchanged.');
    await pick.selectOption({ label: 'Someone is unavailable' });
    await expect.poll(async () => (await saved(page))?.assumptions?.andreaUnavailable).toBe(true);
    expect((await saved(page)).assumptions.hallwayObstructed).toBe(false);               // exclusive: only one at a time
    await page.getByTestId('whatif-result').getByRole('button', { name: 'Reset' }).click();
    await expect.poll(async () => (await saved(page))?.assumptions?.andreaUnavailable).toBe(false);
  });

  test('a hypothetical wider door is labelled as a what-if needing professional review', async ({ page }) => {
    await open(page, '/rehearse');
    await waitRoutes(page);
    await page.getByLabel('Try a change').selectOption({ label: 'A different doorway width' });
    await expect(page.getByTestId('whatif-result')).toContainText('What-if only. Your recorded sizes are unchanged.');
    await page.getByTestId('whatif-result').getByText('View details').click();
    await page.getByTestId('whatif-result').getByRole('button', { name: 'Add to review' }).click();
    await page.getByRole('link', { name: 'Review' }).first().click();
    await expect(page.getByTestId('item-prop:bathroom-door')).toContainText('Professional review needed');
  });
});

test.describe('the first 24 hours and the family', () => {
  test('the uncovered 10:00 activity is flagged, ineligible people cannot be assigned, Liza can', async ({ page }) => {
    await open(page, '/day');
    await page.getByTestId('time-slider').focus();
    await page.evaluate(() => { const s = document.querySelector('[data-testid=time-slider]') as HTMLInputElement; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!; set.call(s, '195'); s.dispatchEvent(new Event('input', { bubbles: true })); });
    await expect(page.getByTestId('task-card')).toContainText('Scheduled rehabilitation activity');
    await expect(page.getByTestId('conflict-unassigned')).toContainText('Nobody has confirmed yet.');
    await expect(page.getByTestId('assign-rehab-andrea')).toBeDisabled();
    await expect(page.getByTestId('assign-rehab-marco')).toBeDisabled();
    await expect(page.getByTestId('task-card')).toContainText('Not marked available 10:00 AM–11:00 AM');
    await page.getByTestId('assign-rehab-liza').click();                                             // a request, not a confirmation
    await expect(page.getByTestId('conflict-unassigned')).toBeVisible();
    await expect(page.getByTestId('requested-note')).toContainText('Waiting for a reply.');
    await page.getByTestId('reply-yes-rehab').click();                                                // the simulated answer
    await expect(page.getByTestId('conflict-unassigned')).toHaveCount(0);
    await expect(page.getByTestId('task-card')).toContainText('Liza is marked available and suitable');
  });

  test('Andrea unavailable: tasks become unresolved and nothing is auto-assigned', async ({ page }) => {
    await open(page, '/care');
    await page.goto('/rehearse', { waitUntil: 'networkidle' });
    await page.getByLabel('Try a change').selectOption({ label: 'Someone is unavailable' });
    await expect(page.getByTestId('whatif-result')).toContainText(/Tasks that change:.*Morning assistance/);
    await expect.poll(async () => (await saved(page))?.assumptions?.andreaUnavailable).toBe(true);
    const s = await saved(page);
    expect(s.assignments['morning-assist']).toBe('andrea');                              // still hers on paper: the conflict is visible, nothing re-assigned
    expect(s.assignments.rehab).toBeNull();
  });

  test('teach-back: 9 PM vs 9 AM is caught in Taglish', async ({ page }) => {
    await open(page, '/instructions');
    const card = page.getByTestId('teach-followup');
    await card.getByRole('button', { name: 'Try example 1' }).click();
    await card.getByTestId('check-followup').click();
    await expect(card.getByTestId('findings-followup')).toContainText('The recorded appointment says 9 AM. You mentioned 9 PM. Please confirm the time.');
    await expect(card).toContainText('Please confirm');
    await expect(card).toContainText('Taglish');
    await expect(card.getByTestId('heard-followup').locator('mark.mismatch')).toContainText('9 PM');
    await expect(page.locator('main')).not.toContainText(/powered by AI|AI-generated/i);
  });
});

test.describe('professionals, roles and data', () => {
  test('the care team leaves attributed notes, marks items reviewed and gets a summary; the family cannot', async ({ page }) => {
    await open(page, '/review');
    await page.getByTestId('item-obs:doorway:bathroom-door').waitFor();
    await expect(page.getByTestId('item-obs:doorway:bathroom-door').getByRole('button', { name: /Mark as reviewed/ })).toHaveCount(0);   // family view has no sign-off
    await page.getByRole('button', { name: 'Care team', exact: true }).click();
    await page.goto('/clinical/assessment', { waitUntil: 'networkidle' });
    const item = page.getByTestId('item-obs:doorway:bathroom-door');
    await item.getByPlaceholder('Add a review note').fill('Please re-measure the clear opening with the door open.');
    await item.getByRole('button', { name: 'Add note' }).click();
    await expect(item).toContainText('Therapist Miguel');
    await item.getByTestId('reviewed-obs:doorway:bathroom-door').click();
    await expect(item).toContainText('Reviewed by Therapist Miguel');
    await page.goto('/clinical/summary', { waitUntil: 'networkidle' });
    const s = page.getByTestId('summary');
    await expect(s).toContainText(/not a clinical approval/);
    await expect(s).toContainText('Please re-measure the clear opening');
    await expect(s).not.toContainText(/\d\s?%|readiness:|score:|\bready\b|cleared for discharge/i);   // no percentage, no score, no clearance
  });

  test('role switching changes what can be done', async ({ page }) => {
    await open(page, '/home');
    await selectObjectViaList(page, 'Dining area', 'Dining table');
    await expect(page.locator('.objbar')).toContainText('× 100 cm');
    await page.getByRole('button', { name: 'Care team', exact: true }).click();
    await page.goto('/home', { waitUntil: 'networkidle' });
    await selectObjectViaList(page, 'Dining area', 'Dining table');
    await expect(page.locator('.objbar')).toContainText('Read-only for this role');
  });

  test('roles and data synchronize between browser tabs', async ({ context }) => {
    const a = await context.newPage(), b = await context.newPage();
    await open(a, '/home'); await open(b, '/care');
    await a.getByRole('button', { name: 'Care team', exact: true }).click();
    await expect(b.locator('.role button[aria-pressed=true]')).toContainText('Care team');
    await a.getByRole('button', { name: 'Family', exact: true }).click();
    await a.goto('/home', { waitUntil: 'networkidle' });
    await selectObjectViaList(a, 'Dining area', 'Dining table');
    await a.getByTestId('viewport').focus(); await a.keyboard.press('ArrowDown');
    await expect.poll(async () => (await saved(b))?.layout?.['dining-set']?.y).toBe(219.5);
  });

  test('reset demo restores layout, assignments, responses, notes and keeps appearance preferences', async ({ page }) => {
    await open(page, '/settings');
    await page.getByRole('radio', { name: 'Evening' }).click();
    await page.goto('/instructions', { waitUntil: 'networkidle' });
    const card = page.getByTestId('teach-followup');
    await card.getByRole('button', { name: 'Try example 1' }).click(); await card.getByTestId('check-followup').click();
    await page.goto('/day', { waitUntil: 'networkidle' });
    await page.goto('/home', { waitUntil: 'networkidle' });
    await selectObjectViaList(page, 'Dining area', 'Dining table');
    await page.getByTestId('viewport').focus(); await page.keyboard.press('ArrowDown');
    await expect.poll(async () => (await saved(page))?.layout?.['dining-set']?.y).toBe(219.5);
    await page.goto('/settings', { waitUntil: 'networkidle' });
    await page.getByTestId('reset-demo').click();
    await expect(page.getByRole('alertdialog')).toContainText('starting points');
    await page.getByRole('button', { name: 'Reset all demonstration households' }).last().click();
    await expect.poll(async () => { const s = await saved(page); return s ? s.layout['dining-set'].y : 209.5; }).toBe(209.5);
    const s = await saved(page);
    expect(Object.keys(s?.responses ?? {})).toHaveLength(0);
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('evening');        // appearance survives the reset
  });

  test('the guided story runs on isolated data and never touches the demonstration', async ({ page }) => {
    await open(page, '/');
    const before = JSON.stringify(await saved(page));
    await page.getByRole('button', { name: /first day/ }).first().click();
    const coach = page.getByTestId('coach');
    await expect(coach).toContainText('Coming home');
    await expect(page.locator('.dataset')).toContainText('Tutorial practice data');
    for (let i = 0; i < 3; i++) await page.getByTestId('next-step').click();
    await expect(coach).toHaveAttribute('data-chapter', 'making-space');
    await coach.getByRole('button', { name: 'Show me' }).click();                        // moves the practice table
    await expect(coach).toContainText('Open the comparison');
    await page.getByTestId('exit-tour').click();
    await expect(page.getByTestId('household-switch')).toHaveValue('reyes');
    const after = JSON.stringify(await saved(page));
    expect(after).toBe(before === 'null' ? after : before);
    expect((await saved(page))?.layout?.['dining-set']?.y ?? 209.5).toBe(209.5);
  });
});

// V5.1: a first visit lands on /welcome; the film plays only when asked ("Watch the introduction").
async function toFilm(page: import('@playwright/test').Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByTestId('ld-watch').click();
}

test.describe('the opening', () => {
  test('starts with a quiet choice, can be skipped at once with Escape, and does not return', async ({ page }) => {
    await toFilm(page);
    await expect(page.getByTestId('prelude')).toContainText('Every homecoming deserves a little preparation.');
    await expect(page.getByTestId('begin-sound')).toBeVisible();
    await expect(page.getByTestId('begin-silent')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('intro')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /prepare for home/ })).toBeVisible();
    await page.getByTestId('demo-reyes').click(); await page.getByTestId('open-demo').click();
    await expect(page.getByRole('heading', { name: /Ernesto is coming home tomorrow/ })).toBeVisible();
    await page.getByRole('link', { name: 'Edit', exact: true }).first().click();
    await page.getByRole('link', { name: 'Home', exact: true }).first().click();
    await expect(page.getByTestId('intro')).toHaveCount(0);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByTestId('intro')).toHaveCount(0);
  });

  test('plays about twenty-four seconds over the live scene and hands over without a resize', async ({ page }) => {
    await toFilm(page);
    await page.getByTestId('begin-silent').click();
    await expect(page.getByTestId('intro')).toHaveAttribute('data-phase', 'film');
    await expect(page.locator('.film-cap').first()).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(1);                                           // one WebGL scene (waits for the lazy stage), no duplicate during the hand-off
    await expect(page.getByTestId('intro')).toHaveCount(0, { timeout: 35_000 });
    await expect(page.getByRole('heading', { name: /prepare for home/ })).toBeVisible();
    await page.getByTestId('demo-reyes').click(); await page.getByTestId('open-demo').click();
    await expect(page.getByRole('heading', { name: /Ernesto is coming home tomorrow/ })).toBeVisible();
    expect(await page.locator('canvas').count()).toBe(1);
  });

  test('has a reduced-motion alternative that advances without animation', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await toFilm(page);
    await page.getByTestId('begin-silent').click();
    await expect(page.getByRole('button', { name: 'Next' })).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByTestId('skip-film').click();
    await expect(page.getByTestId('intro')).toHaveCount(0);
    await ctx.close();
  });

  test('is silent by default: no audio context exists until sound is chosen', async ({ page }) => {
    await toFilm(page);
    await expect(page.getByTestId('prelude')).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __habitaraAudio: { state: string } }).__habitaraAudio.state)).toBe('none');
    await page.getByTestId('begin-sound').click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __habitaraAudio: { state: string } }).__habitaraAudio.state)).toMatch(/running|suspended/);
  });

  test('can be replayed from Help and Settings', async ({ page }) => {
    await open(page, '/help');
    await page.getByTestId('replay-opening').click();
    await expect(page.getByTestId('prelude')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('skip-intro').click();
    await open(page, '/settings');
    await page.getByRole('button', { name: 'Replay the opening' }).click();
    await expect(page.getByTestId('prelude')).toBeVisible({ timeout: 15_000 });
  });
});

import { expect, type Page } from '@playwright/test';

export const PREFS = { introSeen: true, quality: 'high' };

/** Open the app with the opening film already seen, so tests start in the product. */
export async function open(page: Page, path = '/', prefs: Record<string, unknown> = PREFS) {
  await page.addInitScript((p) => { try {
    if (!localStorage.getItem('habitara:v1:prefs')) localStorage.setItem('habitara:v1:prefs', JSON.stringify(p));
    if (!localStorage.getItem('habitara:v1:index')) localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: 'reyes', entered: true }));
  } catch { /* ignore */ } }, prefs);
  await page.goto(path === '/' ? '/workspace' : path, { waitUntil: 'networkidle' });   // V5.2: '/' is the landing page; the workspace Home is /workspace
}

export interface StageState { view: string; room: string | null; object: string | null; route: string; status: string; minute: number }
export const stageState = async (page: Page): Promise<StageState> => JSON.parse((await page.locator('[data-testid=state]').first().textContent()) ?? '{}');

export const waitRoutes = async (page: Page) => { await expect.poll(async () => (await stageState(page)).status, { timeout: 30_000 }).not.toBe('pending'); };

/** Read the persisted demo dataset straight from storage. */
export const saved = (page: Page, name = 'hh:reyes') => page.evaluate((n) => JSON.parse(localStorage.getItem('habitara:v1:' + n) ?? 'null'), name);

export async function selectObjectViaList(page: Page, roomName: string, label: string) {
  await page.goto('/home', { waitUntil: 'networkidle' });
  const room = page.getByRole('button', { name: new RegExp(roomName) }).first();
  if ((await room.getAttribute('aria-pressed')) !== 'true') await room.click();
  await page.getByRole('button', { name: new RegExp(label) }).first().click();
}

/** "Bedroom to dining area" (V3 label) or "Bedroom → Dining area" -> a regex matching the V4 listbox option. */
const routeRe = (label: string) => new RegExp(label.split(/\s+(?:to|→)\s+/i).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, (c) => '\\' + c)).join('\\s*→\\s*'), 'i');

/** Open the route listbox (closed by default) and return its option for a route. */
async function routeOption(page: Page, routeLabel: string) {
  const trig = page.getByRole('button', { name: /^Route/ });
  if ((await trig.getAttribute('aria-expanded')) !== 'true') await trig.click();
  return page.getByRole('option', { name: routeRe(routeLabel) });
}

/** Status text shown inline on a route's option in the listbox (e.g. "Something blocks this route", "Clear in model"). */
export const routeStatusOf = async (page: Page, routeLabel: string) => {
  await page.goto('/rehearse', { waitUntil: 'networkidle' });
  const o = await routeOption(page, routeLabel);
  await expect(o).toBeVisible();
  await expect(o).toContainText(/Clear in model|Something blocks|Needs a measurement|Ask your care team|No route|Not supported/, { timeout: 30_000 });
  const text = (await o.textContent()) ?? '';
  await page.keyboard.press('Escape');
  return text;
};

/** Choose a route in the listbox on /rehearse. */
export async function selectRoute(page: Page, routeLabel: string) {
  await (await routeOption(page, routeLabel)).click();
}

/** Press Start rehearsal and wait until the chair has stopped or arrived (the Begin/Replay button returns). */
export async function beginRoute(page: Page) {
  await page.getByTestId('run-route').click();
  await expect(page.getByTestId('pause-route')).toBeVisible();
  await expect(page.getByTestId('run-route')).toBeVisible({ timeout: 40_000 });
}

/** The timeline slider counts minutes since the household's homecoming time (Reyes: 7:00 AM). Give an absolute minute of the day. */
export const setSliderAbs = (page: Page, abs: number, start = 420) => page.evaluate(([a, s]) => { const el = document.querySelector('[data-testid=time-slider]') as HTMLInputElement; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String((a - s + 1440) % 1440)); el.dispatchEvent(new Event('input', { bubbles: true })); }, [abs, start]);

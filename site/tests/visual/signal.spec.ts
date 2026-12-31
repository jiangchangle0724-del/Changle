import type { Page } from '@playwright/test';
import { expect, onePhone, play, test } from './fixtures';

/* The site was updated while its page was open, a file is late, there is no signal (src/lib/freshness.ts). */

/** These files aren't there, until the answer is called. */
async function without(page: Page, files: RegExp) {
  let gone = true;
  await page.route(files, route => (gone ? route.fulfill({ status: 404, body: '' }) : route.fallback()));
  return () => {
    gone = false;
  };
}
const stay = (page: Page) => page.evaluate(() => void ((window as { same?: boolean }).same = true));
const same = (page: Page) => page.evaluate(() => !!(window as { same?: boolean }).same);

test('a game whose file is late opens by itself', async ({ page }) => {
  await page.goto('/');
  const back = await without(page, /\/assets\/TruthDare-/);
  await play(page);
  await expect(page.locator('.broken')).toContainText(/网站刚更新|The site was just updated/);
  back();
  await expect(page.locator('.game-body')).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(/\/g\/truth-or-dare\/play$/);
});

test('no signal: the game says so, home still works, and it opens once there is one', async ({ page, context }) => {
  await page.goto('/');
  // (what the home page fetches ahead of a tap)
  await onePhone(page);
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  await page.locator('.start-go').click();
  await expect(page.locator('.broken')).toContainText(/没连上|No connection/);
  await page.getByRole('button', { name: /回大厅|^Home$/ }).click();
  await expect(page.locator('.pick-name')).toBeVisible();
  await play(page);
  await expect(page.locator('.broken')).toContainText(/没连上|No connection/);
  await stay(page);
  await context.setOffline(false);
  await expect(page.locator('.game-body')).toBeVisible({ timeout: 15_000 });
  expect(await same(page), 'the page was loaded afresh').toBe(false);
});

// Safari goes on saying that a file didn't come, over one reload after another, until somebody has fetched it whole. (Its engine
// isn't on this check: there a game took four loads and twelve seconds to open, and takes one load and one second so)
test('what was missed is fetched by itself before the page loads again', async ({ page, context }) => {
  const file = (url: string) => /\/assets\/([\w.-]+)$/.exec(url)?.[1];
  await page.goto('/');
  await onePhone(page);
  await page.waitForLoadState('networkidle');
  const missed = new Set<string>();
  page.on('requestfailed', r => void (file(r.url()) && missed.add(file(r.url())!)));
  await context.setOffline(true);
  await page.locator('.start-go').click();
  await expect(page.locator('.broken')).toContainText(/没连上|No connection/);
  const wanted = [...missed];
  expect(wanted.length).toBeGreaterThan(0);
  const asked: string[] = [];
  page.on('request', r => {
    if (r.isNavigationRequest()) asked.push('the page');
    else if (r.method() === 'GET' && r.resourceType() === 'fetch') asked.push(file(r.url()) ?? '');
  });
  await context.setOffline(false);
  await expect(page.locator('.game-body')).toBeVisible({ timeout: 15_000 });
  const before = asked.slice(0, asked.indexOf('the page'));
  expect(wanted.filter(f => !before.includes(f))).toEqual([]);
  expect(asked.filter(x => x === 'the page')).toHaveLength(1);
});

test('a sheet whose file does not come is a sheet that says so, and closes', async ({ page }) => {
  await without(page, /\/assets\/PlayersSheet-/);
  await page.goto('/');
  await stay(page);
  await onePhone(page);
  await page.locator('.crew-who').click();
  await expect(page.locator('.sheet .broken')).toBeVisible();
  // (the names' own, over 开局, which is still there)
  await page.keyboard.press('Escape');
  await expect(page.locator('.sheet')).toHaveCount(1);
  await expect(page.locator('.start-go')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.sheet')).toHaveCount(0);
  expect(await same(page)).toBe(true);
});

test('开局 whose file does not come says so too, and closes', async ({ page }) => {
  await without(page, /\/assets\/StartSheet-/);
  await page.goto('/');
  await page.locator('.dock-join').click();
  await expect(page.locator('.sheet .broken')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.sheet')).toHaveCount(0);
});

test('a new version waits for the end of the game', async ({ page }) => {
  // (what Vite says when a poster's painter or a sound is gone, and the page that is live by then)
  const missed = () => page.evaluate(() => void window.dispatchEvent(Object.assign(new Event('vite:preloadError'), { payload: new TypeError('Failed to fetch dynamically imported module: /assets/gone-1.js') })));
  await page.goto('/');
  await play(page);
  await expect(page.locator('.game-body')).toBeVisible();
  await stay(page);
  await page.route(url => url.pathname === '/', route => (route.request().isNavigationRequest() ? route.fallback() : route.fulfill({ contentType: 'text/html', body: '<script type="module" src="/assets/index-newer.js"></script>' })));
  await page.route('**/assets/index-newer.js', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await missed();
  await page.waitForTimeout(1200);
  expect(await same(page), 'the game goes on').toBe(true);
  await page.goto('/');
  await stay(page);
  await missed();
  await expect.poll(() => same(page).catch(() => true), { timeout: 10_000 }).toBe(false);
});

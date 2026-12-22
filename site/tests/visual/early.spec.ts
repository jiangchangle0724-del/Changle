import type { Page } from '@playwright/test';
import { expect, players, test } from './fixtures';

// Right after an update a data centre can have the new page but not its files yet (index.html).
for (const path of ['/', '/g/wheel-of-fate', '/t/ABCD']) {
  test(`a page that comes before its files looks again (${path})`, async ({ page }) => {
    let opened = 0;
    page.on('request', request => { if (request.isNavigationRequest()) opened++; });
    await page.route(/\/assets\/index-[\w-]+\.js/, route =>
      (opened <= 2 ? route.fulfill({ status: 404, contentType: 'text/html', body: '404' }) : route.continue()));
    // (a table's link asks the rooms server about its table, sometimes before this is over: there is none)
    await page.route('**/room/*/info', route => route.fulfill({ json: { exists: false, seated: 0, online: 0, host: '', game: null, full: false } }));
    await page.goto(path);
    // a screen of the app's own, not the first picture written in the page
    await expect(page.locator('#root > :not(#shell, script)').first()).toBeAttached({ timeout: 20_000 });
    expect(opened).toBe(3);
  });
}

test('and stops looking after three times', async ({ page }) => {
  let opened = 0;
  page.on('request', request => { if (request.isNavigationRequest()) opened++; });
  await page.route(/\/assets\/index-[\w-]+\.js/, route => route.fulfill({ status: 404, contentType: 'text/html', body: '404' }));
  await page.goto('/');
  await expect.poll(() => opened, { timeout: 20_000 }).toBe(4);
  await page.waitForTimeout(7000);
  expect(opened).toBe(4);
});

// The same minute, once the app runs: the file of a game (or of the big screen) isn't there yet. The page opens
// itself again at once, and the second time waits until the site has settled (lib/freshness.ts, ScreenGuard.tsx).
const seated = async (page: Page) => {
  await page.addInitScript(roster => localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', players: roster, sound: false })), players);
  // (the big screen sets its clock by the rooms server's)
  await page.route('**/api/time', route => route.fulfill({ json: { now: 1793559600000 } }));
};
for (const [path, file, there] of [
  ['/g/wheel-of-fate/play', /\/assets\/WheelOfFate-[\w-]+\.js/, '.game-foot'],
  ['/tv', /\/assets\/TvApp-[\w-]+\.js/, '#root .tv-canvas'],
] as const) {
  test(`a screen whose file isn't there yet waits for it (${path})`, async ({ page }) => {
    await seated(page);
    let opened = 0;
    page.on('request', request => { if (request.isNavigationRequest()) opened++; });
    await page.route(file, route => (opened <= 2 ? route.fulfill({ status: 404, contentType: 'text/html', body: '404' }) : route.continue()));
    await page.goto(path);
    await expect(page.locator('.broken')).toContainText('网站刚更新', { timeout: 10_000 });
    await expect(page.locator(there).first()).toBeAttached({ timeout: 20_000 });
    expect(opened).toBe(3);
  });
}

test('and says so when it still isn\'t there after that, with a way to try again and a way home', async ({ page }) => {
  test.setTimeout(90_000);
  await seated(page);
  let opened = 0;
  page.on('request', request => { if (request.isNavigationRequest()) opened++; });
  await page.route(/\/assets\/WheelOfFate-[\w-]+\.js/, route => route.fulfill({ status: 404, contentType: 'text/html', body: '404' }));
  await page.goto('/g/wheel-of-fate/play');
  await expect(page.locator('.broken')).toContainText('这里出了点问题', { timeout: 60_000 });
  expect(opened).toBe(5);
  await page.getByRole('button', { name: '回首页' }).click();
  await expect(page.locator('.susan-dish').first()).toBeAttached();
});

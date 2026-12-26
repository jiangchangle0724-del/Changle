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

test('and stops looking after eight times', async ({ page }) => {
  test.setTimeout(60_000);
  let opened = 0;
  page.on('request', request => { if (request.isNavigationRequest()) opened++; });
  await page.route(/\/assets\/index-[\w-]+\.js/, route => route.fulfill({ status: 404, contentType: 'text/html', body: '404' }));
  // (five of them just now)
  await page.addInitScript(() => sessionStorage.getItem('changle:early') ?? sessionStorage.setItem('changle:early', JSON.stringify(Array(5).fill(Date.now()))));
  await page.goto('/member');
  // (nothing to look at on this page, which has no first picture: it says what it's waiting for)
  await expect(page.getByText('网站刚更新')).toBeVisible();
  await expect.poll(() => opened, { timeout: 25_000 }).toBe(4);
  await page.waitForTimeout(7000);
  expect(opened).toBe(4);
});

// The same minute, once the app runs: the old and the new version answer in turns, so the page that opens in a
// missing file's place can miss it too (lib/freshness.ts). Each time it waits to hear a good answer more often.
const between = async (page: Page, missing: (opened: number) => boolean) => {
  await page.addInitScript(roster => localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', players: roster, sound: false })), players);
  const seen = { opened: 0 };
  page.on('request', request => { if (request.isNavigationRequest()) seen.opened++; });
  // (asked whether it's there it says yes, and then it isn't)
  await page.route(/\/assets\/WheelOfFate-[\w-]+\.js/, route => (route.request().method() === 'GET' && missing(seen.opened) ? route.fulfill({ status: 404, contentType: 'text/html', body: '404' }) : route.continue()));
  await page.goto('/g/wheel-of-fate/play');
  await expect(page.locator('.broken')).toContainText('网站刚更新');
  return seen;
};

test('a game that isn\'t there three times over still opens', async ({ page }) => {
  const seen = await between(page, opened => opened <= 3);
  await expect(page.locator('.game-body')).toBeVisible({ timeout: 25_000 });
  expect(seen.opened).toBe(4);
});

test('and one that never comes says so', async ({ page }) => {
  test.setTimeout(60_000);
  const seen = await between(page, () => true);
  await expect(page.locator('.broken')).toContainText('这里出了点问题', { timeout: 40_000 });
  expect(seen.opened).toBe(5);
});

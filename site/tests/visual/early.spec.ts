import { expect, test } from './fixtures';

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

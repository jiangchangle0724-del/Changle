import type { Page } from '@playwright/test';
import { expect, NOW, test } from './fixtures';

/* The third time somebody opens the site by themselves, it asks whether they'd like an account (src/lib/visits.ts, account/ThirdTime.tsx). */

const DAY = 86_400_000;
/** a phone that has been here `n` times, last a day ago (only the first time the page opens: what it remembers after that is its own) */
const been = (page: Page, n: number, asked = 0) =>
  page.addInitScript(came => {
    if (!localStorage.getItem('changle.came')) localStorage.setItem('changle.came', JSON.stringify(came));
  }, { n, at: NOW - DAY, asked });
const came = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('changle.came') ?? '{}') as { n?: number; asked?: number });
/** The front page with everything it loads later there, and some time to speak up in. */
async function settled(page: Page, path = '/') {
  await page.goto(path, { waitUntil: 'networkidle' });
  await expect.poll(async () => (await came(page)).n ?? 0).toBeGreaterThan(0);
  await page.waitForTimeout(3500);
}

test('the second time, nothing: not a word, and nothing of it is fetched', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', r => /people\/crew/.test(r.url()) && asked.push(r.url()));
  await been(page, 1);
  await settled(page);
  expect(await came(page)).toMatchObject({ n: 2, asked: 0 });
  await expect(page.locator('.third')).toHaveCount(0);
  expect(asked).toEqual([]);
});

test('the third time it asks, once, and not now is not now', async ({ page }) => {
  await been(page, 2);
  await page.goto('/');
  const ways = page.locator('.third-ways button');
  await expect(ways.first()).toBeVisible({ timeout: 15_000 });
  await ways.last().click();
  await expect(ways.first()).not.toBeVisible();
  await settled(page);
  await expect(page.locator('.third')).toHaveCount(0);
  expect(await came(page)).toMatchObject({ n: 3, asked: 3 });
});

test('the tenth time it asks once more; the way in leads to the sign-in page, and on to 我的', async ({ page }) => {
  await been(page, 9, 3);
  await page.goto('/');
  const ways = page.locator('.third-ways button');
  await expect(ways.first()).toBeVisible({ timeout: 15_000 });
  await ways.first().click();
  await expect(page).toHaveURL(/\/signin\?next=%2Fme$/);
});

test("brought by a friend's link, or by a code, it isn't counted", async ({ page }) => {
  await been(page, 2);
  await page.goto('/?from=friend', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3500);
  expect((await came(page)).n).toBe(2);
  await expect(page.locator('.third')).toHaveCount(0);
});

test('it waits while a sheet is open', async ({ page }) => {
  await been(page, 2);
  await page.goto('/');
  await page.locator('.dock-join').click();
  await expect(page.locator('.way').first()).toBeVisible();
  await page.waitForTimeout(4500);
  await expect(page.locator('.third')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.third-ways button').first()).toBeVisible({ timeout: 15_000 });
});

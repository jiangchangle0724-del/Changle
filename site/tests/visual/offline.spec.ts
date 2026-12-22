import type { Page } from '@playwright/test';
import { expect, players, test } from './fixtures';

/* What a phone has used stays on it (scripts/sw.template.js): without a signal, and after an update of the site. */
test.use({ serviceWorkers: 'allow' });

/** In charge of the page, as from the second visit on. */
async function worker(page: Page) {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}
const used = (page: Page) => page.evaluate(async () => (await (await caches.open('changle-used')).keys()).map(r => new URL(r.url).pathname));

test('a game played before opens without a signal', async ({ page, context }) => {
  await page.addInitScript(roster => localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', players: roster, sound: false })), players);
  await worker(page);
  await page.locator('.pick-start').click();
  await expect(page.locator('.game-body')).toBeVisible();
  await expect.poll(async () => (await used(page)).some(f => f.startsWith('/assets/TruthDare-'))).toBe(true);
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  await page.goto('/');
  await expect(page.locator('.pick-start')).toBeVisible();
  await page.goto('/g/truth-or-dare/play');
  await expect(page.locator('.game-body')).toBeVisible();
});

test('after an update the games played here are fetched again under their new names', async ({ page }) => {
  await worker(page);
  // (as the last version left it: one game's file under its old name, one that is no more, and a picture)
  await page.evaluate(async () => {
    const cache = await caches.open('changle-used');
    for (const key of await cache.keys()) await cache.delete(key);
    for (const f of ['/assets/Dice789-0ld0ld00.js', '/assets/NoLonger-0ld0ld00.js', '/art/v1/dish/dice.webp']) await cache.put(f, new Response('old'));
    // (this worker goes with its page; the next page brings a new one, as after an update)
    await (await navigator.serviceWorker.ready).unregister();
  });
  await page.goto('about:blank');
  await page.goto('/');
  await expect.poll(async () => (await used(page)).filter(f => f.startsWith('/assets/Dice789-') && !f.includes('0ld0ld00')).length, { timeout: 15_000 }).toBeGreaterThan(0);
  // (once it is in charge, the last version's are let go; pictures keep their names, so they stay)
  await expect.poll(async () => (await used(page)).filter(f => f.includes('0ld0ld00'))).toEqual([]);
  expect(await used(page)).toContain('/art/v1/dish/dice.webp');
});

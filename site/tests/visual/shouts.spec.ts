import { expect, test } from './fixtures';
import { ME, table } from './party';

/**
 * 干杯 in the middle of a game: they peek out from behind the game's own button at the foot of the phone. They used to
 * stand in front of it, two seconds each, and at a table of ten nobody saw 开始 any more (2026-12-26). Online/table/Shouts.tsx.
 */
test("a shout comes up from behind the button, not over it", async ({ page }) => {
  const { does } = await table(page, 'SHTS');
  await page.goto('/t/SHTS');
  await expect(page.locator('.lobby-actions .btn-primary')).toBeVisible();
  does(ME, { a: 'start', game: 'undercover' });
  const button = page.locator('.net-screen .btn-primary').last();
  await expect(button).toBeInViewport();
  await expect(page.locator('.lobby')).toHaveCount(0);
  does('p1', { a: 'react', r: 'cheers' });
  does('p2', { a: 'react', r: 'haha' });
  await expect(page.locator('.shout-body')).toHaveCount(2);
  const [people, under] = [(await page.locator('.shouts').boundingBox())!, (await button.boundingBox())!];
  expect(people.y + people.height).toBeLessThanOrEqual(under.y);
  // (right behind it, not somewhere in the air)
  expect(under.y - people.y - people.height).toBeLessThan(12);
});

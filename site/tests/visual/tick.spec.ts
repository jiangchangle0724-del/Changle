import type { Page } from '@playwright/test';
import { expect, players, test } from './fixtures';

/*
 * An iPhone's tick (src/lib/tick.tsx): a switch nobody sees under the finger. That it can be felt, only a real iPhone
 * tells; here, that every tap still does what it did, and once: the label passes it on to its switch, and the button
 * must not hear it a second time.
 */

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.1 Mobile/15E148 Safari/604.1';

/** Safari's switch, as far as a tap goes (WebKit ticks when a finger's own click reaches one), and what has ticked. */
const withSwitches = (page: Page) =>
  page.addInitScript(roster => {
    Object.defineProperty(HTMLInputElement.prototype, 'switch', { configurable: true, get(this: HTMLElement) { return this.hasAttribute('switch'); } });
    (window as unknown as { ticks: number }).ticks = 0;
    addEventListener('click', e => {
      if (e.isTrusted && e.target instanceof HTMLInputElement && e.target.hasAttribute('switch')) (window as unknown as { ticks: number }).ticks++;
    }, true);
    if (!localStorage.getItem('lazysusan.settings.v1')) localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', players: roster, sound: false }));
  }, players);
const ticks = (page: Page) => page.evaluate(() => (window as unknown as { ticks: number }).ticks);

test.describe('an iPhone', () => {
  test.use({ userAgent: IPHONE });
  test('a tap ticks, and does its one thing once', async ({ page }) => {
    await withSwitches(page);
    await page.goto('/');
    // a switch goes over, and stays over
    const family = page.locator('.library-head .ui-switch');
    await family.tap();
    await expect(family).toHaveAttribute('aria-pressed', 'true');
    await family.tap();
    await expect(family).toHaveAttribute('aria-pressed', 'false');
    expect(await ticks(page)).toBe(2);
    // 开局, round one phone: one more of us, and one fewer
    await page.locator('.dock-join').tap();
    await page.locator('.way.is-one').tap();
    const count = page.locator('.crew output');
    await expect(count).toHaveText('5 人');
    await page.getByRole('button', { name: '多一个人' }).tap();
    await expect(count).toHaveText('6 人');
    await page.getByRole('button', { name: '少一个人' }).tap();
    await expect(count).toHaveText('5 人');
    expect(await ticks(page)).toBe(5);
    // the button that takes itself off the page ticks before it goes
    await page.locator('.start-go').tap();
    await expect(page).toHaveURL(/\/g\/[\w-]+\/play$/);
    expect(await ticks(page)).toBe(6);
    // one entry in the history, not two: back is the home page again
    await page.goBack();
    await expect(page.locator('.pick-name')).toBeVisible();
  });

  test('the wish jar: a star out, wanted, and home again, a tick each', async ({ page }) => {
    await withSwitches(page);
    const votes: boolean[] = [];
    await page.route(/\/api\/wishes\/\d+\/vote$/, async route => {
      const { up } = route.request().postDataJSON() as { up: boolean };
      votes.push(up);
      await route.fulfill({ json: { votes: up ? 1 : 0, voted: up } });
    });
    await page.goto('/wish');
    await page.locator('.wish-row:not(.is-blank)').first().waitFor();
    const paper = page.locator('.slip-flat .slip-text');
    await page.locator('.jar-glass').tap();
    await expect(paper).toBeVisible();
    expect(await ticks(page)).toBe(1);
    // wanted, or not any more: said to the server once
    const want = page.locator('.slip > .want');
    const had = (await want.getAttribute('aria-pressed')) === 'true';
    await want.tap();
    await expect(want).toHaveAttribute('aria-pressed', String(!had));
    expect(votes).toEqual([!had]);
    expect(await ticks(page)).toBe(2);
    // the star's own button goes with it: it ticks before that
    await page.locator('.jar-star').tap();
    await expect(paper).toBeHidden();
    expect(await ticks(page)).toBe(3);
    // a wish of one's own: the button, then a paper picked
    await page.locator('.pick-start').tap();
    const pink = page.locator('.write-papers button').nth(2);
    await pink.tap();
    await expect(pink).toHaveAttribute('aria-checked', 'true');
    expect(await ticks(page)).toBe(5);
  });
});

test('anything else has no switches under its buttons', async ({ page }) => {
  await withSwitches(page);
  await page.goto('/');
  await expect(page.locator('.pick-name')).toBeVisible();
  await expect(page.locator('button label')).toHaveCount(0);
});

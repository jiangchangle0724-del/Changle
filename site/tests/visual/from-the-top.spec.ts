import { expect, NOW, test } from './fixtures';
import { ME, table } from './party';

/* Whoever sits down sees the table, and themselves at it. An iPhone's keyboard, up at the door to type a name, pushes the page
   up, and the lobby came while it was still up: they looked at the lower half of it (the iPhone simulator, 2027-01-02). No
   browser here has a keyboard: the page is made longer and scrolled by as much instead, and the visual viewport says so once it
   has gone. (A real keyboard: scripts/ios_touch/count-off.mjs.) */
const CODE = 'EEEE';
const PUSHED = 330;

test('a name typed at the door: the lobby starts at its top, and stays there while the keyboard goes', async ({ page }) => {
  await page.route('**/api/time', route => route.fulfill({ json: { now: NOW } }));
  await table(page, CODE);
  await page.addInitScript(({ code, px }) => {
    localStorage.removeItem('lazysusan.name');
    sessionStorage.removeItem(`changle.table.${code}`);
    addEventListener('DOMContentLoaded', () => {
      const more = document.body.appendChild(document.createElement('i'));
      more.style.cssText = `position:absolute;top:0;left:0;width:1px;height:calc(100vh + ${px * 2}px);pointer-events:none`;
    });
  }, { code: CODE, px: PUSHED });
  await page.goto(`/t/${CODE}`);
  const name = page.locator('.join-card input');
  await name.fill('小雨');
  await page.evaluate(px => scrollTo(0, px), PUSHED);
  expect(await page.evaluate(() => Math.round(scrollY))).toBe(PUSHED);
  await page.locator('.join-card button[type=submit]').evaluate((b: HTMLButtonElement) => b.click());
  await expect(page.locator(`.rt-seat[data-seat="${ME}"]`)).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  // the keyboard goes, and takes the page with it once more
  await page.evaluate(px => {
    scrollTo(0, px);
    visualViewport!.dispatchEvent(new Event('resize'));
  }, PUSHED);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  // from the first finger on it goes where they want
  await page.touchscreen.tap(200, 500);
  await page.evaluate(px => {
    scrollTo(0, px);
    visualViewport!.dispatchEvent(new Event('resize'));
  }, PUSHED);
  expect(await page.evaluate(() => Math.round(scrollY))).toBe(PUSHED);
});

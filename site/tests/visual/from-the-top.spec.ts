import type { Page } from '@playwright/test';
import { expect, NOW, test } from './fixtures';
import { ME, table } from './party';

/* Whoever sits down sees the table, and themselves at it. An iPhone's keyboard, up at the door to type a name, pushes the page
   up, and the lobby came while it was still up: they looked at the lower half of it (the iPhone simulator, 2027-01-02). No
   browser here has a keyboard, so the screen is made up as Safari has it then: short by a keyboard, and the page, made longer,
   scrolled by as much as it is pushed. (A real keyboard: scripts/ios_touch/count-off.mjs.) */
const CODE = 'EEEE';
const PUSHED = 330;
const KEYS = 460;
test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1' });

type Glass = EventTarget & { keys: number; offsetTop: number; pageTop: number };
/** The keyboard comes up, or goes; the page is `y` down after it; `tells`: does Safari say anything of it? */
const keyboard = (page: Page, keys: number, y: number, tells: boolean) => page.evaluate(([keys, y, tells]) => {
  const v = visualViewport as unknown as Glass;
  scrollTo(0, y);
  Object.assign(v, { keys, offsetTop: keys ? y : 0, pageTop: y });
  if (tells) v.dispatchEvent(new Event('resize'));
}, [keys, y, tells] as const);
const down = (page: Page) => page.evaluate(() => Math.round(scrollY));
/** (a pixel: a screen found stuck is nudged, lib/unstick.ts) */
const atTop = (page: Page) => expect.poll(() => down(page), { timeout: 1500 }).toBeLessThanOrEqual(1);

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
    const v = Object.assign(new EventTarget(), { offsetLeft: 0, offsetTop: 0, pageLeft: 0, pageTop: 0, scale: 1, keys: 0 });
    Object.defineProperty(v, 'width', { get: () => innerWidth });
    Object.defineProperty(v, 'height', { get: () => innerHeight - v.keys });
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: v });
  }, { code: CODE, px: PUSHED });
  await page.goto(`/t/${CODE}`);
  const name = page.locator('.join-card input');
  await name.fill('小雨');
  await keyboard(page, KEYS, PUSHED, true);
  expect(await down(page)).toBe(PUSHED);
  await page.locator('.join-card button[type=submit]').evaluate((b: HTMLButtonElement) => b.click());
  await expect(page.locator(`.rt-seat[data-seat="${ME}"]`)).toBeVisible();
  await atTop(page);
  // it is on its way, and takes the page with it once more
  await keyboard(page, KEYS, PUSHED, true);
  await atTop(page);
  // a busy phone: it has gone only seconds later, the page is pushed after all, and Safari says nothing of it
  await page.waitForTimeout(3200);
  await keyboard(page, 0, PUSHED, false);
  await atTop(page);
  // from the first finger on it goes where they want
  await page.touchscreen.tap(200, 500);
  await keyboard(page, 0, PUSHED, true);
  await page.waitForTimeout(500);
  expect(await down(page)).toBe(PUSHED);
});

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/*
 * 世界时间, as it moves. Over a window where it rains or snows a layer moves by itself, and Chrome's
 * engine then drew the four bits between the round corners and their square black (2026-12-23). The
 * pictures in screens.spec.ts stand still, so none of them showed it: here the rain falls, and the
 * pixels out there are looked at.
 */
test.use({ reducedMotion: 'no-preference' });

/** How many dark pixels there are between each window's round corners and the square round them. */
async function darkOutside(page: Page): Promise<number> {
  const windows = await page.locator('.window').evaluateAll(els => els.map(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return { x, y, width, height, r: Number.parseFloat(getComputedStyle(el).borderTopLeftRadius) };
  }));
  const shot = (await page.screenshot({ animations: 'allow' })).toString('base64');
  // (read in a page of its own: the site's allows no such picture)
  const reader = await page.context().newPage();
  const dark = await reader.evaluate(async ({ shot, windows, wide }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${shot}`;
    await img.decode();
    const el = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
    const ctx = el.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const k = img.width / wide;
    let n = 0;
    for (const { x, y, width, height, r } of windows)
      for (const [left, top] of [[true, true], [false, true], [true, false], [false, false]])
        for (let a = 0.5; a < r; a += 0.5)
          for (let b = 0.5; b < r; b += 0.5) {
            if (Math.hypot(r - a, r - b) < r + 1.5) continue;
            const [red, green, blue] = ctx.getImageData(Math.round((left ? x + a : x + width - a) * k), Math.round((top ? y + b : y + height - b) * k), 1, 1).data;
            if (red + green + blue < 120) n++;
          }
    return n;
  }, { shot, windows, wide: page.viewportSize()!.width });
  await reader.close();
  return dark;
}

for (const [cities, falling] of [['vancouver', 1], ['toronto,vancouver', 2], ['vancouver,tokyo,harbin', 2]] as const)
  test(`nothing dark stands outside a round window: ${cities}`, async ({ page }) => {
    await page.goto(`/tools/clock?c=${cities}`);
    await expect(page.locator('.fall[data-fall]')).toHaveCount(falling);
    await expect(page.locator('.fall[data-fall]').first()).toHaveCSS('opacity', '1');
    expect(await darkOutside(page)).toBe(0);
  });

test("a friend's time is called that only as long as it's the one on show", async ({ page }) => {
  const said = page.locator('.clock-now small');
  await page.goto('/tools/clock?t=20261103T0200Z&c=vancouver,tokyo&from=friend');
  await expect(said).toHaveText('朋友发来的时间');
  const first = page.locator('.window').first();
  const box = (await first.boundingBox())!;
  await page.mouse.move(box.x + 250, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 130, box.y + 60, { steps: 6 });
  await page.mouse.up();
  await expect(said).toHaveCount(0);
  // 约时间's ticket opens the clock at the time that was set, and nobody sent that
  await page.goto('/tools/clock?t=20261103T0200Z&c=vancouver,tokyo&s=1');
  await expect(said).toHaveText('约好的时间');
});

/*
 * Until 2026-12-24 what was found stood behind a phone's keyboard; and on an iPhone, where a sheet is placed by
 * its own numbers (ui/screenAnchor), a list that had been scrolled down was back at its top as soon as a field in
 * it was tapped. There is no keyboard here, so the page is told of one.
 */
for (const [name, userAgent, height, covers] of [
  ['an iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1', 664, 380],
  ['an Android phone', 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36', 785, 330],
] as const)
  test.describe(`over the keyboard of ${name}`, () => {
    test.use({ userAgent, viewport: { width: 390, height } });
    test('a city is looked for by its country or province, and added', async ({ page }) => {
      await page.addInitScript(() => {
        let covers = 0;
        const view = Object.defineProperties(new EventTarget(), {
          height: { get: () => innerHeight - covers }, width: { get: () => innerWidth }, offsetTop: { value: 0 }, offsetLeft: { value: 0 },
          pageTop: { get: () => scrollY }, pageLeft: { value: 0 }, scale: { value: 1 },
        });
        Object.defineProperty(window, 'visualViewport', { configurable: true, value: view });
        Object.assign(window, { keyboard: (px: number) => ((covers = px), view.dispatchEvent(new Event('resize'))) });
      });
      const keyboard = (px: number) => page.evaluate(px => (window as unknown as { keyboard: (px: number) => void }).keyboard(px), px);
      await page.goto('/tools/clock');
      await page.locator('.day-tool').first().tap();
      const [body, field, found] = [page.locator('.sheet-body'), page.locator('.arrange-find input'), page.locator('.arrange-found .day-chip')];
      const top = () => body.evaluate(el => Math.round(el.scrollTop));
      await expect(field).toBeVisible();
      /** The whole of it can be seen, over the keyboard. */
      const seen = (what: typeof field, left = height - covers) => expect.poll(async () => {
        const [box, room] = [(await what.boundingBox())!, (await body.boundingBox())!];
        return box.y >= room.y - 0.5 && box.y + box.height <= left + 0.5;
      }).toBe(true);
      await field.tap();
      await keyboard(covers);
      await seen(field);
      await seen(found.first());
      await field.fill('四川');
      await expect(found).toHaveText([/^成都/]);
      await seen(field);
      await seen(found.first());
      const was = await top();
      expect(was).toBeGreaterThan(100);
      // (the sheet is placed again a moment after a field in it is tapped or left)
      await page.waitForTimeout(200);
      expect(await top()).toBe(was);
      // one that is in the list already is said to be
      await field.fill('日本');
      await expect(page.locator('.arrange-none')).toHaveText('「东京」已经在上面了。');
      await field.fill('四川');
      await found.first().tap();
      await keyboard(0);
      await expect(field).toHaveValue('');
      await expect(field).not.toBeFocused();
      await expect(page.locator('.arrange li')).toHaveCount(8);
      await expect(page.locator('.arrange li input').last()).toHaveValue('成都');
      await seen(page.locator('.arrange li').last(), height);
    });
  });

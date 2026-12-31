import type { Page } from '@playwright/test';
import { expect, players, test } from './fixtures';

/* Pictures: the ones people take away (src/lib/handOut.ts), and the page's own on a weak signal (src/lib/pictures.ts). */

const WECHAT = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.60(0x18003c2f) NetType/WIFI Language/zh_CN';

/** A game's 小结, with its picture asked for (there is one once somebody has had a penalty). */
async function recap(page: Page) {
  await page.addInitScript(roster => {
    localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', players: roster, sound: false }));
    const table = roster.map(p => p.id + ':' + p.name).join('|');
    // (this game counts its penalties itself; the shell's own count, `dots`, tells it that a game is under way)
    const data = { heat: 1, phase: 'spin', kind: 'truth', prompt: null, chosen: null, tally: { [roster[0].id]: { p: 2 } } };
    localStorage.setItem('changle.game.truth', JSON.stringify({ v: 1, at: Date.now(), table, dots: { [roster[0].name]: 2 }, data }));
    // (an app's own browser has no share sheet; neither has a headless one everywhere)
    Object.defineProperty(navigator, 'share', { value: undefined });
    Object.defineProperty(navigator, 'canShare', { value: undefined });
  }, players);
  await page.goto('/g/truth-or-dare/play');
  await page.getByRole('button', { name: '继续这局' }).click();
  await page.locator('.game-screen header button').first().click();
  await page.getByRole('button', { name: '分享战报' }).click();
}

test.describe('in WeChat', () => {
  test.use({ userAgent: WECHAT });
  test('a picture comes on a sheet, to press and hold', async ({ page }) => {
    await recap(page);
    const picture = page.locator('.picture-out img');
    await expect(picture).toBeVisible();
    // (a blob: address is what WeChat on Android can't save)
    expect(await picture.getAttribute('src')).toMatch(/^data:image\/jpeg/);
    const [box, screen] = [(await picture.boundingBox())!, page.viewportSize()!];
    expect(box.y, 'all of it, for a screenshot').toBeGreaterThan(0);
    expect(box.y + box.height).toBeLessThanOrEqual(screen.height);
    await expect(page.getByRole('button', { name: '保存图片' }), 'no button that does nothing').toHaveCount(0);
    // closing it leaves the 小结 it came from
    await page.keyboard.press('Escape');
    await expect(picture).toHaveCount(0);
    await expect(page.getByRole('button', { name: '继续这局' })).toBeVisible();
  });
});

test('on a phone without a share sheet it comes on the sheet too, with a button that saves it', async ({ page }) => {
  await recap(page);
  await expect(page.locator('.picture-out img')).toBeVisible();
  const saved = page.waitForEvent('download');
  await page.getByRole('button', { name: '保存图片' }).click();
  expect((await saved).suggestedFilename()).toMatch(/^changle-truth-or-dare-.*\.jpg$/);
});

test('a picture that did not come leaves its place empty, and comes later', async ({ page }) => {
  let gone = true;
  await page.route(/\/art\//, route => (gone ? route.abort() : route.fallback()));
  await page.goto('/');
  const lost = page.locator('img[data-lost]');
  await expect(lost.first()).toBeAttached();
  await expect(lost.first()).toBeHidden();
  await page.locator('.dock-join').click();
  await page.locator('.way.is-one').click();
  await expect(page.locator('.crew .guest').first(), 'someone is there all the same').toBeVisible();
  gone = false;
  await expect(lost).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator('.crew .guest').first()).toHaveAttribute('data-whole', '');
});

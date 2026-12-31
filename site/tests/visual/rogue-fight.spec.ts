import type { Page } from '@playwright/test';
import { expect, players, test } from './fixtures';

/* 流氓十三张's 抢票 on one phone (src/games/rogueSnatch.tsx; Steve, 2026-12-31: 「可不可以设置厕所牌可以被别的玩家抢」): the whole
   screen in two halves for the two who want the bathroom pass, held upright or on its side, and whose it is afterwards. */

const [taker, holder] = players;

/** Half a deck to go, and `holder` keeps the 8. */
async function table(page: Page) {
  await page.addInitScript(({ roster, has }) => {
    localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', players: roster, sound: false }));
    if (localStorage.getItem('changle.game.rogue')) return;
    localStorage.setItem('changle.game.rogue', JSON.stringify({
      v: 2,
      at: Date.now(),
      table: roster.map(p => `${p.id}:${p.name}`).join('|'),
      data: { cards: Array.from({ length: 52 }, (_, i) => i).filter(i => i % 13 !== 7).slice(0, 26), card: null, phase: 'idle', holders: { 8: has }, turn: 0, log: [{ rank: '8', suit: 'spade', by: has.name, hit: [] }], tally: {}, decks: 1 },
    }));
  }, { roster: players, has: holder });
  await page.goto('/g/rogue-thirteen/play');
  await page.getByRole('button', { name: '继续这局' }).tap();
}
/** Somebody needs the bathroom. */
async function asks(page: Page, name: string) {
  await page.locator('[data-power="wc"] button').tap();
  await expect(page.locator('.rgp-say')).toHaveText('谁要上厕所？');
  await page.locator(`.rgt-touch[aria-label^="${name}"]`).tap();
}
const has = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('changle.game.rogue')!).data.holders['8'].name);

for (const [how, size] of [['upright', { width: 390, height: 844 }], ['on its side', { width: 844, height: 390 }]] as const)
  test.describe(how, () => {
    test.use({ viewport: size });
    test(`抢票, the phone ${how}: a half each, the first hand after the word has the pass, the other one drinks`, async ({ page }) => {
      await table(page);
      await asks(page, taker.name);
      await page.getByRole('button', { name: '抢票' }).tap();
      const fight = page.locator('.rgf');
      await expect(fight).toBeVisible();
      // all of the screen, and half of it each
      expect(await fight.boundingBox()).toEqual({ x: 0, y: 0, ...size });
      const halves = await Promise.all(['near', 'far'].map(async end => (await fight.locator(`.rgf-half.is-${end}`).boundingBox())!));
      const area = halves.map(b => Math.round(b.width * b.height));
      expect(Math.abs(area[0] - area[1])).toBeLessThan(area[0] * 0.02);
      const hand = (end: 'near' | 'far') => fight.locator(`.rgf-half.is-${end} .rgf-hand`).tap({ position: { x: 60, y: 120 } });
      await hand('near');
      await hand('far');
      await expect(fight).toHaveClass(/is-wait/);
      await expect(fight).toHaveClass(/is-go/, { timeout: 12_000 });
      await hand('near');
      await expect(fight).toHaveAttribute('data-to', 'near');
      await expect(fight.locator('.rgf-half.is-near strong')).toHaveText('抢到了!');
      await expect(page.locator('.stamp-layer')).toContainText(holder.name, { timeout: 12_000 });
      await expect(page.locator('.stamp-layer')).toContainText('抢票：慢了一步');
      await expect(fight).toHaveCount(0);
      expect(await has(page)).toBe(taker.name);
      expect(await page.evaluate(() => visualViewport!.scale)).toBe(1);
    });
  });

test('抢票: too early loses, and there is no second go at the same holder', async ({ page }) => {
  await table(page);
  await asks(page, taker.name);
  await page.getByRole('button', { name: '抢票' }).tap();
  const fight = page.locator('.rgf');
  // (the longest wait there is, so that a slow machine is too early as well)
  await page.evaluate(() => { Math.random = () => 0.999; });
  for (const end of ['near', 'far']) await fight.locator(`.rgf-half.is-${end} .rgf-hand`).tap();
  await expect(fight).toHaveClass(/is-wait/);
  await page.waitForTimeout(550);
  await fight.locator('.rgf-half.is-near .rgf-hand').tap();
  await expect(fight.locator('.rgf-half.is-near strong')).toHaveText('抢跑了');
  await expect(page.locator('.stamp-layer')).toContainText('抢票：抢跑了', { timeout: 12_000 });
  expect(await has(page)).toBe(holder.name);
  await page.getByRole('button', { name: '继续' }).tap();
  await expect(page.locator('.stamp-layer')).toHaveCount(0);
  await asks(page, taker.name);
  await expect(page.locator('.stamp-layer')).toContainText('没有 WC 票：先喝再去');
});

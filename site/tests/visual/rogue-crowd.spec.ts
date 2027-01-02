import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/* 流氓十三张 with a dozen round one phone (Steve, 2027-01-01, after a party: 「人多之后玩起来就很混乱，左边右边都很不明确，节奏有点快」):
   the table is seated by counting off, a card says who came before and who is next, nothing goes on by itself, and whoever is to be
   picked can be hit with a thumb. */

const names = ['Steve', '小雨', 'Kevin', '阿强', 'Lily', '大鹏', 'Mia', '老王', 'Jason', 'Coco', '豆豆', 'Alexander'];
const people = names.map((name, i) => ({ id: `p${i}`, name }));

/** A new table of twelve, or one in the middle of a deck whose next card is `top` (0 the ace, 10 the jack). */
async function table(page: Page, top?: number) {
  await page.addInitScript(({ roster, next }) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', players: roster, sound: false }));
    if (next === undefined) return;
    localStorage.setItem('changle.game.rogue', JSON.stringify({
      v: 2,
      at: Date.now(),
      table: roster.map(p => `${p.id}:${p.name}`).join('|'),
      data: { cards: [...Array.from({ length: 52 }, (_, i) => i).filter(i => i % 13 !== 7 && i !== next).slice(0, 26), next], card: null, phase: 'idle', holders: {}, turn: 0, log: [{ rank: '9', suit: 'spade', by: 'Alexander', hit: [] }], tally: {}, decks: 1 },
    }));
  }, { roster: people, next: top });
  await page.goto('/g/rogue-thirteen/play');
  if (top !== undefined) await page.getByRole('button', { name: '继续这局' }).tap();
}

for (const [how, size] of [['upright', { width: 390, height: 844 }], ['on its side', { width: 844, height: 390 }]] as const)
  test.describe(how, () => {
    test.use({ viewport: size });
    test(`报数, the phone ${how}: touched in the order they sit, and that is the order they play in`, async ({ page }) => {
      await table(page);
      await page.locator('.rgq-offer').tap();
      const count = page.locator('.rgq');
      await expect(count.locator('.rgq-ask')).toContainText('谁先抽第一张？');
      const one = (name: string) => count.locator('.rgq-one', { hasText: name });
      // everyone left is there, and big enough for a thumb
      await expect(count.locator('.rgq-one')).toHaveCount(names.length);
      for (const b of await count.locator('.rgq-one').all()) {
        const box = (await b.boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      }
      await one('Kevin').tap();
      await expect(count.locator('.rgq-ask')).toContainText('谁坐在 Kevin 右手边？');
      await one('Coco').tap();
      // not Coco after all
      await count.getByRole('button', { name: '退一步' }).tap();
      const order = ['Kevin', 'Mia', 'Steve', 'Alexander', '大鹏', 'Coco', '小雨', '老王', 'Lily', '豆豆', 'Jason', '阿强'];
      for (const name of order.slice(1, -1)) await one(name).tap();
      // the last one has only one place to sit
      await expect(count).toHaveCount(0);
      await expect(page.locator('.rgp-say')).toContainText('轮到 Kevin');
      await expect(page.locator('.rgp-say')).toContainText('下一个 Mia');
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem('lazysusan.settings.v1')!).players.map((p: { name: string }) => p.name))).toEqual(order);
      await expect(page.locator('.rgq-again')).toBeVisible();
    });
  });

test('上家 and 下家: the card shows who came before, who drew and who is next; it waits to be read, and the stamp says whose turn it is then', async ({ page }) => {
  await table(page, 10);
  await page.getByRole('button', { name: '抽牌' }).tap();
  const trio = page.locator('.rgb .rg3');
  await expect(trio.locator('.rg3-one')).toHaveText(['上家Alexander', 'Steve', '下家小雨']);
  await expect(trio.locator('.rg3-one.is-hit')).toHaveText('上家Alexander');
  await expect(trio.locator('.rg3-says')).toContainText('Alexander 喝一口');
  // nothing goes on by itself at a table of twelve
  await page.waitForTimeout(4500);
  await expect(trio).toBeVisible();
  await expect(page.locator('.stamp-layer')).toHaveCount(0);
  await page.getByRole('button', { name: 'Alexander 喝一口' }).tap();
  const stamp = page.locator('.stamp-layer');
  await expect(stamp).toContainText('Steve 的上家');
  await stamp.getByRole('button', { name: '喝完了，轮到 小雨' }).tap();
  await expect(page.locator('.rgp-say')).toContainText('轮到 小雨');
});

test('a dozen to pick from: a grid instead of the ring, in the order they sit', async ({ page }) => {
  await table(page, 0);
  await page.getByRole('button', { name: '抽牌' }).tap();
  // (the button that has just changed what it does ignores the second half of a double tap)
  await expect(page.locator('.rgb-card.is-down')).toBeVisible();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: '指定一个人' }).tap();
  const grid = page.locator('.rgp-round > .rgq-people');
  await expect(grid.locator('.rgq-one')).toHaveText(names.slice(1));
  await grid.locator('.rgq-one', { hasText: 'Mia' }).tap();
  await expect(page.locator('.stamp-layer')).toContainText('Mia');
  await expect(page.locator('.stamp-layer')).toContainText('Steve 点的');
});

test('somebody has moved: they count off again in the middle of a deck, from whoever is up, and it stays their turn', async ({ page }) => {
  await table(page, 10);
  await page.locator('header button:visible').last().tap();
  await page.getByRole('button', { name: '玩法' }).last().tap();
  await page.getByRole('button', { name: '重新报数排座位' }).tap();
  const count = page.locator('.rgq');
  await expect(count.locator('.rgq-ask')).toContainText('谁坐在 Steve 右手边？');
  await count.locator('.rgq-one', { hasText: 'Mia' }).tap();
  await count.locator('.rgq-one', { hasText: '老王' }).tap();
  await count.getByRole('button', { name: '就这样坐' }).tap();
  await expect(page.locator('.rgp-say')).toContainText('轮到 Steve');
  await expect(page.locator('.rgp-say')).toContainText('下一个 Mia');
});

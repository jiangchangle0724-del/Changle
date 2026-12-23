import AxeBuilder from '@axe-core/playwright';
import { expect, players, test } from './fixtures';

// An online table where the host, this phone and one more sit as their own 公仔 (tables.ts, MMMM; made-up ones: tests/fixtures/seats).
test.use({ isMobile: true, hasTouch: true, locale: 'zh-CN' });
test('table-toys', async ({ page, context }) => {
  await context.addInitScript(roster => {
    localStorage.setItem('lazysusan.name', '小雨');
    localStorage.setItem('changle.dressed', '1');
    localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', players: roster, sound: false, music: false, customPenalty: '' }));
  }, players);
  await page.goto('/t/MMMM', { waitUntil: 'networkidle' });
  // (each picture is made see-through first, one at a time; this phone's own is in the corner too)
  await expect(page.locator('.mini[data-whole]')).toHaveCount(4);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect.soft(violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id)).toEqual([]);
  await expect(page).toHaveScreenshot('table-toys.png');
});

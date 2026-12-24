import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/**
 * What an iPhone paints behind Safari's own bar (.foot-edge in src/styles/global.css): it takes the colour of what lies on
 * top at the foot of the screen, and keeps it once a sheet has gone unless it is told (src/ui/footEdge.ts). Only a Mac's
 * iPhone shows that strip (scripts/ios_touch/edges.mjs). Here it is seen that the one on top there is ours, and says the
 * right colour: a canvas for confetti over the whole of 我从来没有 took its place, and the light under the button showed.
 */
test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1' });

/** What lies on top in the middle of the screen's foot, whether a finger can touch it or not, and the colour it says. */
const foot = (page: Page) =>
  page.evaluate(() => {
    const all = document.head.appendChild(document.createElement('style'));
    all.textContent = '* { pointer-events: auto !important }';
    const top = document.elementFromPoint(innerWidth / 2, innerHeight - 4)!;
    all.remove();
    return `${top.className} ${getComputedStyle(top).backgroundColor}`;
  });
const colour = (page: Page, css: string) =>
  page.evaluate(css => {
    const at = document.body.appendChild(document.createElement('i'));
    at.style.backgroundColor = css;
    const says = getComputedStyle(at).backgroundColor;
    at.remove();
    return says;
  }, css);

test('the strip under Safari\'s bar: a game\'s dark, a sheet\'s while there is one, and the game\'s again', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', players: ['Ann', 'Ben', 'Cy'].map((name, i) => ({ id: `p${i}`, name })) })));
  await page.goto('/g/never-have-i-ever/play');
  await expect(page.locator('.game-foot .btn').first()).toBeVisible();
  const [dark, sheet] = [await colour(page, 'var(--color-bg)'), await colour(page, 'var(--dusk)')];
  expect(dark).not.toBe(sheet);
  expect(await foot(page)).toBe(`foot-edge ${dark}`);

  await page.locator('.game-setup').tap();
  await expect.poll(() => foot(page)).toBe(`foot-edge ${sheet}`);

  // as the sheet goes, an edge with the page's colour comes over everything, and gets out of the way again
  await page.evaluate(() => {
    const seen: string[] = ((window as unknown as { seen: string[] }).seen = []);
    new MutationObserver(all => all.forEach(one => one.addedNodes.forEach(node => node instanceof HTMLElement && seen.push(`${node.className} ${getComputedStyle(node).backgroundColor}`)))).observe(document.body, { childList: true });
  });
  await page.locator('.sheet-close').tap();
  await expect(page.locator('.sheet')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([`foot-edge ${dark}`]);
  await expect(page.locator('body > .foot-edge')).toHaveCount(0);
  expect(await foot(page)).toBe(`foot-edge ${dark}`);
});

import type { Skin } from '../../src/shared/season';
import { expect, players, test } from './fixtures';

/* What the site wears on a feast (styles/skin.css). Nobody sees one before its first day, and it puts itself on: so
   here each is on every page that wears it, in every change until then. */

const SKINS: Record<Skin, true> = { xmas: true, newyear: true, cny: true };
// (with everything in it that moves: what falls has pictures of its own)
test.use({ contextOptions: { reducedMotion: 'no-preference' } });

for (const skin of Object.keys(SKINS))
  for (const [screen, width, height, paths] of [
    ['a phone', 390, 844, ['/', '/tools', '/wish', '/me', '/signin', '/member']],
    ['a small phone', 320, 568, ['/']],
    ['the big screen', 1600, 900, ['/', '/tv']],
  ] as const)
    test(`${skin} on ${screen}: all its pictures are there, nothing sticks out`, async ({ page }) => {
      test.slow();
      await page.setViewportSize({ width, height });
      await page.addInitScript(roster => {
        localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', players: roster, sound: false }));
      }, players);
      await page.route('**/api/member', route => route.fulfill({ json: { lifeLeft: 0, pay: null } }));
      const asked = new Set<string>();
      const missing: string[] = [];
      page.on('response', r => {
        const at = new URL(r.url()).pathname;
        if (!at.startsWith(`/art/${skin}/`)) return;
        asked.add(at);
        if (!r.ok() || !/^image\//.test(r.headers()['content-type'] ?? '')) missing.push(`${r.status()} ${at}`);
      });
      for (const path of paths) {
        await page.goto(`${path}?skin=${skin}`);
        // (what falls comes a moment after the page: home/Hero.tsx)
        await page.waitForTimeout(path === '/' ? 2500 : 800);
        await page.waitForLoadState('networkidle');
        const worn = await page.evaluate(() => ({
          skin: document.documentElement.dataset.skin,
          sheet: getComputedStyle(document.documentElement).getPropertyValue('--skin-table').trim(),
          wide: document.documentElement.scrollWidth - innerWidth,
        }));
        expect(worn, path).toEqual({ skin, sheet: expect.stringContaining(`/art/${skin}/v1/table.webp`), wide: 0 });
      }
      expect(missing).toEqual([]);
      expect(asked.size).toBeGreaterThanOrEqual(6);
    });

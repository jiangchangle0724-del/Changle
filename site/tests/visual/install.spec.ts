import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { expect, players, test } from './fixtures';

/* The site on a phone's home screen: who is offered it, and what each browser is told (src/lib/install.ts, home/back.ts);
   and in a game, the browser's bars out of the way (src/lib/toolbar.ts, components/BiggerSheet). */

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.1 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const WECHAT = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.60(0x18003c2f) NetType/WIFI Language/zh_CN';

/** A phone that played here before (only the first time the page opens: what it remembers after that is its own). */
const played = (page: Page, since: string) =>
  page.addInitScript(since => {
    if (localStorage.getItem('changle.played')) return;
    localStorage.setItem('changle.played', '["truth"]');
    if (since) localStorage.setItem('changle.since', since);
  }, since);

/** 我的 without its 3D doll: a machine without a graphics card draws nothing else for twenty seconds. */
const me = async (page: Page) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...more: unknown[]) {
      return /webgl/.test(kind) ? null : Reflect.apply(real, this, [kind, ...more]);
    } as typeof real;
  });
  await page.goto('/me');
};

test.describe('an iPhone', () => {
  test.use({ userAgent: IPHONE });

  test('someone who came back another day is offered it once', async ({ page }) => {
    await played(page, 'Sat Oct 31 2026');
    await page.goto('/');
    const card = page.locator('.home-offer');
    await expect(card).toBeVisible();
    // it stands under the game at the front, over nothing
    const [pick, box, games] = await Promise.all(['.pick', '.home-offer', '.library'].map(async s => (await page.locator(s).boundingBox())!));
    expect(box.y).toBeGreaterThanOrEqual(pick.y + pick.height);
    expect(box.y + box.height).toBeLessThanOrEqual(games.y);
    await card.getByRole('button', { name: '不用了' }).click();
    await expect(card).toHaveCount(0);
    await page.reload();
    await expect(page.locator('.library')).toBeVisible();
    await expect(card).toHaveCount(0);
  });

  test('nobody is asked on the day they first come', async ({ page }) => {
    await played(page, '');
    await page.goto('/');
    await expect(page.locator('.library')).toBeVisible();
    await expect(page.locator('.home-offer')).toHaveCount(0);
    // (tomorrow they are)
    await page.clock.setFixedTime(new Date('2026-11-02T19:00:00Z'));
    await page.reload();
    await expect(page.locator('.home-offer')).toBeVisible();
  });

  test('the three taps are written out, each with its button', async ({ page }) => {
    await me(page);
    await page.getByRole('button', { name: /放到桌面/ }).click();
    const steps = page.locator('.install-steps li');
    await expect(steps).toHaveText(['点地址栏左边的 ，再点 「共享」', '往下滑，点 「添加到主屏幕」', '打开「作为网页 App 打开」，点「添加」']);
    await expect(page.locator('.install-glyph svg')).toHaveCount(3);
    const found = await new AxeBuilder({ page }).include('dialog[open]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(found.violations.map(v => v.id)).toEqual([]);
    // the phone's back button closes it
    await page.goBack();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe('/me');
  });
});

/** 七八九 on a phone with nobody's script in it: those aren't told anything (ui/ScreenHints). */
const game = async (page: Page, lang = 'zh') => {
  // (nor counted: with nobody's script in it, it counts itself, lib/track.ts)
  await page.route('**/api/ev', route => route.fulfill({ json: {} }));
  await page.addInitScript(
    ([roster, lang]) => {
      Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
      localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang, players: roster, sound: false }));
    },
    [players, lang] as const,
  );
  await page.goto('/g/superlatives/play');
  await page.locator('.game-body').waitFor();
};

test.describe('画面更大, in a game on an iPhone', () => {
  test.use({ userAgent: IPHONE });

  test('said once, in a line that is nobody else\'s place, and nobody is asked to turn the phone', async ({ page }) => {
    await game(page);
    const line = page.locator('.ui-hint-line');
    await expect(line).toHaveText(/藏起工具栏，画面更大/);
    // under the bar, over none of the game's buttons
    const [bar, box, foot] = await Promise.all(['.ui-game-header', '.ui-hint-line', '.game-foot'].map(async s => (await page.locator(s).boundingBox())!));
    expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
    expect(box.y + box.height).toBeLessThan(foot.y);
    await expect(page.getByText('横过来')).toHaveCount(0);
    await line.getByRole('button', { name: '怎么藏' }).click();
    await expect(page.locator('dialog[open]')).toBeVisible();
    // told: not again on this visit
    await page.reload();
    await page.locator('.game-body').waitFor();
    await page.waitForTimeout(2500);
    await expect(line).toHaveCount(0);
  });

  test('⋯ has both ways, by the names they have in Safari', async ({ page }) => {
    await game(page);
    await page.locator('.ui-hint-line').getByRole('button', { name: '不用了' }).click();
    await page.locator('.ui-game-menu-trigger').click();
    await page.locator('.ui-game-menu').getByRole('button', { name: '画面更大' }).click();
    const sheet = page.locator('dialog[open]');
    await expect(sheet.getByRole('heading', { level: 3 })).toHaveText(['藏起工具栏', '放到桌面']);
    await expect(sheet.locator('.install-steps li')).toHaveText(['点地址栏左边的 ', '在菜单里点「隐藏工具栏」', '要叫回来，点那条小网址', '点地址栏左边的 ，再点 「共享」', '往下滑，点 「添加到主屏幕」', '打开「作为网页 App 打开」，点「添加」']);
    const found = await new AxeBuilder({ page }).include('dialog[open]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(found.violations.map(v => v.id)).toEqual([]);
    await page.goBack();
    await expect(sheet).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe('/g/superlatives/play');
  });

  for (const lang of ['zh', 'en'])
    test(`every word of it fits the narrowest phone (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await game(page, lang);
      await page.locator('.ui-hint-do').click();
      const sheet = page.locator('dialog[open]');
      await expect(sheet.locator('.bigger-way')).toHaveCount(2);
      const out = await sheet.locator('.bigger-way').evaluateAll(all =>
        all.flatMap(way => {
          const edge = way.getBoundingClientRect().right;
          return [...way.querySelectorAll('h3, p, li, li span')].filter(e => e.getBoundingClientRect().right > edge - 8).map(e => e.textContent);
        }),
      );
      expect(out).toEqual([]);
    });
});

test.describe('an Android', () => {
  test.use({ userAgent: ANDROID });
  test('Chrome puts it there at a tap, and nobody is asked again', async ({ page }) => {
    await played(page, 'Sat Oct 31 2026');
    await page.addInitScript(() =>
      window.addEventListener('load', () => {
        const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: () => Promise.resolve({ outcome: 'accepted' }) });
        window.dispatchEvent(offer);
      }),
    );
    await page.goto('/');
    await page.locator('.home-offer').getByRole('button', { name: '放上去' }).click();
    const sheet = page.locator('dialog[open]');
    await expect(sheet.locator('.install-steps')).toHaveCount(0);
    await sheet.getByRole('button', { name: '放上去' }).click();
    await expect(sheet.locator('.install-why')).toHaveText('放好了，去桌面看看。');
    await page.keyboard.press('Escape');
    await expect(page.locator('.home-offer')).toHaveCount(0);
  });
});

test.describe('WeChat', () => {
  test.use({ userAgent: WECHAT });
  test('in a game nothing comes by itself, and ⋯ says how to get out to Safari', async ({ page }) => {
    await game(page);
    await page.waitForTimeout(2500);
    await expect(page.locator('.ui-hint-line')).toHaveCount(0);
    await page.locator('.ui-game-menu-trigger').click();
    await page.locator('.ui-game-menu').getByRole('button', { name: '画面更大' }).click();
    const sheet = page.locator('dialog[open]');
    await expect(sheet.getByRole('heading', { level: 3 })).toHaveText(['先换到 Safari']);
    await expect(sheet.locator('.install-steps li')).toHaveText(['点右上角的 ', '选「在 Safari 中打开」', '到那边再点一次「画面更大」']);
    await expect(sheet.getByRole('button', { name: '复制网址' })).toBeVisible();
  });

  test('the home page keeps quiet, and 我的 says how to get out to Safari', async ({ page }) => {
    await played(page, 'Sat Oct 31 2026');
    await page.goto('/');
    await expect(page.locator('.library')).toBeVisible();
    await expect(page.locator('.home-offer')).toHaveCount(0);
    await me(page);
    await page.getByRole('button', { name: /放到桌面/ }).click();
    await expect(page.locator('.install-steps li')).toHaveCount(3);
    await expect(page.getByRole('button', { name: '复制网址' })).toBeVisible();
  });
});

import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

/* The site on a phone's home screen: who is offered it, and what each browser is told (src/lib/install.ts, home/back.ts). */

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
    // it stands under tonight's people, over nothing
    const [crew, box, games] = await Promise.all(['.crew', '.home-offer', '.library'].map(async s => (await page.locator(s).boundingBox())!));
    expect(box.y).toBeGreaterThanOrEqual(crew.y + crew.height);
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

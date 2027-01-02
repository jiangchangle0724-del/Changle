import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/**
 * The built site put up at an address that isn't its own (src/lib/address.ts): whoever opens it there ends up on the real
 * site, on the same page. (Which addresses are its own: tests/address.test.ts.)
 */
const drawn = '#root > :not(#shell, script)';
/** the built site, answering at `origin` as well */
const putUpAt = (page: Page, origin: string, base: string) =>
  page.route(`${origin}/**`, async route => {
    const { pathname, search } = new URL(route.request().url());
    await route.fulfill({ response: await route.fetch({ url: base + pathname + search }) });
  });

test('a copy leads to the same page of the real site, and draws nothing', async ({ page, baseURL }) => {
  await putUpAt(page, 'https://copy.example', baseURL!);
  // (slow to answer, so there is time to draw)
  await page.route('https://changle.ca/**', async route => {
    await new Promise(done => setTimeout(done, 1500));
    await route.fulfill({ contentType: 'text/html', body: '<title>the real one</title>' });
  });
  let seen = 0;
  await page.exposeFunction('drew', () => { seen++; });
  await page.addInitScript(part => {
    const look = new MutationObserver(() => {
      if (!document.querySelector(part)) return;
      look.disconnect();
      (window as unknown as { drew(): void }).drew();
    });
    look.observe(document, { childList: true, subtree: true });
  }, drawn);
  await page.goto('https://copy.example/g/dj-booth?from=xhs#rules', { waitUntil: 'commit' });
  await expect(page).toHaveTitle('the real one', { timeout: 20_000 });
  expect(page.url()).toBe('https://changle.ca/g/dj-booth?from=xhs&copy=copy.example#rules');
  expect(seen).toBe(0);
});

test('brought straight back there, it opens instead of going round in circles', async ({ page, baseURL }) => {
  await putUpAt(page, 'https://proxy.example', baseURL!);
  let left = 0;
  // (by a page of its own: what a redirect leads to is asked for past these routes)
  await page.route('https://changle.ca/**', route => {
    left++;
    return route.fulfill({ contentType: 'text/html', body: '<script>location.replace("https://proxy.example/g/dj-booth")</script>' });
  });
  await page.goto('https://proxy.example/g/dj-booth', { waitUntil: 'commit' });
  await expect(page.locator(drawn).first()).toBeAttached({ timeout: 20_000 });
  expect(new URL(page.url()).hostname).toBe('proxy.example');
  expect(left).toBe(1);
});

test("through Google's translator it opens where it is", async ({ page, baseURL }) => {
  await putUpAt(page, 'https://changle-ca.translate.goog', baseURL!);
  await page.goto('https://changle-ca.translate.goog/g/dj-booth?_x_tr_sl=zh-CN&_x_tr_tl=ja', { waitUntil: 'commit' });
  await expect(page.locator(drawn).first()).toBeAttached({ timeout: 20_000 });
  expect(new URL(page.url()).hostname).toBe('changle-ca.translate.goog');
});

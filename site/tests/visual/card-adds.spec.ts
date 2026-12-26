import { expect, test, type Page } from '@playwright/test';

/* 「登录，加 X 好友」 on a friend's card means it (src/account/UserPage.tsx): once they are in, by whatever way, the request goes by itself, once. */

const ANN = { id: 'uannannannann', name: '小安', av: 0, ac: 3 };
const SELF = { id: 'ubenbenbenben', name: '阿本', av: 0, ac: 5, email: 'ben@example.test', city: '', bio: '', gender: 'male', phone: '', handle: 'BEN234', face: 'none', since: 1793480000000, notes: true, invite: 'BEN234' };

/** The page as Cloudflare sends it, and a server that remembers whom they asked. */
async function server(page: Page) {
  const asked: string[] = [];
  await page.route(/rooms\.changle\.ca/, route => {
    const { pathname } = new URL(route.request().url());
    const headers = { 'Access-Control-Allow-Origin': 'http://127.0.0.1:4173', 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (route.request().method() === 'POST' && pathname.startsWith('/api/friends/')) asked.push(pathname.slice('/api/friends/'.length));
    const stats = { games: 0, wins: 0, favorite: null, byGame: [], badges: [] };
    const json = pathname.startsWith('/api/hello/') ? { user: ANN }
      : pathname.startsWith('/api/users/') ? { user: { ...ANN, city: '', bio: '', gender: '' }, relation: asked.length ? 'sent' : 'none', stats, recent: [] }
      : pathname === '/api/me' ? { user: SELF }
      : pathname === '/api/friends' ? { friends: [], incoming: [], outgoing: [], blocked: [] }
      : {};
    return route.fulfill({ json, headers });
  });
  return asked;
}
/** Signed in, as the page finds it when Google (or the mail's code) has brought them back. */
const signedIn = (page: Page) => page.evaluate(me => {
  localStorage.setItem('changle.session', 'a-made-up-session');
  localStorage.setItem('changle.me', JSON.stringify(me));
}, SELF);

test.use({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true, locale: 'zh-CN', serviceWorkers: 'block' });

test("a friend's card, signed out: sign in to add them, and they are asked without another tap", async ({ page }) => {
  const asked = await server(page);
  await page.goto(`/u/${ANN.id}?from=friend`);
  await page.getByRole('button', { name: '登录，加 小安 好友' }).tap();
  await expect(page.locator('#si-email')).toBeVisible();
  expect(asked).toEqual([]);
  await signedIn(page);
  await page.reload();
  await expect(page.getByRole('button', { name: '已发送，点这里撤回' })).toBeVisible();
  expect(asked).toEqual([ANN.id]);
  // looked at again: nobody is asked twice
  await page.reload();
  await expect(page.getByRole('button', { name: '已发送，点这里撤回' })).toBeVisible();
  expect(asked).toEqual([ANN.id]);
});

test('somebody else\'s page, signed in and only looked at: nobody is asked', async ({ page }) => {
  const asked = await server(page);
  await page.goto('/privacy');
  await signedIn(page);
  await page.goto(`/u/${ANN.id}?from=friend`);
  await expect(page.getByRole('button', { name: '加好友' })).toBeVisible();
  await page.waitForTimeout(600);
  expect(asked).toEqual([]);
});

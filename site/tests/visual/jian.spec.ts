import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/* /tools/jian (src/tools/Jian.tsx): where jian.changle.ca sends a member once the free ones from Claude are used up
   there. They are taken back with a code, with nothing to press; anyone else reads who goes on, and has the way back. */

const JIAN = 'https://jian.changle.ca';
const nonce = 'n'.repeat(43);
const code = 'c'.repeat(43);
const ann = { id: 'uannannannan', name: 'Ann', av: 1, ac: 1, handle: '', bio: '', city: '', gender: '', perks: [] };

/** 见山's address, and the accounts service with this account signed in (null: nobody is), which answers after `when`. What was asked for a code comes back. */
async function open(page: Page, me: object | null, answer: { status?: number; json: unknown } = { json: { code } }, when?: Promise<void>) {
  const asked: unknown[] = [];
  await page.route(`${JIAN}/**`, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>jian</title>' }));
  const cors = { 'Access-Control-Allow-Origin': '*' };
  await page.route('**/api/handoff', async route => {
    asked.push(route.request().postDataJSON());
    await when;
    return route.fulfill({ status: answer.status ?? 200, headers: cors, json: answer.json });
  });
  if (me) {
    await page.route('**/api/me', route => route.fulfill({ headers: cors, json: { user: me } }));
    await page.addInitScript(user => {
      if (location.hostname === 'jian.changle.ca') return;
      localStorage.setItem('changle.session', 's'.repeat(40));
      localStorage.setItem('changle.kept', String(Date.now()));
      localStorage.setItem('changle.me', JSON.stringify(user));
    }, me);
  }
  await page.goto(`/tools/jian?handoff=${nonce}`);
  return asked;
}

test('a member is taken back to 见山 with a code, with nothing to press', async ({ page }) => {
  const asked = await open(page, { ...ann, member: { until: null } });
  await expect(page).toHaveURL(`${JIAN}/#h=${code}`);
  expect(asked).toEqual([{ aud: 'jian', nonce }]);
});

test("the owner is, too; without a nonce the page only leads to 见山", async ({ page }) => {
  await open(page, { ...ann, owner: true });
  await expect(page).toHaveURL(`${JIAN}/#h=${code}`);
  await page.goto('/tools/jian');
  await expect(page).toHaveURL(`${JIAN}/`);
});

test('anyone else reads that members go on, and goes back to their mountain', async ({ page }) => {
  const asked = await open(page, ann);
  await expect(page.getByRole('heading', { name: '会员接着写，不限次' })).toBeVisible();
  await expect(page.getByRole('link', { name: '看看会员' })).toHaveAttribute('href', '/member');
  await expect(page.getByRole('button', { name: '我是会员，登录' })).toHaveCount(0);
  await page.getByRole('link', { name: '回到我的山' }).click();
  await expect(page).toHaveURL(`${JIAN}/`);
  expect(asked).toEqual([]);
});

test('nobody signed in: a member can sign in there; no code is asked for until then', async ({ page }) => {
  const asked = await open(page, null);
  await page.getByRole('button', { name: '我是会员，登录' }).click();
  await expect(page.locator('dialog[open], .sheet').first()).toBeVisible();
  expect(asked).toEqual([]);
});

test('大厅 pressed while the code is on its way: it takes nobody anywhere any more', async ({ page }) => {
  let give = () => {};
  // (without a picture: the front page would ask for it)
  const asked = await open(page, { ...ann, av: 0, ac: 0, member: { until: null } }, undefined, new Promise(resolve => (give = resolve)));
  await expect.poll(() => asked.length).toBe(1);
  await page.getByRole('button', { name: '回大厅' }).click();
  await expect(page).toHaveURL(/\/tools$/);
  const answered = page.waitForResponse('**/api/handoff');
  give();
  await answered;
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/tools$/);
});

test('no code: it says why, and another try goes on', async ({ page }) => {
  await open(page, { ...ann, member: { until: null } }, { status: 429, json: { error: 'slow-down' } });
  await expect(page.getByText('试得太频繁了，过一分钟再试')).toBeVisible();
  await page.route('**/api/handoff', route => route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: { code } }));
  await page.getByRole('button', { name: '再试一次' }).click();
  await expect(page).toHaveURL(`${JIAN}/#h=${code}`);
});

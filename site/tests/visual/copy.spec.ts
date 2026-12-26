import { expect, test, type Page } from '@playwright/test';

/* The owner's edits to the site's words (src/lib/copyPatch.ts, src/account/CopyEditor.tsx) where a sentence is cut in
   pieces for its line breaks (src/home/wish/Clauses.tsx): it is still one text, to find, to change and to put back. */

const LINE = '哪天大家都有空？各点各的，一眼看出来';
const NEW = '约一天，大家都来';
const OWNER = { id: 'uownerownerow', name: '主人', av: 0, ac: 3, email: 'owner@example.test', city: '', bio: '', gender: '', phone: '', handle: 'OWN234', face: 'none', since: 1793480000000, notes: true, invite: 'OWN234', admin: true, owner: true, master: true };
type Edits = { zh: Record<string, string>; en: Record<string, string> };

/** A server that keeps the edits, and knows the made-up owner. */
async function server(page: Page, copy: Edits = { zh: {}, en: {} }) {
  const saved: unknown[] = [];
  await page.route(/rooms\.changle\.ca/, route => {
    const { pathname } = new URL(route.request().url());
    const headers = { 'Access-Control-Allow-Origin': 'http://127.0.0.1:4173', 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (route.request().method() === 'POST' && pathname === '/api/admin/copy') {
      const edit = route.request().postDataJSON() as { lang: 'zh' | 'en'; orig: string; text: string };
      saved.push(edit);
      if (edit.text === edit.orig) delete copy[edit.lang][edit.orig];
      else copy[edit.lang][edit.orig] = edit.text;
      return route.fulfill({ json: { copy }, headers });
    }
    return route.fulfill({ json: pathname === '/api/copy' ? copy : pathname === '/api/me' ? { user: OWNER } : pathname === '/api/status' ? { paused: false } : {}, headers });
  });
  return saved;
}
// (#root: the page's first picture, which goes once the page is there, says it too)
const line = (page: Page) => page.locator('#root .tool-when .ui-tile-line');

test.use({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true, locale: 'zh-CN', serviceWorkers: 'block' });

test('an edit of a sentence in pieces shows whole, and comes and goes with the language', async ({ page }) => {
  await server(page, { zh: { [LINE]: NEW }, en: {} });
  await page.goto('/tools');
  await expect(line(page)).toHaveText(NEW);
  await page.locator('#root .ui-lang').tap();
  await expect(line(page)).toContainText('When is everyone free?');
  await page.locator('#root .ui-lang').tap();
  await expect(line(page)).toHaveText(NEW);
  // (the ones next to it say what they said)
  await expect(page.locator('#root .tool-split .ui-tile-line')).toHaveText('一起出去玩，谁付的都记一笔，最后用最少几笔转账两清');
});

test('the owner presses long on it: the whole sentence is there to change, and to put back', async ({ page }) => {
  const saved = await server(page);
  await page.goto('/privacy');
  await page.evaluate(me => {
    localStorage.setItem('changle.session', 'a-made-up-session');
    localStorage.setItem('changle.me', JSON.stringify(me));
  }, OWNER);
  await page.goto('/tools');
  await expect(line(page)).toHaveText(LINE);
  const field = page.getByRole('textbox', { name: '新的字' });
  /** a finger that stays on the last characters of it */
  const press = async () => {
    // (the editor comes a moment after the page)
    await expect(async () => {
      const box = (await line(page).boundingBox())!;
      const at = { bubbles: true, composed: true, isPrimary: true, button: 0, pointerId: 1, pointerType: 'touch', clientX: box.x + 20, clientY: box.y + box.height - 8 };
      await line(page).dispatchEvent('pointerdown', at);
      await expect(field).toBeVisible({ timeout: 1200 });
    }).toPass();
    // (lifted: the click that would come of it is nobody's, CopyEditor's swallowClick)
    await line(page).dispatchEvent('pointerup', { bubbles: true, isPrimary: true, pointerId: 1, pointerType: 'touch' });
    await page.waitForTimeout(500);
  };
  await press();
  await expect(field).toHaveValue(LINE);
  await field.fill(NEW);
  await page.getByRole('button', { name: '保存' }).tap();
  await expect(line(page)).toHaveText(NEW);
  await press();
  await expect(field).toHaveValue(NEW);
  await expect(page.locator('.copyedit-was')).toContainText(LINE);
  await page.getByRole('button', { name: '恢复原文' }).tap();
  await expect(line(page)).toHaveText(LINE);
  expect(saved).toEqual([{ lang: 'zh', orig: LINE, text: NEW }, { lang: 'zh', orig: LINE, text: LINE }]);
});

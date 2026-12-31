import type { Page } from '@playwright/test';
import { GUEST_DARES, type Guest } from '../../src/data/truthGuests';
import { deckSizes } from '../../src/data/truthFestive';
import { expect, NOW, players, test } from './fixtures';

/*
 * 真心话大冒险, 串场 (src/games/guest/): a card brings a piece of another game over the table, and the card is there again after it. 一起跳's
 * page (changle.ca/party/bit) isn't on this server: a stand-in says what it says, and remembers what it was asked.
 */
const PAGE = `<!doctype html><title>stand-in</title><script>
  window.asked = [];
  const tell = (is) => parent.postMessage({ bit: is, song: '' }, location.origin);
  window.partyBit = {
    start: (o) => { asked.push({ what: 'start', inTap: navigator.userActivation.isActive, people: o.people }); tell('on'); },
    skip: () => { asked.push({ what: 'skip' }); tell('dance'); },
    stop: () => tell('gone'),
  };
  tell('here');
</script>`;
type Asked = { what: string; inTap?: boolean; people?: { name: string; color: string }[] };

/** The game as this phone kept it, with this dare on the table: Ann is up. Null: the bottle is there to be spun. */
async function table(page: Page, guest: Guest | null, heat = 1) {
  const prompt = guest && GUEST_DARES.find(c => c.heat === heat && !c.season && JSON.stringify(c.guest) === JSON.stringify(guest));
  const kept = {
    v: 1, at: NOW, table: players.map(p => `${p.id}:${p.name}`).join('|'),
    data: { heat, phase: prompt ? 'card' : 'spin', kind: 'dare', prompt, chosen: 1, last: 'p1', picked: { p1: 1 }, swapped: [], ownLeft: [], piles: { dare1: [1, 2, 3] }, sizes: deckSizes(), tally: {}, been: [] },
  };
  await page.addInitScript(([people, game]) => {
    localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', sound: false, music: false, players: people }));
    localStorage.setItem('changle.game.truth', game as string);
  }, [players, JSON.stringify(kept)] as const);
  await page.route('**/party/bit?*', route => route.fulfill({ contentType: 'text/html', body: PAGE }));
  await page.goto('/g/truth-or-dare/play');
  await page.getByRole('button', { name: '继续这局' }).click();
  await expect(page.locator('.td')).toBeVisible();
}
const stage = (page: Page) => page.locator('.tg-stage');
const dance = async (page: Page) => (await page.locator('.tg-frame').elementHandle())!.contentFrame();
const asked = async (page: Page) => (await dance(page))!.evaluate(() => (window as unknown as { asked: Asked[] }).asked);
/** the page in the frame says how far it is */
const says = async (page: Page, bit: string) => (await dance(page))!.evaluate(is => parent.postMessage({ bit: is, song: '' }, location.origin), bit);
/** (for 0.4 s after a change a tap does nothing: the second one of a double tap) */
const settled = (page: Page) => page.waitForTimeout(550);
const there = (page: Page) => expect.poll(async () => (await dance(page))?.evaluate(() => 'partyBit' in window)).toBe(true);

test('Gangnam Style comes over the table in the tap, and the card is back after it', async ({ page }) => {
  await table(page, { game: 'dance', song: 'song-gangnam-style' });
  await expect(page.locator('.td-face[data-guest="dance"] .td-guest-name')).toHaveText(/江南\sStyle/);
  await there(page);
  await expect(stage(page)).toBeHidden();
  await page.getByRole('button', { name: '开始跳' }).click();
  await expect(stage(page)).toBeVisible();
  const [first] = await asked(page);
  // (an iPhone lets the song out only when it begins inside the tap itself)
  expect(first).toMatchObject({ what: 'start', inTap: true });
  expect(first.people!.map(p => p.name), 'whoever is up comes on first').toEqual(['Ann', '小明', 'Ben', '小雨', 'Cathy']);
  expect(first.people!.every(p => /^#[0-9a-f]{6}$/i.test(p.color))).toBe(true);
  expect(page.locator('.tg-frame'), 'no names in its address').not.toHaveAttribute('src', /Ann/);
  await says(page, 'dance');
  await says(page, 'over');
  await expect(stage(page)).toBeHidden();
  await expect(page.locator('.td-guest-foot')).toContainText('跳完了');
  // once more, with a page that hasn't been used; and the phone's own back stops it without leaving the game
  await there(page);
  await settled(page);
  await page.getByRole('button', { name: '再来一遍' }).click();
  await expect(stage(page)).toBeVisible();
  expect((await asked(page)).map(a => a.what)).toEqual(['start']);
  await page.waitForTimeout(600);
  await page.goBack();
  await expect(stage(page)).toBeHidden();
  await expect(page).toHaveURL(/\/g\/truth-or-dare\/play$/);
  await settled(page);
  await page.getByRole('button', { name: '做到了' }).click();
  await expect(page.locator('.td[data-phase="spin"]')).toBeVisible();
  await expect(page.locator('.tg-stage')).toHaveCount(0);
});

test('a page that never comes says so, and there is a way on', async ({ page }) => {
  await table(page, { game: 'dance', song: 'song-macarena' });
  // (this server's own page is what comes for an address it doesn't have)
  await page.route('**/party/bit?*', route => route.fulfill({ status: 404, contentType: 'text/html', body: 'nothing here' }));
  await page.locator('.td-swap', { hasText: '换一张' }).waitFor();
  await page.reload();
  await page.getByRole('button', { name: '继续这局' }).click();
  await page.getByRole('button', { name: '开始跳' }).click();
  await expect(stage(page)).toContainText('马上上场');
  await expect(stage(page)).toContainText('没加载出来', { timeout: 20_000 });
  await page.route('**/party/bit?*', route => route.fulfill({ contentType: 'text/html', body: PAGE }));
  await page.getByRole('button', { name: '再试一次' }).click();
  // it begins by itself as soon as it is there
  await expect.poll(async () => (await asked(page).catch(() => [])).length).toBe(1);
  await says(page, 'gone');
  await expect(stage(page)).toBeHidden();
  await expect(page.getByRole('button', { name: '做到了' })).toBeVisible();
});

test('全桌来一段: any time between two spins, and the bottle goes on', async ({ page }) => {
  await table(page, null);
  await page.locator('.td-setup').click();
  await page.getByRole('button', { name: /全桌来一段/ }).click();
  const go = page.getByRole('dialog').getByRole('button', { name: /先挑一个|开始跳|放音乐/ });
  await expect(go).toBeDisabled();
  await expect(page.locator('.tg-tile').first()).toContainText('PSY');
  // New Year's songs on New Year's nights
  await expect(page.locator('.tg-tile', { hasText: '恭喜发财' })).toHaveCount(0);
  await page.locator('.tg-tile', { hasText: '科目三' }).click();
  await there(page);
  await go.click();
  await expect(stage(page)).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.waitForTimeout(700);
  await expect(stage(page), 'the sheets it was started from close without it').toBeVisible();
  expect((await asked(page))[0]).toMatchObject({ what: 'start', inTap: true });
  await says(page, 'over');
  await expect(stage(page)).toBeHidden();
  await expect(page.getByRole('button', { name: 'Ann 来转' })).toBeEnabled();
});

test('顶住了: a glass on their forehead, and the card says how it went', async ({ page }) => {
  await table(page, { game: 'topoff' });
  await page.getByRole('button', { name: '顶上去' }).click();
  // (no motion sensor here: the others say when it lies still, when they're there, and how much is left)
  await page.getByRole('button', { name: '放稳了' }).click();
  await expect(page.locator('.tio-carry[data-stage="run"]')).toContainText('站起来，转一圈', { timeout: 8000 });
  await page.getByRole('button', { name: '到了' }).click();
  await page.getByRole('button', { name: '一半' }).click();
  await expect(page.locator('.tg-verdict')).toContainText('还剩 150 ml', { timeout: 8000 });
  await expect(page.locator('.td-guest-foot')).toContainText('没洒光', { timeout: 8000 });
  await settled(page);
  await page.getByRole('button', { name: '做到了' }).click();
  await expect(page.locator('.td[data-phase="spin"]')).toBeVisible();
});

test('憋住别笑 without a camera: somebody watches, and taps', async ({ page }) => {
  await table(page, { game: 'crack' });
  await page.getByRole('button', { name: '开始憋' }).click();
  await page.getByRole('button', { name: '不用摄像头' }).click();
  await page.getByRole('button', { name: '开始', exact: true }).click();
  await page.getByRole('button', { name: 'Ann 笑了' }).click();
  await expect(page.locator('.tg-verdict')).toContainText('笑了');
  await page.locator('.tg-verdict').click();
  await expect(page.locator('.td-guest-foot')).toContainText('笑了！认罚');
  await expect(page.getByRole('button', { name: '放弃，认罚' })).toBeVisible();
});

test('木头人: the club with everybody in it, and out of it again', async ({ page }) => {
  await table(page, { game: 'freeze' });
  await page.getByRole('button', { name: '放音乐' }).click();
  await expect(page.locator('.tg-club')).toContainText('跳！音乐一停就别动', { timeout: 10_000 });
  await expect(page.locator('.tg-stops li')).toHaveCount(3);
  await page.getByRole('button', { name: '不玩了' }).click();
  await expect(page.locator('.tg-club')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '做到了' })).toBeVisible();
});

import { GAMES } from '../../src/games/registry';
import { FRAMES } from '../../src/games/rules/frames';
import { expect, players, test } from './fixtures';

const allAges = [
  'crack', 'dance', 'dj', 'drama', 'draw', 'euchre', 'freeze', 'hangon', 'hide', 'limbo',
  'passphrase', 'postit', 'prompts', 'saynext', 'shot', 'spill', 'straightface', 'strike', 'superlatives', 'topoff', 'trip', 'tune', 'undercover',
];
const board = GAMES.filter(g => g.ready && !g.hidden);
// (我从来没有 is a drinking game with an edition for the family: it's there, in another colour)
const familyBoard = board.filter(g => g.category !== 'drink' || g.family);

test('the all-ages badge is an explicit list, separate from the drinking filter', () => {
  expect(GAMES.filter(g => g.family).map(g => g.id).sort()).toEqual(allAges);
  expect(board.filter(g => g.category === 'drink').map(g => g.id).sort())
    .toEqual(['dice', 'king', 'prompts', 'rogue', 'truth', 'wheel']);
});

for (const lang of ['zh', 'en'] as const) {
  test(`Family mode on the board and through game links (${lang})`, async ({ page }) => {
    const zh = lang === 'zh';
    const chip = page.locator('.party').getByRole('button', { name: zh ? /全家模式/ : /Family/ });
    const filters = page.locator('.filters');
    const titles = page.locator('.board .ui-tile-title > span');
    const badge = page.getByText(zh ? '全家可玩' : 'All ages', { exact: true });
    const marked = page.locator('.board-cell').filter({ has: badge });
    // Start with an older phone's settings. Don't replace a choice on the next navigation.
    await page.addInitScript(settings => {
      const key = 'lazysusan.settings.v1';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(settings));
    }, { lang, players, sound: false });
    await page.goto('/');
    await expect(chip).toHaveAttribute('aria-pressed', 'false');
    await expect(titles).toHaveText(board.map(g => g.name[lang]));
    await expect(badge).toHaveCount(0);
    await filters.getByRole('button', { name: zh ? '喝酒局' : 'Drinking', exact: true }).click();
    await expect(titles).toHaveCount(6);
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await expect(titles).toHaveText(familyBoard.map(g => g.name[lang]));
    await expect(marked.locator('.ui-tile-title > span'))
      .toHaveText(familyBoard.filter(g => allAges.includes(g.id)).map(g => g.name[lang]));
    await expect(page.locator('.susan-dish[data-front]')).toBeVisible();
    await expect(page.locator('.party .ui-category-drink')).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    await expect.soft(page).toHaveScreenshot(`home-family-${lang}.png`);
    await filters.getByRole('button', { name: zh ? '线上' : 'Online', exact: true }).click();
    await expect(titles).toHaveText(familyBoard.filter(g => g.category === 'online').map(g => g.name[lang]));

    await page.goto('/g/draw-and-guess');
    // the third rule frame's penalty version: words and a picture without a drink
    await expect(page.locator('.rule-strip ol li')).toHaveText(FRAMES.draw!.map(f => (f.custom ?? f).say[lang]));
    await page.goto('/g/truth-or-dare/play');
    // how spicy has keys of its own over the table; a family has none, and the line above the button says mild
    const heats = page.getByRole('group', { name: zh ? '尺度' : 'Level' }).getByRole('button');
    await expect(page.locator('.game-setup-says')).toContainText(zh ? '温和' : 'Mild');
    await page.locator('.game-setup').click();
    await expect(page.locator('.game-setup-body')).toBeVisible();
    await expect(heats).toHaveCount(0);
    await page.goto('/');
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await chip.click();
    await expect(titles).toHaveText(board.map(g => g.name[lang]));
    await expect(badge).toHaveCount(0);
    await page.goto('/g/draw-and-guess');
    await expect(page.locator('.rule-strip ol li')).toHaveText(FRAMES.draw!.map(f => f.say[lang]));
    await page.goto('/g/truth-or-dare/play');
    await expect(heats).toHaveCount(3);
  });
}

test('settings and board share one switch without overwriting a typed penalty', async ({ page }) => {
  const settings = page.getByRole('dialog');
  const field = settings.getByRole('textbox');
  const switchButton = settings.getByRole('button', { name: /全家模式/ });
  const penalty = (name: string) => settings.getByRole('button', { name, exact: true });
  await page.goto('/settings');
  // a penalty to pick from first; words of their own are a tap away
  await expect(field).toHaveCount(0);
  await expect(penalty('喝酒')).toHaveAttribute('aria-pressed', 'true');
  await penalty('唱一句').click();
  await expect(penalty('唱一句')).toHaveAttribute('aria-pressed', 'true');
  await penalty('自己写').click();
  await field.fill('学猫叫');
  await switchButton.click();
  await expect(switchButton).toHaveAttribute('aria-pressed', 'true');
  await expect(field).toHaveValue('学猫叫');
  await field.clear();
  // (still writing: the field stays, and nobody drinks for a penalty now)
  await expect(field).toBeVisible();
  await expect(penalty('表演一个小节目')).toBeVisible();
  await expect(penalty('喝酒')).toHaveCount(0);
  await settings.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(penalty('Do a little performance')).toBeVisible();
  await settings.getByRole('button', { name: '中', exact: true }).click();
  await field.fill('学猫叫');
  await page.goto('/');
  await page.reload();
  const chip = page.getByRole('button', { name: /全家模式/ });
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await chip.click();
  await page.goto('/settings');
  await expect(switchButton).toHaveAttribute('aria-pressed', 'false');
  await expect(field).toHaveValue('学猫叫');
});

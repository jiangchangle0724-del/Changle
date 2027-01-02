import type { Page } from '@playwright/test';
import { CASES as EN } from '../../src/party/passphrase/cases.en';
import { CASES as ZH } from '../../src/party/passphrase/cases.zh';
import { readCases, type Case } from '../../src/party/passphrase/solo';
import { expect, test } from './fixtures';

/**
 * 接头暗号 for one, 今晚的案子: from the dark building to how it went, on the smallest phones in both languages. As at a table,
 * the windows stay where they are and everything there is to press is in view; headquarters' telegrams are the ones of this
 * case; and what somebody sends a friend leads to the same case, with how it went for them.
 */
const all = { zh: readCases(ZH, 'zh'), en: readCases(EN, 'en') };
const phones = [
  { width: 390, height: 664, lang: 'zh' },
  { width: 375, height: 553, lang: 'zh' },
  { width: 320, height: 568, lang: 'en' },
  { width: 844, height: 390, lang: 'en' },
] as const;
const settings = (page: Page, lang: string) => page.addInitScript(lang => localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang, sound: false, music: false, customPenalty: '', players: [] })), lang);
const cards = (page: Page) => page.locator('.psp-card').evaluateAll(all => all.map(c => { const r = c.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height].map(Math.round).join(' '); }));
const inView = (page: Page) => page.evaluate(() => {
  const foot = document.querySelector('.game-foot')?.getBoundingClientRect();
  const under = foot && foot.width > innerWidth * 0.9 ? foot.top : innerHeight;
  const off = [...document.querySelectorAll('.psp-card, .psp-says > *, .psp-does > *:not(.psp-past)')].filter(e => { const r = e.getBoundingClientRect(); return r.top < 0 || r.bottom > under + 1 || r.left < 0 || r.right > innerWidth; }).map(e => e.textContent);
  const keys = [...document.querySelectorAll('.game-actions button')].filter(e => { const r = e.getBoundingClientRect(); return r.bottom > innerHeight || r.right > innerWidth || e.scrollWidth > e.clientWidth; }).map(e => e.textContent);
  const root = document.documentElement;
  return [...off, ...keys, ...(root.scrollHeight > innerHeight + 1 ? [`${root.scrollHeight} high`] : []), ...(root.scrollWidth > innerWidth ? [`${root.scrollWidth} wide`] : [])];
});
/** What is on the tape, once all of it is. */
const wired = (page: Page) => page.locator('.psp-clue').evaluate(e => [[...e.querySelectorAll('strong > i')].map(i => i.textContent).join(''), e.querySelector('b')!.textContent].join(' '));
const begins = async (page: Page, c: Case, k: number) => {
  await expect(page.locator('.psp-clue')).toBeVisible({ timeout: 9000 });
  await expect.poll(() => wired(page), { timeout: 9000 }).toBe(`${c.wires[k].word} ${c.wires[k].means.length}`);
};
const knock = async (page: Page, i: number) => {
  await page.locator('.psp-card').nth(i).click();
  await page.locator('.psp-go').click();
  await expect(page.locator('.psp-card').nth(i)).toHaveAttribute('data-up', '', { timeout: 5000 });
};

for (const { width, height, lang } of phones) {
  test(`for one, ${width} by ${height}, ${lang}: no window moves, and everything to press is in view`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height });
    await settings(page, lang);
    // (the sixth, as a friend sends it)
    const c = all[lang][5];
    await page.goto(`/g/passphrase/play?c=solo_${lang === 'zh' ? 'z' : 'e'}6-1-5`);
    await expect(page.locator('.psp-title[data-stays]')).toBeVisible();
    await expect(page.locator('.psp-card .psp-word')).toHaveText(c.words);
    await expect(page.locator('.psp-says')).toContainText(lang === 'zh' ? '朋友' : 'friend');
    const first = await cards(page);
    const still = async (when: string) => {
      expect(await cards(page), when).toEqual(first);
      expect(await inView(page), when).toEqual([]);
    };
    await still('before it begins');
    await page.locator('.game-actions .btn-primary').click();
    await begins(page, c, 0);
    await still('the first telegram');
    await page.locator('.psp-card').nth(c.wires[0].means[0]).click();
    await still('a window is meant');
    await page.locator('.psp-go').click();
    await still('somebody knocks');
    await expect(page.locator('.psp-side[data-team="red"] b')).toHaveText('8', { timeout: 9000 });
    await still('one is out');
    await knock(page, c.key.indexOf('civil'));
    await expect(page.locator('.psp-clue')).toHaveCount(0);
    await still('a neighbour');
    await begins(page, c, 1);
    await expect(page.locator('.psp-side[data-team="blue"] b')).toHaveText('7');
    await still('the second telegram');
    // (one that is left in the middle is there again)
    await page.reload();
    await begins(page, c, 1);
    await still('after a reload');
    await knock(page, c.key.indexOf('killer'));
    await expect(page.locator('.psp-case h2')).toBeVisible({ timeout: 9000 });
    expect(await cards(page), 'the end').toEqual(first);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('changle.passphrase.solo')!).done)).toEqual({ [`${lang === 'zh' ? 'z' : 'e'}6`]: `${lang === 'zh' ? 'z' : 'e'}6-k1-2` });
  });
}

test('for one: a whole case, and what a friend gets', async ({ page }) => {
  test.setTimeout(90_000);
  await settings(page, 'zh');
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (s: string) => void Object.assign(window, { copied: s }) } });
  });
  await page.goto('/g/passphrase');
  await page.locator('.mode-btn', { hasText: '今晚的案子' }).click();
  await expect(page).toHaveURL(/\/g\/passphrase\/play\?c=solo$/);
  await expect(page.locator('.psp-title[data-stays]')).toBeVisible();
  const words = await page.locator('.psp-card .psp-word').allTextContents();
  const c = all.zh.find(x => x.words.join() === words.join())!;
  await page.locator('.game-actions .btn-primary').click();
  for (let k = 0; k < c.wires.length; k++) {
    await begins(page, c, k);
    for (const i of c.wires[k].means) await knock(page, i);
  }
  await expect(page.locator('.psp-case h2')).toHaveText('王牌特工', { timeout: 9000 });
  await page.locator('.game-actions .btn-primary').click();
  const sent = await page.waitForFunction(() => (window as unknown as { copied?: string }).copied).then(h => h.jsonValue());
  const code = `z${c.id + 1}-0-${c.wires.length}`;
  expect(sent).toBe([`接头暗号 · 第 ${c.id + 1} 案 · 王牌特工`, ...c.wires.map(w => '🟥'.repeat(w.means.length)), `${c.wires.length} 封电报，一扇没敲错`, `https://changle.ca/case/${code}`].join('\n'));
  // tonight's is done: the page says so, and offers another
  await page.goto('/g/passphrase/play?c=solo');
  await expect(page.locator('.psp-says')).toContainText('王牌特工');
  await page.locator('.game-actions .btn-primary').click();
  await expect(page.locator('.psp-card .psp-word').first()).not.toHaveText(c.words[0]);
  // and the friend, on a phone of their own (public/_redirects leads here)
  await page.goto(`/g/passphrase/play?c=solo_${code}&from=friend`);
  await expect(page.locator('.psp-card .psp-word')).toHaveText(c.words);
  await expect(page.locator('.psp-says')).toContainText(`朋友用了 ${c.wires.length} 封电报`);
});

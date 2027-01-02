import type { Page } from '@playwright/test';
import QRCode from 'qrcode';
import { keyLink } from '../../src/party/passphrase/keycode';
import { FLIP_MS, SEEN_MS } from '../../src/shared/engine/games/passphrase';
import { CALL_MS, GLASS_MS, PICK_MS, type Table, type Team } from '../../src/shared/passphrase/rules';
import type { Action } from '../../src/shared/protocol';
import { expect, players, test } from './fixtures';
import { ME, table } from './party';

/**
 * 接头暗号's windows stay where they are from the first clue to the last one opened, on every phone: until 2026-12-30 they went
 * up and down with every step, by as much as a window, under whoever was about to tap one; and at a table the captain's button
 * was behind the reactions. Everything there is to press is in view, without scrolling. The last window is seen before anything
 * says that the game is over. And the code the captains scan off the phone in the middle of the table opens this very game's
 * key on theirs.
 */
const phones = [
  { width: 390, height: 664, lang: 'zh' }, // an iPhone, Safari's bars up
  { width: 390, height: 844, lang: 'en' },
  { width: 375, height: 553, lang: 'zh' }, // the small one, Safari's bars up
  { width: 320, height: 568, lang: 'en' },
] as const;
const settings = (page: Page, lang: string, names: readonly { id: string; name: string }[]) =>
  page.addInitScript(({ lang, names }) => localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang, sound: false, music: false, customPenalty: '', players: names })), { lang, names });
/** Where each card is on the page. (One that somebody points at stands up a little: only without motion it doesn't.) */
const cards = (page: Page) => page.locator('.psp-card').evaluateAll(all => all.map(c => { const r = c.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height].map(Math.round).join(' '); }));
/** The page is one screen, and nothing to press is off it or under what lies along the bottom. */
const inView = (page: Page) => page.evaluate(() => {
  // (the reactions are away while a line over the game needs their room)
  const over = [...document.querySelectorAll('.react-dock, .game-foot')].map(e => e.getBoundingClientRect()).find(r => r.height)?.top ?? innerHeight;
  const mine = [...document.querySelectorAll('.psp-foot button, .psp-foot input, .psp-card')].filter(e => { const r = e.getBoundingClientRect(); return !e.closest('.psp-past') && (r.top < 0 || r.bottom > over + 1 || r.left < 0 || r.right > innerWidth + 1); }).map(e => e.textContent);
  const foot = [...document.querySelectorAll('.game-actions button')].filter(e => e.getBoundingClientRect().bottom > innerHeight).map(e => e.textContent);
  const root = document.documentElement;
  return [...mine, ...foot, ...(root.scrollHeight > innerHeight + 1 ? [`${root.scrollHeight} high`] : []), ...(root.scrollWidth > innerWidth ? [`${root.scrollWidth} wide`] : [])];
});

/** The game is over, and the page doesn't say so: everybody is still looking at that window. */
const notYet = async (page: Page) => {
  expect(await page.locator('.psp-card[data-up]').count(), 'who is behind the others').toBeLessThan(25);
  await expect(page.locator('.psp-talk:not(.psp-foot)')).toHaveCount(0);
  await expect(page.locator('.has-next')).toHaveCount(0);
};

for (const { width, height, lang } of phones) {
  test(`one phone, ${width} by ${height}, ${lang}: the captains' code is this game's key, and no card moves`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height });
    await settings(page, lang, players);
    await page.goto('/g/passphrase/play');
    await page.locator('.game-actions .btn-primary').click();
    await expect(page.locator('.psp-qr svg')).toBeVisible();
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('changle.game.passphrase')!).data.table as Table);
    const link = keyLink(kept, baseURL);
    const drawn = await QRCode.toString(link, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });
    expect(await page.locator('.psp-qr path').last().getAttribute('d')).toBe(/ d="([^"]+)"[^>]*\/><\/svg>/.exec(drawn)![1]);
    // a captain's own phone
    const own = await context.newPage();
    await own.setViewportSize({ width, height });
    await settings(own, lang, []);
    await own.goto(link);
    await expect(own.locator('.psp-card .psp-word')).toHaveText(kept.words);
    expect(await own.locator('.psp-card').evaluateAll(all => all.map(c => (c as HTMLElement).dataset.owner))).toEqual(kept.key);
    expect(await inView(own)).toEqual([]);
    const theirs = await cards(own);
    await own.locator('.psp-card').first().click();
    await expect(own.locator('.psp-card').first()).toHaveAttribute('aria-pressed', 'true');
    expect(await cards(own)).toEqual(theirs);
    await own.reload();
    await expect(own.locator('.psp-card').first()).toHaveAttribute('aria-pressed', 'true');
    await own.close();
    // the game
    await page.locator('.psp-code .btn-primary').click();
    await expect(page.locator('.psp-qr')).toHaveCount(0);
    await expect(page.locator('.psp-card .psp-word')).toHaveText(kept.words);
    const first = await cards(page);
    const still = async (when: string) => {
      expect(await cards(page), when).toEqual(first);
      expect(await inView(page), when).toEqual([]);
    };
    await still('a clue is due');
    const at = (who: string, n = 0) => kept.key.flatMap((o, i) => (o === who ? [i] : []))[n];
    const [us, them] = kept.first === 'red' ? ['red', 'blue'] : ['blue', 'red'];
    const box = page.locator('.psp-form input');
    await box.fill(kept.words[0]);
    await expect(page.locator('.psp-warn')).toBeVisible();
    await still('that word is on the table');
    await box.fill('ㄅㄆ');
    await page.locator('.game-actions .btn-primary').click();
    await still('they guess');
    const turn = async (i: number) => {
      await page.locator('.psp-card').nth(i).click();
      await still('a card is meant');
      await page.locator('.psp-go').click();
      await expect(page.locator('.psp-card').nth(i)).toHaveAttribute('data-up', '');
    };
    await turn(at(us));
    await still('one of theirs');
    await turn(at(them));
    await still('one of the others');
    await page.locator('.game-actions .btn-primary').click();
    await turn(at('killer'));
    await notYet(page);
    await still('the assassin');
    await expect(page.locator('.psp-talk:not(.psp-foot) h2')).toBeVisible({ timeout: 9000 });
    expect(await cards(page), 'the end').toEqual(first);
  });

  test(`at a table, ${width} by ${height}, ${lang}: no card moves, and nothing lies behind the reactions`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await settings(page, lang, []);
    const at = await table(page, 'PSPS');
    let done = 0;
    /** what this phone asked for happens (tests/visual/party.ts leaves that to the test) */
    const played = async (x: string) => {
      await expect.poll(() => at.asked.slice(done).some(a => a.a === 'g' && a.g.x === x), { message: `this phone says ${x}` }).toBe(true);
      for (const a of at.asked.splice(0)) at.does(ME, a);
      done = 0;
    };
    const g = (pid: string, x: string, more: object = {}) => at.does(pid, { a: 'g', g: { x, ...more } } as Action);
    at.does(ME, { a: 'start', game: 'passphrase' });
    await page.goto('/t/PSPS');
    await expect(page.locator('.stand-lobby')).toBeVisible();
    // the two agents over the teams: whole, side by side (in Safari the blue one was half off the screen)
    if (await page.locator('.psp-pair').isVisible()) {
      const [a, b] = await page.locator('.psp-pair img').evaluateAll(all => all.map(i => { const r = i.getBoundingClientRect(); return [r.left, r.right]; }));
      expect(a[0]).toBeGreaterThan(-30);
      expect(b[1]).toBeLessThan(width + 30);
      expect(Math.abs((a[0] + b[1]) / 2 - width / 2)).toBeLessThan(3);
    }
    // a big screen nobody has tapped yet: the line about it pushes all of this down, and the start is over the reactions again
    const hidden = () => page.locator('.stand-foot > .btn').evaluate(b => Math.max(0, Math.round(b.getBoundingClientRect().bottom - document.querySelector('.react-dock')!.getBoundingClientRect().top)));
    await expect.poll(hidden, { message: 'the start behind the reactions, by so many pixels' }).toBe(0);
    at.big(true, true);
    await expect(page.locator('.is-unheard')).toBeVisible();
    await expect.poll(hidden, { message: 'the same under the line about the big screen' }).toBe(0);
    at.big(false);
    await expect(page.locator('.is-unheard')).toHaveCount(0);
    // this phone is the captain of the team that starts
    g(ME, 'how', { lang });
    const view = () => page.evaluate(() => [...document.querySelectorAll('.psp-card')].map(c => (c as HTMLElement).dataset.owner));
    g(ME, 'team', { team: 'red' });
    g(ME, 'caller');
    g(ME, 'deal');
    await expect(page.locator('.psp-board[data-keyed]')).toBeVisible();
    const first = await cards(page);
    const still = async (when: string) => {
      expect(await cards(page), when).toEqual(first);
      expect(await inView(page), when).toEqual([]);
    };
    if (!(await page.locator('.psp-form').count())) {
      await still('the others start');
      g(ME, 'skip', { step: 0 });
    }
    await expect(page.locator('.psp-form')).toBeVisible();
    await still('this captain is up');
    const key = await view();
    const mine = key.flatMap((o, i) => (o === 'red' ? [i] : []));
    for (const i of mine.slice(0, 3)) await page.locator('.psp-card').nth(i).click();
    await expect(page.locator('.psp-count output')).toHaveText('3');
    await still('three cards in mind');
    await page.locator('.psp-form input').fill('ㄅㄆ');
    await page.locator('.psp-form .btn').click();
    await played('call');
    await expect(page.locator('.psp-foot .psp-clue')).toBeVisible();
    await still('the team guesses');
    await expect(page.locator('body')).not.toContainText(lang === 'zh' ? '其实还有' : 'also meant');
    // a big screen nobody has tapped yet: a line over the game says so, and the windows make room for it (and the reactions, on
    // a phone that hasn't enough for all of it)
    at.big(true, true);
    await expect(page.locator('.is-unheard')).toBeVisible();
    await expect.poll(() => inView(page)).toEqual([]);
    at.big(false);
    await expect(page.locator('.is-unheard')).toHaveCount(0);
    await still('the big screen has gone');
    // the last window is seen before anything says that it was the last
    const killer = key.indexOf('killer');
    for (const p of ['p1', 'p2', 'p3']) g(p, 'vote', { i: killer });
    at.later(FLIP_MS + 5);
    await expect(page.locator('.psp-card').nth(killer)).toHaveAttribute('data-up', '');
    await notYet(page);
    await still('the assassin');
    await expect(page.locator('.psp-talk:not(.psp-foot) h2')).toBeVisible({ timeout: 9000 });
    expect(await cards(page), 'the end').toEqual(first);
  });
}

/**
 * No sand-glass on, and somebody takes their time: whoever waits may turn one over. It comes in the middle of a turn, on
 * everybody's phone, and what it has to say with it: the windows don't move for any of that.
 */
for (const { width, height, lang } of phones)
  test(`somebody has waited long enough, ${width} by ${height}, ${lang}: the sand-glass, and no card moves`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await settings(page, lang, []);
    const at = await table(page, 'PSPG');
    const g = (pid: string, x: string, more: object = {}) => at.does(pid, { a: 'g', g: { x, ...more } } as Action);
    const s = () => at.state() as { callers: Record<Team, string>; teams: Record<string, Team>; table: Table };
    const zh = lang === 'zh';
    at.does(ME, { a: 'start', game: 'passphrase' });
    g(ME, 'how', { lang });
    // (this phone guesses: somebody else is its team's captain)
    const team = s().teams[ME];
    const captain = Object.keys(s().teams).find(p => p !== ME && s().teams[p] === team)!;
    g(captain, 'caller');
    await page.goto('/t/PSPG');
    await expect(page.locator('.stand-lobby')).toBeVisible();
    g(ME, 'deal');
    await expect(page.locator('.psp-foot')).toBeVisible();
    const first = await cards(page);
    const still = async (when: string) => {
      expect(await cards(page), when).toEqual(first);
      expect(await inView(page), when).toEqual([]);
      // (and none of what is said runs out of its line, over what is above or below)
      const high = await page.locator('.psp-says > p, .psp-does > p').evaluateAll(all => all.filter(e => {
        const text = document.createRange();
        text.selectNodeContents(e);
        return text.getBoundingClientRect().height > e.parentElement!.getBoundingClientRect().height + 1;
      }).map(e => e.textContent));
      expect(high, when).toEqual([]);
    };
    const says = page.locator('.psp-says');
    await expect(page.locator('.psp-turn')).toHaveCount(0);
    at.later(CALL_MS - GLASS_MS, true);
    await expect(page.locator('.psp-turn')).toBeVisible();
    await still('this phone has waited long enough');
    await page.locator('.psp-turn').click();
    await expect.poll(() => at.asked.find(a => a.a === 'g' && a.g.x === 'glass')).toBeTruthy();
    for (const a of at.asked.splice(0)) at.does(ME, a);
    await expect(page.locator('.psp-glass[data-turned]')).toBeVisible();
    await expect(says).toContainText(zh ? '小雨 翻了沙漏' : '小雨 turned the');
    await expect(page.locator('.psp-turn')).toHaveCount(0);
    await still('it runs');
    at.later(GLASS_MS - 8000, true);
    await expect(says).toContainText(zh ? '只剩十秒' : 'Ten seconds');
    await still('ten seconds');
    at.later(8500, true);
    await expect(page.locator('.psp-glass')).toHaveCount(0);
    await still('the turn went over');
    // and on a captain's phone, who is writing; and while a team talks it over
    if (s().table.team !== team) g(ME, 'skip', { step: s().table.step });
    at.lay({ callers: { ...s().callers, [team]: ME } });
    const box = page.locator('.psp-form input');
    // (they have a window in mind first, and then a word)
    await page.locator('.psp-card[data-owner=' + team + ']').first().click();
    await expect(says).toContainText(zh ? '说的是' : 'One word for');
    await box.fill('ㄅㄆ');
    at.later(CALL_MS - GLASS_MS, true);
    await expect(box).toHaveValue('ㄅㄆ');
    g('p1', 'glass', { step: s().table.step });
    await expect(page.locator('.psp-glass[data-turned]')).toBeVisible();
    await expect(says).toContainText(zh ? 'jj 翻了沙漏' : 'jj turned the');
    await expect(box).toHaveValue('ㄅㄆ');
    expect(await cards(page), 'a captain is writing').toEqual(first);
    at.does(ME, { a: 'g', g: { x: 'call', word: 'ㄅㄆ', n: 2 } } as Action);
    await expect(page.locator('.psp-clue')).toBeVisible();
    await expect(page.locator('.psp-glass')).toHaveCount(0);
    at.later(PICK_MS - GLASS_MS, true);
    await expect(page.locator('.psp-turn')).toBeVisible();
    await still('the team talks and talks');
    g(ME, 'glass', { step: s().table.step });
    await expect(page.locator('.psp-does')).toContainText(zh ? '小雨 翻了沙漏' : '小雨 turned the');
    await still('their minute');
  });

/**
 * The big screen is any shape (tests/visual/tv-shapes.spec.ts). On each the building stands on the ground (on an iPad there was a
 * strip of nothing under it), a long clue is one word on its tape, and when the assassin is met it is dark to every edge.
 * A phone that is cast to the television is one too: the rules for a phone on its side took the captains off it.
 */
for (const [name, width, height, phone] of [['an iPad', 1024, 768], ['a TV', 1280, 720], ['a very wide screen', 1290, 540], ['a phone cast to a television', 844, 390, true]] as const)
  test(`on ${name}: the building on the ground, the clue in one piece, the dark everywhere`, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, viewport: { width, height }, isMobile: !!phone, hasTouch: !!phone, locale: 'zh-CN', reducedMotion: 'reduce', serviceWorkers: 'block' });
    await page.route('**/*', route => (new URL(route.request().url()).origin === baseURL ? route.fallback() : route.fulfill({ json: {} })));
    await settings(page, 'en', []);
    const at = await table(page, 'PSPT', { tv: true });
    const g = (pid: string, x: string, more: object = {}) => at.does(pid, { a: 'g', g: { x, ...more } } as Action);
    at.does(ME, { a: 'start', game: 'passphrase' });
    g(ME, 'how', { lang: 'en' });
    g(ME, 'deal');
    await page.goto('/tv/PSPT');
    await expect(page.locator('.psp-card')).toHaveCount(25);
    const box = async (part: string) => (await page.locator(part).boundingBox())!;
    const wall = await box('.psp-wall');
    expect(Math.round(wall.y + wall.height)).toBe(height);
    await expect(page.locator('.psp-cap')).toHaveCount(2);
    for (const cap of await page.locator('.psp-cap').all()) await expect(cap).toBeVisible();
    const windows = await box('.psp-board');
    expect(windows.y).toBeGreaterThan(wall.y);
    expect(windows.y + windows.height).toBeLessThan(height);
    const s = at.state() as { callers: Record<string, string>; teams: Record<string, string>; table: Table };
    const { team, key } = s.table;
    g(s.callers[team], 'call', { word: 'Wyvernish', n: 2 });
    await expect(page.locator('.psp-clue strong > i')).toHaveCount(9);
    await page.evaluate(() => document.fonts.ready);
    const [word, tape] = [await box('.psp-clue strong'), await box('.psp-clue')];
    const letters = await page.locator('.psp-clue strong > i').evaluateAll(all => all.map(i => i.getBoundingClientRect()).map(r => ({ top: r.top, bottom: r.bottom, right: r.right })));
    expect(Math.max(...letters.map(l => l.top)), 'one line').toBeLessThan(Math.min(...letters.map(l => l.bottom)));
    expect(letters.at(-1)!.right, 'on the paper').toBeLessThan(tape.x + tape.width - (word.x - tape.x) / 2);
    for (const p of Object.keys(s.teams)) if (s.teams[p] === team && p !== s.callers[team]) g(p, 'vote', { i: key.indexOf('killer') });
    at.later(FLIP_MS + 5);
    await expect(page.locator('.psp-killer')).toBeVisible();
    const dark = await box('.psp-killer');
    expect([dark.x, dark.y, dark.x + dark.width, dark.y + dark.height].map(x => Math.round(x) + 0)).toEqual([0, 0, width, height]);
    await expect(page.locator('.psp-talk[data-over] h2')).toBeVisible({ timeout: 9000 });
    if (name !== 'a TV') return page.close();
    // who drinks is up over what was said, not down on two of the windows
    at.later(SEEN_MS);
    await expect(page.locator('.tv-owes')).toBeVisible({ timeout: 9000 });
    const owes = await box('.tv-owes');
    const over = await page.locator('.psp-card').evaluateAll((all, o) => all.filter(c => { const r = c.getBoundingClientRect(); return r.left < o.x + o.width && r.right > o.x && r.top < o.y + o.height && r.bottom > o.y; }).length, owes);
    expect(over, 'windows behind it').toBe(0);
    await page.close();
  });

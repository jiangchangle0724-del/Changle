import AxeBuilder from '@axe-core/playwright';
import { test, expect, NOW, onePhone, players } from './fixtures';
import { axeKnown } from './axe-known';
import { restyled } from './restyled';
import { writeFile } from 'node:fs/promises';

/** `hide`: parts of the screen left out of the comparison: still laid out, just not drawn */
type Screen = { name: string; path: string; ready: string; lang?: 'zh' | 'en'; desktop?: boolean; empty?: boolean; action?: 'players' | 'start' | 'start-one' | 'start-tv' | 'code' | 'sheet' | 'price-typing' | 'price-answer' | 'price-convert' | 'price-book' | 'price-deal' | 'price-first' | 'price-item' | 'clock-meet' | 'clock-cities' | 'clock-home' | 'currency-till' | 'third'; hide?: string[] };
/**
 * What a game draws at random on its opening screen, by the game's address. Math.random is seeded here, but
 * when the loading shape's file lands while the game's first render is under way, React starts that render
 * over and a deck is shuffled again: which card shows depends on when the two files arrive, so the same build
 * passed or failed on that one line (最佳称号's title, until it opened on a closed curtain, 2026-12-22). It is
 * hidden, not masked: a mask is drawn the size of the words, and that changes with them. The rest of the
 * screen still counts.
 */
/* (我从来没有 lies face up under its cover: the edge of the next card peeks out in the color of whatever was drawn) */
const HIDE: Record<string, string[]> = { 'never-have-i-ever': ['.pd-layer.is-next'] };
/** screens that need more than the game being there: 真心话大冒险's bottle is drawn by the graphics chip a moment after */
const READY: Record<string, string> = { 'truth-or-dare': '.td-glass:not([data-by="wait"])' };
/** an online table's. `seat`: the name this phone sits down with; `at`: an hour of its own */
type TableScreen = Omit<Screen, 'action'> & { sideways?: boolean; seat?: string; at?: string; action?: Screen['action'] | 'table' | 'dress' | 'night' | 'cast' | 'dish' | 'loud' | 'voices' | 'moods' };
const screens: TableScreen[] = [
  ...(['zh', 'en'] as const).flatMap(lang => [
    { name: `home-${lang}`, path: '/', ready: '.board', lang },
    { name: `home-desktop-${lang}`, path: '/', ready: '.board', lang, desktop: true },
    { name: `home-empty-${lang}`, path: '/', ready: '.pick-go', lang, empty: true },
    // 开局: the two ways to play
    { name: `start-${lang}`, path: '/', ready: '.way', lang, action: 'start' as const },
    // the third time somebody comes by themselves: would they like an account?
    { name: `third-visit-${lang}`, path: '/', ready: '.third-ways', lang, action: 'third' as const },
    { name: `tools-${lang}`, path: '/tools', ready: '#tool-eat .ui-tile', lang },
    { name: `game-card-${lang}`, path: '/g/truth-or-dare', ready: '.rule-strip .rs-say.is-on', lang },
    { name: `price-${lang}`, path: '/tools/price', ready: '.shop-main', lang },
    { name: `price-convert-${lang}`, path: '/tools/price', ready: '.unit-list', lang, action: 'price-convert' as const },
    { name: `price-book-${lang}`, path: '/tools/price', ready: '.book-item', lang, action: 'price-book' as const },
    { name: `price-deal-${lang}`, path: '/tools/price', ready: '.shop-slip', lang, action: 'price-deal' as const },
    { name: `clock-${lang}`, path: '/tools/clock', ready: '.window-where', lang },
    { name: `currency-${lang}`, path: '/tools/currency?a=12.99&f=CAD&c=CAD,CNY,USD,HKD', ready: '.note .roll', lang },
  ]),
  { name: 'price-typing', path: '/tools/price', ready: '.pad-go', action: 'price-typing' },
  { name: 'price-answer', path: '/tools/price', ready: '.tag-sticker', action: 'price-answer' },
  { name: 'price-desktop', path: '/tools/price', ready: '.shop-main', desktop: true },
  { name: 'price-book-empty', path: '/tools/price', ready: '.is-ghost' , action: 'price-book', empty: true },
  { name: 'price-first', path: '/tools/price', ready: '.shop-slip', action: 'price-first', empty: true },
  { name: 'price-item', path: '/tools/price', ready: '.item-seen', action: 'price-item' },
  { name: 'clock-meet', path: '/tools/clock', ready: '.clock-offer', action: 'clock-meet' },
  // the New Year reaching China: fireworks over it (a still of them, as for anyone who asks for less motion)
  { name: 'clock-newyear', path: '/tools/clock?t=20261231T1600Z&c=vancouver,china,london,sydney', ready: '.window canvas' },
  { name: 'clock-cities', path: '/tools/clock', ready: '.arrange', action: 'clock-cities' },
  // families' own cities, each with its weather (made up: fixtures.ts), and the sheet that asks which one 中国 is
  { name: 'clock-weather', path: '/tools/clock?c=vancouver,harbin,chengdu,hangzhou,xian,hongkong,toronto', ready: '.window-name small' },
  { name: 'clock-home', path: '/tools/clock', ready: '.home-towns', action: 'clock-home' },
  { name: 'clock-desktop', path: '/tools/clock', ready: '.window-where', desktop: true },
  { name: 'currency-till', path: '/tools/currency', ready: '.till-total', action: 'currency-till' },
  { name: 'wishlist', path: '/wish', ready: '.wish-row:not(.is-blank)' },
  { name: 'wishlist-star-en', path: '/wish/3', ready: '.slip-flat .slip-text', lang: 'en' },
  { name: 'players', path: '/', ready: '.who-field', action: 'players' },
  // … what to play and how many round one phone, and whether there is a TV
  { name: 'start-one', path: '/', ready: '.start-go', action: 'start-one' },
  { name: 'start-tv', path: '/', ready: '.start-rows', action: 'start-tv' },
  { name: 'settings', path: '/settings', ready: '.sheet' },
  { name: 'signin-code', path: '/login', ready: '.otp-input', action: 'code' },
  ...[
    'truth-or-dare', 'rogue-thirteen', 'superlatives', 'kings-game', 'drama-queens',
    'post-it', 'limbo', 'never-have-i-ever', 'seven-eight-nine', 'freeze-dance',
    'wheel-of-fate', 'undercover', 'name-that-tune', 'punchline', 'draw-and-guess', 'euchre',
  ].map(slug => ({ name: `game-${slug}`, path: `/g/${slug}/play`, ready: READY[slug] ?? '.game-body', hide: HIDE[slug] })),
  // (a table with a number: a new one's is drawn at random, after however many draws the page has made by then)
  // (the TV's window has Vancouver's hour in it: one at nine in the evening, and one at the noon these pictures are taken at)
  { name: 'tv', path: '/tv/2874', ready: '.tv-code', at: '2026-11-02T04:00:00Z' },
  { name: 'tv-desktop', path: '/tv/2874', ready: '.tv-code', desktop: true },
  // an online table's lobby on a phone (the tables are fixtures.ts's)
  { name: 'table-host', path: '/t/HHHH', ready: '.lobby .rt-seat', seat: '小明' },
  { name: 'table-host-desktop', path: '/t/HHHH', ready: '.lobby .rt-seat', seat: '小明', lang: 'en', desktop: true },
  { name: 'table-guest', path: '/t/GGGG', ready: '.lobby .rt-seat', seat: '小雨', lang: 'en' },
  { name: 'table-alone', path: '/t/SSSS', ready: '.call-card', seat: '小明' },
  { name: 'table-full', path: '/t/FFFF', ready: '.lobby .rt-seat', seat: 'Ken' },
  { name: 'table-door', path: '/t/DDDD', ready: '.join-card' },
  { name: 'table-door-sideways', path: '/t/DDDD', ready: '.join-card', sideways: true },
  { name: 'table-nobody', path: '/t/NNNN', ready: '.sit-code' },
  { name: 'table-people', path: '/t/HHHH', ready: '.sheet', seat: '小明', action: 'table' },
  { name: 'table-dress', path: '/t/HHHH', ready: '.dress', seat: '小明', action: 'dress' },
  { name: 'table-cast', path: '/t/HHHH', ready: '.cast', seat: '小明', action: 'cast' },
  // a game's card at the table: the host picks it there, anyone else says they'd like it
  { name: 'table-dish', path: '/t/HHHH', ready: '.dish-card .rule-strip', seat: '小明', action: 'dish' },
  { name: 'table-dish-guest', path: '/t/GGGG', ready: '.dish-card .rule-strip', seat: '小雨', lang: 'en', action: 'dish' },
  // 闹一闹: a line, a line with a voice, a mood
  { name: 'table-loud', path: '/t/HHHH', ready: '.ld-lines', seat: '小明', action: 'loud' },
  { name: 'table-voices', path: '/t/GGGG', ready: '.ld-voices', seat: '小雨', lang: 'en', action: 'voices' },
  { name: 'table-moods', path: '/t/HHHH', ready: '.ld-feels', seat: '小明', action: 'moods' },
  { name: 'table-night', path: '/t/HHHH', ready: '.tally-night', seat: '小明', action: 'night' },
  ...['Button', 'Tile', 'Sheet', 'Tabs', 'Pill', 'RosterChip', 'OTPInput', 'EmptyState', 'GameHeader', 'PenaltyCard']
    .map(name => ({ name: `component-${name}`, path: `/ui-preview.html#${name}`, ready: `[data-preview="${name}"]`, ...(name === 'Sheet' ? { action: 'sheet' as const } : {}) })),
];

/** 记价本 with a few things in it, seen on days before the pictures' own (fixtures.ts) */
const seen = (days: number, price: string, qty: string, unit: string, where?: string) => ({ at: NOW - days * 86_400_000, price, qty, unit, cur: 'CAD', ...(where ? { where } : {}) });
const thing = (id: string, name: string, list: ReturnType<typeof seen>[], k: number) => ({ id, name, made: NOW - 9e9 + k, t: list[list.length - 1].at, seen: list });
const BOOK = [
  thing('eggs', '鸡蛋', [seen(40, '5.99', '12', 'each', '大统华'), seen(12, '4.99', '12', 'each', 'Costco'), seen(3, '8.49', '18', 'each', 'Superstore')], 1),
  thing('milk', '牛奶', [seen(5, '5.89', '4', 'l', 'Walmart')], 2),
  thing('salmon', '三文鱼', [seen(8, '9.99', '1', 'lb', '丰泰')], 3),
  thing('rice', '大米', [seen(60, '19.99', '15', 'lb', 'H Mart')], 4),
  thing('oats', 'Rolled oats', [seen(2, '3.49', '900', 'g')], 5),
];

for (const screen of screens) {
  test.describe(screen.name, () => {
  test.use({ isMobile: !screen.desktop, hasTouch: !screen.desktop, locale: screen.lang === 'en' ? 'en-CA' : 'zh-CN' });
  test(screen.name, async ({ page, context }, testInfo) => {
    if (screen.desktop) {
      await page.setViewportSize({ width: 1280, height: 800 });
    }
    if (screen.sideways) await page.setViewportSize({ width: 844, height: 390 });
    if (screen.at) await page.clock.setFixedTime(new Date(screen.at));
    await context.addInitScript(({ lang, roster, seat }) => {
      if (seat) localStorage.setItem('lazysusan.name', seat);
      // (already dressed: no 点我换装 over their own head)
      localStorage.setItem('changle.dressed', '1');
      localStorage.setItem('lazysusan.settings.v1', JSON.stringify({
        lang, players: roster, sound: false, music: false, customPenalty: '',
      }));
    }, { lang: screen.lang ?? 'zh', roster: screen.empty ? [] : players, seat: screen.seat });
    const shelf = ['price-book', 'price-deal', 'price-first', 'price-item'].includes(screen.action ?? '');
    if (shelf) await context.addInitScript(book => {
      localStorage.setItem('changle.price.mode', 'book');
      localStorage.setItem('changle.price.book', JSON.stringify({ of: null, items: book }));
    }, screen.empty ? [] : BOOK);
    if (screen.action === 'third') await context.addInitScript(at => localStorage.setItem('changle.came', JSON.stringify({ n: 2, at, asked: 0 })), NOW - 86_400_000);
    await page.goto(screen.path, { waitUntil: 'networkidle' });
    if (screen.action === 'start') await page.locator('.dock-join').click();
    if (screen.action === 'start-one' || screen.action === 'players') await onePhone(page);
    if (screen.action === 'players') await page.locator('.crew-who').click();
    if (screen.action === 'start-tv') {
      await page.locator('.dock-join').click();
      await page.locator('.way.is-own').click();
    }
    if (screen.action === 'code') {
      await page.locator('#si-email').fill('reader@example.test');
      await page.locator('.signin button[type=submit]').click();
    }
    if (screen.action === 'table') await page.locator('.table-btn').click();
    if (screen.action === 'dress') await page.locator('.rt-tag.is-me').click();
    if (screen.action === 'cast') await page.locator('.cast-btn').click();
    if (screen.action === 'loud' || screen.action === 'voices' || screen.action === 'moods') {
      await page.locator('.emotes-btn').click();
      await page.locator('.emote-loud').click();
      if (screen.action !== 'loud') await page.locator('.ld-tabs button').nth(screen.action === 'voices' ? 1 : 3).click();
    }
    if (screen.action === 'night') await page.locator('.lobby-night').click();
    if (screen.action === 'dish') await page.locator('.lobby-all .board-cell button', { hasText: /国王游戏/ }).click();
    if (screen.action === 'sheet') await page.getByRole('button', { name: '打开长内容弹层', exact: true }).click();
    if (screen.action === 'price-convert') await page.locator('.shop-modes button').last().tap();
    if (screen.action === 'price-deal' || screen.action === 'price-first') {
      // what eggs cost today, next to the lowest price in the book; or on their own, the first time
      await page.locator('.book-item').first().tap();
      for (const k of ['3', '.99', '', '1', '2', '']) await (k ? page.locator(`.pad-key[data-key="${k}"]`) : page.locator('.pad-go')).tap();
      await page.locator('.shop-slip .pad-chip').nth(1).tap();
    }
    if (screen.action === 'price-item') {
      await page.locator('.shop-corner').tap();
      await page.locator('.book-item').first().tap();
    }
    if (screen.action === 'clock-meet') await page.locator('.day-main').tap();
    if (screen.action === 'clock-cities') await page.locator('.day-tool').first().tap();
    if (screen.action === 'clock-home') await page.locator('.window-where').tap();
    if (screen.action === 'currency-till') {
      // 42.99 on the keypad, by finger (the key that takes it lies over the one that's seen), then a restaurant's tax and a tip
      for (const k of ['4', '2', '.', '9', '9']) await page.locator('.key-cell', { has: page.locator(`[data-key="${k}"]`) }).tap();
      await page.locator('.day-tool').first().tap();
      await page.locator('.till-pick').first().locator('button').nth(1).tap();
      await page.locator('.till-pick').nth(1).locator('button').nth(2).tap();
    }
    if (screen.action === 'price-typing' || screen.action === 'price-answer') {
      // two bags of beef off their tags, by finger: 12.99 a pound, and 21.99 for a kilo
      const key = (k: string) => page.locator(`.pad-key[data-key="${k}"]`).tap();
      const unit = (name: string) => page.locator('.pad-chip', { hasText: new RegExp(`^${name}$`) }).tap();
      await page.locator('.shop-main').tap();
      // an empty tag's fields can be picked, in any order
      for (const field of ['.tag-size', '.tag-price']) await page.locator(field).nth(1).tap();
      await page.locator('.tag-price').first().tap();
      for (const k of ['1', '2', '.99']) await key(k);
      await page.locator('.pad-go').tap();
      await unit('磅');
      for (const k of ['2', '1', '.99']) await key(k);
      if (screen.action === 'price-answer') {
        await page.locator('.pad-go').tap();
        await unit('公斤');
      }
    }
    await expect(page.locator(screen.ready).first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    // Let legacy GSAP entry fades finish; screenshot() disables CSS/WAAPI animation.
    await page.waitForTimeout(700);
    if (screen.action === 'code') await page.locator('.otp-input').blur();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const serious = results.violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
    const unexpected = serious.flatMap(v => v.nodes.filter(node => !axeKnown.some(known =>
      known.screen === screen.name && known.rule === v.id && known.target === JSON.stringify(node.target)
    )).map(node => ({ rule: v.id, impact: v.impact, target: node.target, summary: node.failureSummary })));
    const axePath = testInfo.outputPath('axe-results.json');
    await writeFile(axePath, JSON.stringify({ screen: screen.name, violations: results.violations, unexpected }, null, 2));
    await testInfo.attach('axe-results', { path: axePath, contentType: 'application/json' });
    // Soft assertion ensures a failed accessibility audit still captures the visual diff.
    expect.soft(unexpected, `${screen.name}: untriaged serious/critical axe violations`).toEqual([]);
    if (screen.hide) await page.addStyleTag({ content: `${screen.hide.join(', ')} { visibility: hidden !important; }` });
    await expect.soft(page).toHaveScreenshot(`${screen.name}.png`);
    // the same with every other stylesheet of the site loaded too, as on the phone of someone who has been everywhere
    if (!screen.path.startsWith('/ui-preview')) expect(await restyled(page), `${screen.name}: restyled by another part of the site`).toEqual([]);
  });
  });
}

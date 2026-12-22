import AxeBuilder from '@axe-core/playwright';
import { test, expect, players } from './fixtures';
import { axeKnown } from './axe-known';
import { writeFile } from 'node:fs/promises';

/** `hide`: parts of the screen left out of the comparison: still laid out, just not drawn */
type Screen = { name: string; path: string; ready: string; lang?: 'zh' | 'en'; desktop?: boolean; empty?: boolean; action?: 'players' | 'code' | 'sheet' | 'price-typing' | 'price-answer' | 'price-convert' | 'clock-meet' | 'clock-cities' | 'currency-till'; hide?: string[] };
/**
 * 最佳称号 opens on an award drawn at random. Math.random is seeded here, but when the loading shape's
 * file lands while the game's first render is under way, React starts that render over and the deck is
 * shuffled again (61 or 120 draws): which award shows depends on when the two files arrive, so the same
 * build passed or failed on that one title. The title is hidden, not masked: a mask is drawn the size of
 * the title, and that changes with the award. The rest of the screen still counts.
 */
const HIDE: Record<string, string[]> = { superlatives: ['.award-title'] };
/** screens that need more than the game being there: 真心话大冒险's bottle is drawn by the graphics chip a moment after */
const READY: Record<string, string> = { 'truth-or-dare': '.td-glass:not([data-by="wait"])' };
const screens: Screen[] = [
  ...(['zh', 'en'] as const).flatMap(lang => [
    { name: `home-${lang}`, path: '/', ready: '.board', lang },
    { name: `home-desktop-${lang}`, path: '/', ready: '.board', lang, desktop: true },
    { name: `home-empty-${lang}`, path: '/', ready: '.tonight', lang, empty: true },
    { name: `tools-${lang}`, path: '/tools', ready: '#tool-eat .ui-tile', lang },
    { name: `game-card-${lang}`, path: '/g/truth-or-dare', ready: '.rule-strip .rs-say.is-on', lang },
    { name: `price-${lang}`, path: '/tools/price', ready: '.shop-main', lang },
    { name: `price-convert-${lang}`, path: '/tools/price', ready: '.unit-list', lang, action: 'price-convert' as const },
    { name: `clock-${lang}`, path: '/tools/clock', ready: '.window canvas', lang },
    { name: `currency-${lang}`, path: '/tools/currency?a=12.99&f=CAD&c=CAD,CNY,USD,HKD', ready: '.note .roll', lang },
  ]),
  { name: 'price-typing', path: '/tools/price', ready: '.pad-go', action: 'price-typing' },
  { name: 'price-answer', path: '/tools/price', ready: '.tag-sticker', action: 'price-answer' },
  { name: 'price-desktop', path: '/tools/price', ready: '.shop-main', desktop: true },
  { name: 'clock-meet', path: '/tools/clock', ready: '.clock-offer', action: 'clock-meet' },
  // the New Year reaching China: fireworks over it (a still of them, as for anyone who asks for less motion)
  { name: 'clock-newyear', path: '/tools/clock?t=20261231T1600Z&c=vancouver,china,london,sydney', ready: '.window canvas' },
  { name: 'clock-cities', path: '/tools/clock', ready: '.arrange', action: 'clock-cities' },
  { name: 'clock-desktop', path: '/tools/clock', ready: '.window canvas', desktop: true },
  { name: 'currency-till', path: '/tools/currency', ready: '.till-total', action: 'currency-till' },
  { name: 'wishlist', path: '/wish', ready: '.wish' },
  { name: 'players', path: '/', ready: '.sheet', action: 'players' },
  { name: 'settings', path: '/settings', ready: '.sheet' },
  { name: 'signin-code', path: '/login', ready: '.otp-input', action: 'code' },
  ...[
    'truth-or-dare', 'rogue-thirteen', 'superlatives', 'kings-game', 'drama-queens',
    'post-it', 'limbo', 'never-have-i-ever', 'seven-eight-nine', 'freeze-dance',
    'wheel-of-fate', 'undercover', 'name-that-tune', 'punchline', 'draw-and-guess', 'euchre',
  ].map(slug => ({ name: `game-${slug}`, path: `/g/${slug}/play`, ready: READY[slug] ?? '.game-body', hide: HIDE[slug] })),
  { name: 'tv', path: '/tv', ready: '.tv-lobby' },
  ...['Button', 'Tile', 'Sheet', 'Tabs', 'Pill', 'RosterChip', 'OTPInput', 'EmptyState', 'GameHeader', 'PenaltyCard']
    .map(name => ({ name: `component-${name}`, path: `/ui-preview.html#${name}`, ready: `[data-preview="${name}"]`, ...(name === 'Sheet' ? { action: 'sheet' as const } : {}) })),
];

for (const screen of screens) {
  test.describe(screen.name, () => {
  test.use({ isMobile: !screen.desktop, hasTouch: !screen.desktop, locale: screen.lang === 'en' ? 'en-CA' : 'zh-CN' });
  test(screen.name, async ({ page, context }, testInfo) => {
    if (screen.desktop) {
      await page.setViewportSize({ width: 1280, height: 800 });
    }
    await context.addInitScript(({ lang, roster }) => {
      localStorage.setItem('lazysusan.settings.v1', JSON.stringify({
        lang, players: roster, sound: false, music: false, customPenalty: '',
      }));
    }, { lang: screen.lang ?? 'zh', roster: screen.empty ? [] : players });
    await page.goto(screen.path, { waitUntil: 'networkidle' });
    if (screen.action === 'players') await page.locator('.seats-names').click();
    if (screen.action === 'code') {
      await page.locator('#si-email').fill('reader@example.test');
      await page.locator('.signin button[type=submit]').click();
    }
    if (screen.action === 'sheet') await page.getByRole('button', { name: '打开长内容弹层', exact: true }).click();
    if (screen.action === 'price-convert') await page.locator('.shop-modes button').nth(1).tap();
    if (screen.action === 'clock-meet') await page.locator('.day-main').tap();
    if (screen.action === 'clock-cities') await page.locator('.day-tool').first().tap();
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
    await expect(page).toHaveScreenshot(`${screen.name}.png`);
  });
  });
}

import AxeBuilder from '@axe-core/playwright';
import { test, expect, players } from './fixtures';
import { axeKnown } from './axe-known';
import { writeFile } from 'node:fs/promises';

/** `hide`: parts of the screen left out of the comparison: still laid out, just not drawn */
type Screen = { name: string; path: string; ready: string; lang?: 'zh' | 'en'; desktop?: boolean; empty?: boolean; action?: 'players' | 'code' | 'sheet'; hide?: string[] };
/**
 * 最佳称号 opens on an award drawn at random. Math.random is seeded here, but when the loading shape's
 * file lands while the game's first render is under way, React starts that render over and the deck is
 * shuffled again (61 or 120 draws): which award shows depends on when the two files arrive, so the same
 * build passed or failed on that one title. The title is hidden, not masked: a mask is drawn the size of
 * the title, and that changes with the award. The rest of the screen still counts.
 */
/* (我从来没有 lies face up under its cover: the edge of the next card peeks out in the color of whatever was drawn) */
const HIDE: Record<string, string[]> = { superlatives: ['.award-title'], 'never-have-i-ever': ['.pd-layer.is-next'] };
/** screens that need more than the game being there: 真心话大冒险's bottle is drawn by the graphics chip a moment after */
const READY: Record<string, string> = { 'truth-or-dare': '.td-glass:not([data-by="wait"])' };
const screens: Screen[] = [
  ...(['zh', 'en'] as const).flatMap(lang => [
    { name: `home-${lang}`, path: '/', ready: '.board', lang },
    { name: `home-desktop-${lang}`, path: '/', ready: '.board', lang, desktop: true },
    { name: `home-empty-${lang}`, path: '/', ready: '.tonight', lang, empty: true },
    { name: `tools-${lang}`, path: '/tools', ready: '#tool-eat .ui-tile', lang },
    { name: `game-card-${lang}`, path: '/g/truth-or-dare', ready: '.rule-strip .rs-say.is-on', lang },
  ]),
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

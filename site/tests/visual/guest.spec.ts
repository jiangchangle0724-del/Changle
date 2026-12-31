import type { Page } from '@playwright/test';
import { GUEST_DARES, type Guest } from '../../src/data/truthGuests';
import { deckSizes } from '../../src/data/truthFestive';
import { expect, NOW, players, test } from './fixtures';

/*
 * 真心话大冒险, 串场 (src/games/guest/): a card brings a piece of another game over the table, and the card is there again after it. 一起跳's
 * page (changle.ca/party/act) isn't on this server: a stand-in says what it says (games/party-server/src/client/act-link.ts), and
 * remembers what it was asked.
 */
const PAGE = `<!doctype html><title>stand-in</title><script>
  window.asked = [];
  let step = '';
  window.to = (s) => { step = s; parent.partyAct.at(s); };
  window.partyActPage = {
    go: () => { if (step !== 'wait') return; asked.push({ what: 'go', inTap: navigator.userActivation.isActive, through: parent.partyAct.audio()?.ctx.state, ...parent.partyAct.ask() }); to('title'); },
    skip: () => { asked.push({ what: 'skip' }); to('cue'); },
    stop: () => { if (step && step !== 'wait' && step !== 'over' && step !== 'gone') to('gone'); },
    speak: () => {},
  };
  to('wait');
  if (parent.partyAct.on()) partyActPage.go();
</script>`;
type Asked = { what: string; inTap?: boolean; /** the state of the sound it is lent */ through?: string; dance?: string; by?: string; who?: { name: string; color: string }[] };
const ACT = /\/party\/act(\?|$)/;

/** The game as this phone kept it, with this dare on the table: Ann is up. Null: the bottle is there to be spun. */
async function table(page: Page, guest: Guest | null, { heat = 1, sound = false } = {}) {
  const prompt = guest && GUEST_DARES.find(c => c.heat === heat && !c.season && JSON.stringify(c.guest) === JSON.stringify(guest));
  const kept = {
    v: 1, at: NOW, table: players.map(p => `${p.id}:${p.name}`).join('|'),
    data: { heat, phase: prompt ? 'card' : 'spin', kind: 'dare', prompt, chosen: 1, last: 'p1', picked: { p1: 1 }, swapped: [], ownLeft: [], piles: { dare1: [1, 2, 3] }, sizes: deckSizes(), tally: {}, been: [] },
  };
  await page.addInitScript(([people, game, sound]) => {
    if (window !== parent) return;
    localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', sound, music: false, players: people }));
    localStorage.setItem('changle.game.truth', game as string);
  }, [players, JSON.stringify(kept), sound] as const);
  await page.route(ACT, route => route.fulfill({ contentType: 'text/html', body: PAGE }));
  await page.goto('/g/truth-or-dare/play');
  await page.getByRole('button', { name: '继续这局' }).click();
  await expect(page.locator('.td')).toBeVisible();
}
const stage = (page: Page) => page.locator('.tg-stage');
const dance = async (page: Page) => (await page.locator('.tg-frame').elementHandle())!.contentFrame();
const asked = async (page: Page) => (await dance(page))!.evaluate(() => (window as unknown as { asked: Asked[] }).asked);
/** the page in the frame is this far now */
const says = async (page: Page, ...steps: string[]) => (await dance(page))!.evaluate(all => all.forEach(s => (window as unknown as { to: (s: string) => void }).to(s)), steps);
/** (for 0.4 s after a change a tap does nothing: the second one of a double tap) */
const settled = (page: Page) => page.waitForTimeout(550);
/** a page that hasn't been used waits in the frame */
const there = (page: Page) => expect.poll(async () => (await dance(page))?.evaluate(() => 'partyActPage' in window && (window as unknown as { asked: Asked[] }).asked.length).catch(() => null)).toBe(0);

test('Gangnam Style comes over the table in the tap, and the card is back after it', async ({ page }) => {
  await table(page, { game: 'dance', song: 'song-gangnam-style' });
  await expect(page.locator('.td-face[data-guest="dance"] .td-guest-name')).toHaveText(/江南\sStyle/);
  await there(page);
  await expect(stage(page)).toBeHidden();
  await page.getByRole('button', { name: '开始跳' }).click();
  await expect(stage(page)).toBeVisible();
  const [first] = await asked(page);
  // (an iPhone lets sound out only when it begins inside the tap itself)
  expect(first).toMatchObject({ what: 'go', inTap: true, dance: 'song-gangnam-style', by: 'Ann 的大冒险' });
  expect(first.who!.map(p => p.name), 'whoever is up comes on first').toEqual(['Ann', '小明', 'Ben', '小雨', 'Cathy']);
  expect(first.who!.every(p => /^#[0-9a-f]{6}$/i.test(p.color))).toBe(true);
  expect(page.locator('.tg-frame'), 'no names in its address').not.toHaveAttribute('src', /Ann/);
  await says(page, 'learn', 'cue', 'dance', 'over');
  await expect(stage(page), 'the last cheer is part of it').toBeVisible();
  await says(page, 'gone');
  await expect(stage(page)).toBeHidden();
  await expect(page.locator('.td-guest-foot')).toContainText('跳完了');
  // once more, with a page that hasn't been used; and the phone's own back stops it without leaving the game
  await there(page);
  await settled(page);
  await page.getByRole('button', { name: '再来一遍' }).click();
  await expect(stage(page)).toBeVisible();
  expect((await asked(page)).map(a => a.what)).toEqual(['go']);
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
  await table(page, { game: 'dance', song: 'song-macarena' }, { sound: true });
  // nothing comes at all
  await page.route(ACT, () => new Promise<void>(() => {}));
  await page.locator('.td-swap', { hasText: '换一张' }).waitFor();
  await page.reload();
  await page.getByRole('button', { name: '继续这局' }).click();
  await page.getByRole('button', { name: '开始跳' }).click();
  await expect(stage(page)).toContainText('马上上场');
  await expect(stage(page)).toContainText('没加载出来', { timeout: 20_000 });
  // something does, and it isn't the stage: it says so at once
  await page.route(ACT, route => route.fulfill({ status: 404, contentType: 'text/html', body: 'nothing here' }));
  await page.getByRole('button', { name: '再试一次' }).click();
  await expect(page.locator('.tg-frame').contentFrame().locator('body')).toHaveText('nothing here');
  await expect(stage(page)).toContainText('没加载出来');
  await page.route(ACT, route => route.fulfill({ contentType: 'text/html', body: PAGE }));
  await page.getByRole('button', { name: '再试一次' }).click();
  // it begins by itself as soon as it is there
  await expect.poll(async () => (await asked(page).catch(() => [])).length).toBe(1);
  await says(page, 'gone');
  await expect(stage(page)).toBeHidden();
  await expect(page.getByRole('button', { name: '做到了' })).toBeVisible();
});

/** An iPhone, and a page for the frame that comes when `send` says so. */
async function late(page: Page, sound: boolean) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1' });
    const w = window as unknown as { stops: number };
    w.stops = 0;
    const suspend = AudioContext.prototype.suspend;
    AudioContext.prototype.suspend = function () {
      w.stops++;
      return suspend.call(this);
    };
  });
  let send = () => {};
  const coming = new Promise<void>(ok => (send = ok));
  await table(page, { game: 'dance', song: 'song-ymca' }, { sound });
  await page.route(ACT, async route => {
    await coming;
    await route.fulfill({ contentType: 'text/html', body: PAGE });
  });
  await page.reload();
  await page.getByRole('button', { name: '继续这局' }).click();
  await page.getByRole('button', { name: '开始跳' }).click();
  await expect(stage(page)).toContainText('马上上场');
  return send;
}

test("on an iPhone a dance plays through this page's sound, so a page that comes after the tap needs no other; and nothing here touches it then", async ({ page }) => {
  const send = await late(page, true);
  send();
  await expect(page.locator('.tg-frame')).toHaveAttribute('data-up', 'true');
  expect((await asked(page))[0]).toMatchObject({ what: 'go', through: 'running' });
  // (stopped and started while the song plays, it would take the sound from it)
  const stops = () => page.evaluate(() => (window as unknown as { stops: number }).stops);
  await page.waitForTimeout(700);
  const had = await stops();
  // (the site does it at most once in a while, by the clock, which stands still here)
  await page.clock.setFixedTime(NOW + 5000);
  await page.evaluate(() => dispatchEvent(new Event('focus')));
  await page.waitForTimeout(500);
  expect(await stops()).toBe(had);
  await page.clock.setFixedTime(NOW + 10_000);
  await says(page, 'cue', 'dance', 'over', 'gone');
  await expect(stage(page)).toBeHidden();
  await expect.poll(stops, { message: 'its own again' }).toBeGreaterThan(had);
});

test("on an iPhone with this page's sound off, a page that comes after the tap asks for another: sound starts in a tap", async ({ page }) => {
  const send = await late(page, false);
  send();
  await expect(stage(page)).toContainText('准备好了');
  await stage(page).getByRole('button', { name: '开始' }).click();
  await expect(page.locator('.tg-frame')).toHaveAttribute('data-up', 'true');
  expect((await asked(page))[0]).toMatchObject({ what: 'go', inTap: true });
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
  const [first] = await asked(page);
  expect(first).toMatchObject({ what: 'go', inTap: true, dance: 'song-yi-xiao-jiang-hu' });
  expect(first.by, "nobody's dare: the whole table's").toBeUndefined();
  await says(page, 'dance', 'over', 'gone');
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

/** the wall without its light, as on a phone that can't draw it: CI's machines have no graphics card, and take half a minute over a minute's drawing */
const flat = (page: Page) =>
  page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind === 'webgl2' ? null : (get as (...a: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof get;
  });

test('你画我猜: a word only they may see, a minute to draw it, and the card says whether anybody got it', async ({ page }) => {
  await flat(page);
  await table(page, { game: 'draw', what: 'word' });
  await expect(page.locator('.td-guest-foot')).toContainText('你画，大家大声猜');
  await page.getByRole('button', { name: '开始画' }).click();
  const draw = page.locator('.tg-draw');
  await expect(draw).toContainText('只有 Ann 能看');
  await expect(page.locator('.draw-choice').first(), 'under the lid until they lift it').toBeHidden();
  await page.getByRole('button', { name: '掀开看看' }).click();
  const word = (await page.locator('.draw-choice').nth(1).locator('.draw-choice-word').innerText()).replace(/\s/g, '');
  await page.locator('.draw-choice').nth(1).click();
  await expect(draw).toHaveAttribute('data-phase', 'draw', { timeout: 15_000 });
  await expect(draw, 'everybody is looking at this phone now').not.toContainText(word);
  // the way to look again, for as long as it's held
  const peek = page.getByRole('button', { name: '按住看画什么' });
  const eye = (await peek.boundingBox())!;
  await page.mouse.move(eye.x + 10, eye.y + 10);
  await page.mouse.down();
  await expect(peek).toContainText(word);
  await page.mouse.up();
  await expect(peek).toContainText('看一眼');
  const board = (await page.locator('.dg-board').boundingBox())!;
  await page.mouse.move(board.x + 60, board.y + 60);
  await page.mouse.down();
  await page.mouse.move(board.x + 200, board.y + 180, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByRole('button', { name: '撤销' })).toBeEnabled();
  await settled(page);
  await page.getByRole('button', { name: '猜中了', exact: true }).click();
  await expect(draw).toHaveAttribute('data-phase', 'end', { timeout: 15_000 });
  await expect(page.locator('.dg-answer')).toContainText(word);
  await settled(page);
  await page.getByRole('button', { name: '回到牌上' }).click();
  await expect(draw).toHaveCount(0);
  await expect(page.locator('.td-guest-foot')).toContainText('猜中了！');
  await settled(page);
  await page.getByRole('button', { name: '做到了' }).click();
  await expect(page.locator('.td[data-phase="spin"]')).toBeVisible();
});

test('戏精大赏: the curtain goes up, the lines go back and forth, and they bow', async ({ page }) => {
  await table(page, { game: 'act', play: 'dumpling' });
  await expect(page.locator('.td-guest-name')).toHaveText(/最后一个.?饺子/);
  await page.getByRole('button', { name: '开演' }).click();
  const act = page.locator('.tg-act');
  await expect(act).toHaveAttribute('data-step', 'title');
  await expect(act, 'who plays whom').toContainText('要走的人');
  await page.getByRole('button', { name: '拉开幕布' }).click();
  await expect(act).toHaveAttribute('data-step', 'play');
  const now = page.locator('.tg-act-now');
  await expect(now).toContainText('你别走！');
  await expect(now).toHaveAttribute('data-mine', 'true');
  // (a line is said once: the copy for a screen reader isn't on the screen)
  await expect(now.locator('.dm-sr')).toHaveCSS('position', 'absolute');
  const go = page.locator('.tg-act-go .ui-button');
  await expect(go).toHaveText('轮到对面的人');
  await go.click({ force: true });
  await expect(now).toContainText('你都看见了');
  await expect(now).not.toHaveAttribute('data-mine', '');
  await page.getByRole('button', { name: '回到上一句' }).click();
  await expect(now).toContainText('你别走！');
  for (let i = 0; i < 7; i++) {
    await settled(page);
    await go.click({ force: true });
  }
  await expect(go).toHaveText('演完了');
  // nothing runs off the side of its box
  for (const words of await page.locator('.tg-act-say').all()) expect(await words.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().right <= innerWidth)).toBe(true);
  await settled(page);
  await go.click({ force: true });
  await expect(act).toContainText('谁笑了？认罚！');
  await settled(page);
  await page.getByRole('button', { name: '回到牌上' }).click();
  await expect(act).toHaveCount(0);
  await expect(page.locator('.td-guest-foot')).toContainText('演完了！谁笑了？');
  await expect(page.getByRole('button', { name: '做到了' })).toBeVisible();
});

/** Half a minute of nothing much in place of every song's preview: they are Apple's, and this server has none. */
async function songs(page: Page) {
  const n = 8000 * 30;
  const wav = Buffer.alloc(44 + n, 128);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + n, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(8000, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(n, 40);
  await page.route(/audio-ssl\.itunes\.apple\.com/, route => route.fulfill({ body: wav, headers: { 'content-type': 'audio/wav', 'access-control-allow-origin': '*' } }));
  await page.route(/mzstatic\.com|\/\/itunes\.apple\.com/, route => route.abort());
}

test('猜歌名, alone: three songs on the record player, and the card says whether it was two of them', async ({ page }) => {
  await songs(page);
  await table(page, { game: 'tune', how: 'solo' }, { sound: true });
  await expect(page.locator('.td-guest-name')).toHaveText('猜歌名');
  await page.getByRole('button', { name: '放歌' }).click();
  const deck = page.locator('.tg-stage .tb');
  for (let k = 1; k <= 3; k++) {
    await expect(page.locator('.kp-bar strong')).toHaveText(`第 ${k} 首`);
    await expect(page.locator('.tg-stage .fo button'), 'four titles, and nobody to slap').toHaveCount(4, { timeout: 20_000 });
    await expect(page.locator('.tg-stage .bz button')).toHaveCount(0);
    const boxes = await Promise.all((await page.locator('.tg-stage .fo button').all()).map(b => b.boundingBox()));
    expect(boxes.every((b, i) => b!.height >= 44 && (!i || b!.y >= boxes[i - 1]!.y + boxes[i - 1]!.height - 1)), 'each of them can be tapped, and none lies over another').toBe(true);
    await settled(page);
    await page.getByRole('button', { name: '想不起来，看答案' }).click();
    await expect(deck).toHaveAttribute('data-step', 'reveal', { timeout: 15_000 });
    await settled(page);
    await page.getByRole('button', { name: k < 3 ? '下一首' : '回到牌上', exact: true }).click();
  }
  await expect(stage(page)).toBeHidden();
  await expect(page.locator('.td-guest-foot')).toContainText('没猜够两首！');
  await expect(page.locator('.stamp-layer'), 'what it costs is on the card, not a stamp from the other game').toHaveCount(0);
  await settled(page);
  await page.getByRole('button', { name: '做到了' }).click();
  await expect(page.locator('.td[data-phase="spin"]')).toBeVisible();
});

test("猜歌名, two of them: whoever is up and the one across, and the phone's own back is a way out", async ({ page }) => {
  await songs(page);
  await table(page, { game: 'tune', how: 'duel' }, { sound: true });
  await page.getByRole('button', { name: '放歌' }).click();
  const pads = page.locator('.tg-stage .bz button');
  await expect(pads).toHaveCount(2, { timeout: 20_000 });
  await expect(pads.nth(0)).toContainText('Ann');
  await expect(pads.nth(1), "(this phone hasn't been told how they sit)").toContainText('对面的人');
  await expect(page.locator('.tg-stage .tb')).toHaveAttribute('data-step', 'play', { timeout: 15_000 });
  await settled(page);
  await pads.nth(1).click();
  await expect(page.locator('.tg-stage .tb-line')).toContainText('对面的人');
  await expect(page.locator('.tg-stage .fo button')).toHaveCount(4);
  await page.goBack();
  await expect(stage(page)).toBeHidden();
  await expect(page.locator('.td-guest-foot')).toContainText('没猜完');
  await expect(page.locator('.td[data-phase="card"]')).toBeVisible();
});

test("a drawing for one person's eyes: on the board there is a clock and nothing else", async ({ page }) => {
  await flat(page);
  await table(page, { game: 'draw', what: 'skin' }, { heat: 3 });
  await page.getByRole('button', { name: '开始画' }).click();
  await page.getByRole('button', { name: '掀开看看' }).click();
  await page.locator('.draw-choice').first().click();
  await expect(page.locator('.tg-draw')).toHaveAttribute('data-phase', 'ready');
  await page.getByRole('button', { name: '准备好了' }).click();
  await expect(page.locator('.tg-draw')).toHaveAttribute('data-phase', 'draw', { timeout: 15_000 });
  await expect(page.locator('.dg-pad')).toHaveCount(0);
  await page.getByRole('button', { name: '不玩了' }).click();
  await expect(page.locator('.tg-draw')).toHaveCount(0);
  await expect(page.locator('.td-guest-foot')).toContainText('没画完');
});

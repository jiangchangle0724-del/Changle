import type { Page } from '@playwright/test';
import { GUEST_DARES } from '../../src/data/truthGuests';
import { expect, NOW, test } from './fixtures';
import { ME, table } from './party';

/**
 * With a big screen at the table everything that is heard comes out of it, and the phones are silent (Steve, 2026-12-26:
 * 「联机大屏模式下，只应该大屏有声音」). Every sound a page starts is written down here, whatever plays it; the table goes by
 * the real rules. Who is quiet when: src/online/oneSound.ts. What may still sound on a phone, and why: tests/one-sound.test.ts.
 */
type Heard = { how: 'note' | 'clip' | 'player' | 'voice'; loop: boolean; secs: number };
type Ears = Window & { __heard: Heard[]; __stops: number };
/** Before the page's own scripts: music and sound on, and an ear at everything that can be heard. */
async function listen(page: Page, lang: 'zh' | 'en' = 'zh') {
  await page.route('**/api/time', route => route.fulfill({ json: { now: NOW } }));
  await page.addInitScript(l => {
    localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: l, sound: true, music: true, players: [], customPenalty: '' }));
    const w = window as unknown as Ears;
    w.__heard = [];
    w.__stops = 0;
    const heard = (how: Heard['how'], loop = false, secs = 0) => w.__heard.push({ how, loop, secs });
    for (const kind of [OscillatorNode, AudioBufferSourceNode, ConstantSourceNode] as unknown as { prototype: { start(...a: unknown[]): void } }[]) {
      const start = kind.prototype.start;
      kind.prototype.start = function (this: AudioBufferSourceNode, ...a: unknown[]) {
        // (one silent sample wakes a phone's sound; what is made into a file is heard by nobody)
        if (!(this.context instanceof OfflineAudioContext) && !(this.buffer && this.buffer.length < 2)) heard(this.buffer ? 'clip' : 'note', !!this.loop, this.buffer?.duration ?? 0);
        return start.apply(this, a);
      };
    }
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (!this.muted && !/^data:audio\/wav/.test(this.currentSrc || this.src)) heard('player');
      return play.call(this);
    };
    const speak = speechSynthesis.speak;
    Object.getPrototypeOf(speechSynthesis).speak = function (u: SpeechSynthesisUtterance) {
      if (u.text.trim() && u.volume) heard('voice');
      return speak.call(speechSynthesis, u);
    };
    const suspend = AudioContext.prototype.suspend;
    AudioContext.prototype.suspend = function () {
      w.__stops++;
      return suspend.call(this);
    };
  }, lang);
}
/** What the page has played since it was last asked. */
const heard = (page: Page) => page.evaluate(() => (window as unknown as Ears).__heard.splice(0));
const radio = (page: Page) => page.locator('html').getAttribute('data-radio');
/** A browser that lets nothing be heard before a tap, as most do. (The one the tests run in takes their looking at the page for one.) */
const shy = (page: Page) => page.addInitScript(() => {
  let tapped = false;
  addEventListener('pointerdown', () => (tapped = true), true);
  const { resume } = AudioContext.prototype;
  AudioContext.prototype.resume = function () {
    return tapped ? resume.call(this) : new Promise(() => {});
  };
  const state = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state')!.get!;
  Object.defineProperty(AudioContext.prototype, 'state', { get() { return tapped ? state.call(this) : 'suspended'; } });
});
/** The first touch, which lets a page sound (somewhere nothing happens). */
async function touch(page: Page) {
  await expect(page.locator('#shell')).toHaveCount(0);
  await page.waitForTimeout(300);
  await page.touchscreen.tap(195, 8);
}
type Does = Awaited<ReturnType<typeof table>>['does'];
/** An evening in ten seconds: cheers in the lobby, a game put on, its bottle turned, cheers again. */
async function evening(page: Page, does: Does) {
  does('p1', { a: 'react', r: 'cheers' });
  await page.waitForTimeout(400);
  does(ME, { a: 'start', game: 'truth' });
  await expect(page.locator('.lobby')).toHaveCount(0, { timeout: 10_000 });
  await page.waitForTimeout(1200);
  does(ME, { a: 'g', g: { x: 'spin' } });
  does('p2', { a: 'react', r: 'haha' });
  await page.waitForTimeout(1500);
}

test('no big screen: the phone sounds, and plays the music', async ({ page }) => {
  await listen(page);
  const { does } = await table(page, 'EARS');
  await page.goto('/t/EARS');
  await expect(page.locator('.lobby-actions .btn-primary')).toBeVisible();
  await touch(page);
  await expect.poll(() => radio(page), { timeout: 15_000 }).toMatch(/:/);
  await evening(page, does);
  expect((await heard(page)).length).toBeGreaterThan(20);
});

test('a big screen at the table: the phone makes no sound at all, in the lobby or in a game', async ({ page }) => {
  await listen(page);
  const { does, big } = await table(page, 'EARS', { tv: true });
  await page.goto('/t/EARS');
  await expect(page.locator('.lobby-actions .btn-primary')).toBeVisible();
  await touch(page);
  await evening(page, does);
  // its own buttons too
  await page.locator('.net-screen button:visible').first().tap();
  await page.waitForTimeout(500);
  expect(await heard(page)).toEqual([]);
  expect(await radio(page)).toBeNull();
  // the big screen is gone: a moment later (it may only have been opened again) the phone has its sound back
  big(false);
  await page.waitForTimeout(3000);
  does('p1', { a: 'react', r: 'cheers' });
  await page.waitForTimeout(500);
  expect(await heard(page), 'not at once').toEqual([]);
  await page.waitForTimeout(6000);
  await page.touchscreen.tap(195, 8);
  does('p2', { a: 'react', r: 'haha' });
  await expect.poll(async () => (await heard(page)).length).toBeGreaterThan(0);
});

test('the big screen sounds it, and tells the table while it can\'t be heard', async ({ page }) => {
  await listen(page);
  await shy(page);
  const { does, mutes } = await table(page, 'EARS', { tv: true });
  await page.goto('/tv/EARS');
  await expect(page.locator('#shell')).toHaveCount(0);
  await expect.poll(() => mutes.at(-1), { timeout: 10_000 }).toBe(true);
  await page.touchscreen.tap(190, 420);
  await expect.poll(() => mutes.at(-1)).toBe(false);
  await expect.poll(() => radio(page), { timeout: 15_000 }).toMatch(/:/);
  await evening(page, does);
  expect((await heard(page)).length).toBeGreaterThan(20);
});

test("木头人蹦迪: the song comes out of the big screen, from the first beat to the cut", async ({ page }) => {
  await listen(page);
  const { does } = await table(page, 'EARS', { tv: true });
  await page.goto('/tv/EARS');
  await touch(page);
  does(ME, { a: 'start', game: 'freeze' });
  await expect(page.locator('.tvfz.is-ready')).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => void ((window as unknown as Ears).__stops = 0));
  does(ME, { a: 'g', g: { x: 'go' } });
  await expect(page.locator('.tvfz.is-dance')).toBeVisible();
  await expect.poll(async () => (await heard(page)).some(x => x.loop && x.secs > 5), { timeout: 12_000 }).toBe(true);
  // (the sound is stopped and started once before a round. Taken for lost, that went round and round, and no note was heard)
  expect(await page.evaluate(() => (window as unknown as Ears).__stops)).toBeLessThan(3);
});

test('a dare that is 木头人: the big screen plays it, or their own phone if they put it there, and that is silent again after it', async ({ page }) => {
  await listen(page);
  const { does, asked, lay } = await table(page, 'EARS', { tv: true });
  /** what this phone has just asked the table for, played */
  const plays = async (x: string) => {
    const is = () => asked.findIndex(a => a.a === 'g' && (a.g as { x: string }).x === x);
    await expect.poll(is).toBeGreaterThan(-1);
    const [a] = asked.splice(is(), 1);
    does(ME, a);
    return a;
  };
  await page.goto('/t/EARS');
  await expect(page.locator('.lobby-actions .btn-primary')).toBeVisible();
  await touch(page);
  does(ME, { a: 'start', game: 'truth' });
  await expect(page.locator('.lobby')).toHaveCount(0, { timeout: 10_000 });
  lay({ phase: 'card', chosen: ME, kind: 'dare', prompt: 3000 + GUEST_DARES.findIndex(c => c.guest.game === 'freeze') });
  // (what has only just come up takes no tap: it was meant for what was there before)
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: '放音乐' }).tap();
  expect(await plays('show')).toMatchObject({ g: { on: 'tv' } });
  await expect(page.locator('.td-guest-foot')).toContainText('看电视');
  await page.waitForTimeout(1500);
  expect(await heard(page), "it is on the big screen: that's what is heard").toEqual([]);
  // nobody can see it there
  await page.getByRole('button', { name: '用我的手机放' }).tap();
  expect(await plays('show')).toMatchObject({ g: { on: 'phone' } });
  await expect(page.locator('.tg-stage')).toContainText('音乐一停就别动');
  await page.waitForTimeout(4000);
  expect((await heard(page)).length).toBeGreaterThan(20);
  expect(await radio(page), "its own song, and not the table's music").toBeNull();
  await page.locator('.tg-quit').tap();
  await plays('showOver');
  await expect(page.locator('.tg-stage')).toHaveCount(0);
  await page.waitForTimeout(300);
  await heard(page);
  does('p1', { a: 'react', r: 'cheers' });
  await page.getByRole('button', { name: '做到了' }).tap();
  await plays('done');
  await page.waitForTimeout(1500);
  expect(await heard(page)).toEqual([]);
  expect(await radio(page)).toBeNull();
});

for (const lang of ['zh', 'en'] as const)
  test(`${lang}: the host's phone says that the big screen can't be heard yet`, async ({ page }) => {
    await listen(page, lang);
    const { does, big } = await table(page, 'EARS', { tv: true });
    await page.goto('/t/EARS');
    await expect(page.locator('.lobby-actions .btn-primary')).toBeVisible();
    const says = lang === 'zh' ? '大屏还没有声音' : 'The big screen is silent';
    await expect(page.getByText(says)).toHaveCount(0);
    big(true, true);
    await expect(page.getByText(says)).toBeVisible();
    does(ME, { a: 'start', game: 'truth' });
    await expect(page.locator('.lobby')).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator('.is-unheard')).toContainText(says);
    big(true);
    await expect(page.locator('.is-unheard')).toHaveCount(0);
  });

test('at the door: no music before it sits, and not a sound when a big screen is there', async ({ page }) => {
  await listen(page);
  await table(page, 'EARS', { tv: true });
  await page.addInitScript(() => (localStorage.removeItem('lazysusan.name'), sessionStorage.clear()));
  // (the table's own page comes after the music could: its first beats used to slip out in between)
  await page.route(/\/assets\/OnlineRoom-[^/]*\.js$/, async route => {
    await new Promise(ok => setTimeout(ok, 900));
    await route.fallback();
  });
  await page.goto('/t/EARS');
  const dice = page.locator('.dress-dice');
  await expect(dice).toBeVisible();
  await expect(page.locator('.join-card .btn-primary')).toBeEnabled();
  await dice.tap();
  await dice.tap();
  await page.waitForTimeout(2500);
  expect(await heard(page)).toEqual([]);
  expect(await radio(page)).toBeNull();
});

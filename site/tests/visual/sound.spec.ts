import { expect, test, type Page } from "@playwright/test";

/**
 * An iPhone can lose the sound with the page in front all along (a notification, another tab), still saying it
 * plays: lib/audio/core.ts stops and starts it when nobody would hear that. No engine here loses it, so what is
 * checked is when it does so, on something that says it is an iPhone, and that it never does elsewhere.
 */
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";

async function listen(page: Page) {
  await page.addInitScript(() => {
    sessionStorage.setItem("changle.entered", "1");
    const w = window as unknown as { stops: number; later: number; sound?: AudioContext };
    w.stops = 0;
    w.later = 0;
    const now = Date.now.bind(Date);
    Date.now = () => now() + w.later;
    const { suspend } = AudioContext.prototype;
    AudioContext.prototype.suspend = function () {
      w.stops++;
      w.sound = this;
      return suspend.call(this);
    };
  });
  await page.goto("/");
  // (one more of us, in 开局: a button that answers with a sound; the first tap also lets the page be heard at all)
  await page.locator(".dock-join").tap();
  await page.locator(".way.is-one").tap();
  const more = page.locator(".crew-step").last();
  await more.tap();
  await page.waitForTimeout(700);
  const stops = () => page.evaluate(() => (window as unknown as { stops: number }).stops);
  /** another such tap, `ms` after the last one */
  const tapAfter = async (ms: number) => {
    // (the last sound rings out in the room: that takes as long as it takes)
    if (ms > 20_000) await page.waitForTimeout(2600);
    await page.evaluate((ms) => void ((window as unknown as { later: number }).later += ms), ms);
    await more.tap();
    await page.waitForTimeout(700);
  };
  return { stops, tapAfter };
}

test.describe("an iPhone", () => {
  test.use({ userAgent: IPHONE });
  test("starts its sound afresh after a silence, before the next one", async ({ page }) => {
    const { stops, tapAfter } = await listen(page);
    await tapAfter(0);
    const before = await stops();
    await tapAfter(1000);
    expect(await stops(), "sounds close together are left alone").toBe(before);
    await tapAfter(25_000);
    expect(await stops()).toBe(before + 1);
    expect(await page.evaluate(() => (window as unknown as { sound?: AudioContext }).sound?.state)).toBe("running");
    // the Control Center was pulled down over the page
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect.poll(stops).toBe(before + 2);
    // and a game starts with it fresh
    await page.locator(".start-go").tap();
    await expect(page.locator(".game-body")).toBeVisible();
    await expect.poll(stops).toBe(before + 3);
  });
});

/** how many contexts the page has made, and whether it says there's no sound */
async function counted(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { made: number };
    w.made = 0;
    window.AudioContext = class extends AudioContext {
      constructor(o?: AudioContextOptions) {
        super(o);
        w.made++;
      }
    };
  });
  return () => page.evaluate(() => (window as unknown as { made: number }).made);
}

test.describe("an iPhone, a game just opened", () => {
  test.use({ userAgent: IPHONE });
  test("the sound its first tap started isn't taken for lost while the game starts it again", async ({ page }) => {
    const made = await counted(page);
    // (stopping and starting takes a phone a while: longer than the look at whether it plays, which fell right in between)
    await page.addInitScript(() => {
      const { suspend } = AudioContext.prototype;
      AudioContext.prototype.suspend = function () {
        return suspend.call(this).then(() => new Promise((ok) => setTimeout(ok, 450)));
      };
    });
    await page.goto("/g/name-that-tune");
    // (the card is on the screen, in both languages, before the app is)
    await expect(page.locator("#shell")).toHaveCount(0);
    await page.locator(".way.is-one").tap();
    await page.locator(".start-go").tap();
    await expect(page.locator(".game-body")).toBeVisible();
    await page.waitForTimeout(2600);
    await expect(page.locator(".sound-nudge")).toHaveCount(0);
    // (nor is it thrown away and made anew at the next tap)
    await page.locator(".game-foot .btn, .game-body button").last().tap();
    await page.waitForTimeout(500);
    expect(await made()).toBe(1);
  });
  test("a swipe is no tap: nothing drops in over what was swiped", async ({ page }) => {
    const made = await counted(page);
    await page.goto("/");
    await page.locator("main").first().waitFor();
    await page.evaluate(() => {
      const at = document.querySelector("main") ?? document.body;
      for (const what of ["pointerdown", "pointercancel"]) at.dispatchEvent(new PointerEvent(what, { bubbles: true, pointerType: "touch" }));
      at.dispatchEvent(new Event("touchend", { bubbles: true }));
    });
    await page.waitForTimeout(200);
    expect(await made()).toBe(0);
    await page.evaluate(() => {
      const at = document.querySelector("main") ?? document.body;
      for (const what of ["pointerdown", "pointerup"]) at.dispatchEvent(new PointerEvent(what, { bubbles: true, pointerType: "touch" }));
    });
    await expect.poll(made).toBe(1);
  });
  test("nor does a shelf that turns under it ask for the page's first sound", async ({ page }) => {
    const made = await counted(page);
    await page.addInitScript(() => {
      sessionStorage.setItem("lazysusan.entered", "1");
      localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ lang: "zh", sound: true, players: ["Steve", "Mia", "Jay"].map((name, i) => ({ id: `p${i}`, name })) }));
    });
    await page.goto("/g/name-that-tune/play");
    const now = page.locator(".sl.is-now");
    await now.waitFor();
    // (the shelf lays itself out: until then a turn isn't the finger's)
    await page.waitForTimeout(800);
    const first = await now.innerText();
    await page.evaluate(() => {
      const row = document.querySelector(".crate-row")!;
      for (const what of ["pointerdown", "pointercancel"]) row.dispatchEvent(new PointerEvent(what, { bubbles: true, pointerType: "touch" }));
      row.scrollBy({ left: row.clientWidth * 0.6 });
      row.dispatchEvent(new Event("touchend", { bubbles: true }));
    });
    await expect.poll(() => now.innerText()).not.toBe(first);
    expect(await made()).toBe(0);
  });
});

test("nowhere else is the sound ever stopped", async ({ page }) => {
  const { stops, tapAfter } = await listen(page);
  await tapAfter(25_000);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.waitForTimeout(300);
  expect(await stops()).toBe(0);
});

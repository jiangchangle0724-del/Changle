// 拖着涂 (2026-12-02), as When2meet, Crab Fit and Timeful let people drag over many slots: a press
// that moves on paints the block from its slot to where it is, all as a tap makes the first. A
// mouse drags at once; a finger holds still first, so a swipe still scrolls the page.
import { expect, test, type Page } from "@playwright/test";
import { at, cell, join, make, phone, saved } from "./helpers";

const centre = async (page: Page, n: number) => {
  const box = (await cell(page, n).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
/** The slots of the grid marked so, by their place. */
const marked = (page: Page, as: string) => page.locator(".grid .cell").evaluateAll((els, as) => els.flatMap((el, i) => (el.getAttribute("data-mine") === as ? [i] : [])), as);
const block = (days: number[], parts: ("dawn" | "morning" | "noon" | "afternoon" | "eve")[]) => days.flatMap((d) => parts.map((p) => at(d, p))).sort((a, b) => a - b);
/** Wait for the page to stop scrolling (a swipe flings it on a while). */
const settle = async (page: Page) => {
  let last = -1;
  await expect
    .poll(
      async () => {
        const now = await page.evaluate(() => scrollY);
        const still = now === last;
        last = now;
        return still;
      },
      { intervals: [150] },
    )
    .toBe(true);
};
/** Scroll the grid's first days into the window (it starts below the fold of a phone). */
const toGrid = (page: Page) => page.locator(".grid").evaluate((el) => el.scrollIntoView({ block: "start" }));

test("a mouse drags a block free, again to could-move, and it can be taken back", async ({ browser }) => {
  const page = await phone(browser);
  const { url } = await make(page, "周末火锅");
  await join(page, url, "Steve");
  const undo = page.locator(".toast .link-btn");
  await toGrid(page);

  // three days of noon, afternoon and evening
  let from = await centre(page, at(0, "noon"));
  let to = await centre(page, at(2, "eve"));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  // while it paints, the block is ringed and shows what it will be; the rest steps back
  await expect(page.locator(".cell[data-paint]")).toHaveCount(9);
  await expect(page.locator(".grid")).toHaveAttribute("data-painting", "");
  await page.mouse.up();
  await expect(page.locator(".cell[data-paint]")).toHaveCount(0);
  await expect(page.locator(".grid")).not.toHaveAttribute("data-painting", "");
  expect(await marked(page, "yes")).toEqual(block([0, 1, 2], ["noon", "afternoon", "eve"]));
  await expect(page.locator(".toast")).toContainText("涂上了 9 格有空");
  await saved(page);

  // from a free slot the drag goes on round, as a tap would: could move things
  await toGrid(page);
  from = await centre(page, at(1, "eve"));
  to = await centre(page, at(2, "afternoon"));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  expect(await marked(page, "maybe")).toEqual(block([1, 2], ["afternoon", "eve"]));
  await expect(page.locator(".toast")).toContainText("涂上了 4 格「可以调」");
  // undo brings back the free ones
  await undo.click();
  expect(await marked(page, "maybe")).toEqual([]);
  expect(await marked(page, "yes")).toEqual(block([0, 1, 2], ["noon", "afternoon", "eve"]));
  await saved(page);

  // a press that never leaves its slot is a tap, as ever
  await cell(page, at(4, "morning")).click();
  await expect(cell(page, at(4, "morning"))).toHaveAttribute("data-mine", "yes");
  await expect(page.locator(".toast")).not.toContainText("涂上了");
  await saved(page);
  // and all of it is what the server has after a reload
  await page.reload();
  await expect.poll(() => marked(page, "yes")).toEqual([...block([0, 1, 2], ["noon", "afternoon", "eve"]), at(4, "morning")].sort((a, b) => a - b));
});

test("a quick fill lights its slots up one after another", async ({ browser }) => {
  const page = await phone(browser);
  const { url } = await make(page, "周末火锅");
  await join(page, url, "Steve");
  await page.locator(".quick button").filter({ hasText: "晚上都行" }).click();
  const waits = await page.locator(".grid .cell[data-wave]").evaluateAll((els) => els.map((el) => parseInt(getComputedStyle(el).getPropertyValue("--wave"))));
  expect(waits.length).toBeGreaterThan(5);
  // down the days, each evening a little later than the one before, up to a last
  expect(waits[1]).toBeGreaterThan(waits[0]);
  expect(Math.max(...waits)).toBeLessThanOrEqual(480);
  expect(new Set(waits).size).toBeGreaterThan(3);
  await expect(page.locator(".grid .cell[data-wave]")).toHaveCount(0, { timeout: 3000 });
});

test.describe("a finger", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "real touches are sent through Chrome's own input");

  /** Real touches, as a phone sends them: the page scrolls and long-presses as it would. */
  const touches = async (page: Page) => {
    const cdp = await page.context().newCDPSession(page);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    return {
      async drag(from: { x: number; y: number }, to: { x: number; y: number }, holdMs: number, steps = 10) {
        await send("touchStart", from.x, from.y);
        if (holdMs) await page.waitForTimeout(holdMs);
        for (let i = 1; i <= steps; i++) await send("touchMove", from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
        return () => send("touchEnd");
      },
    };
  };

  test("held still, then dragged, paints and doesn't scroll; a swipe scrolls and paints nothing", async ({ browser }) => {
    const page = await phone(browser);
    const { url } = await make(page, "周末火锅");
    await join(page, url, "Steve");
    await toGrid(page);
    const finger = await touches(page);

    // a swipe up: the page scrolls, nothing is marked
    const before = await page.evaluate(() => scrollY);
    let from = await centre(page, at(3, "noon"));
    let lift = await finger.drag(from, { x: from.x, y: from.y - 160 }, 0, 6);
    await lift();
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before);
    expect(await marked(page, "yes")).toEqual([]);

    // hold still, then down the evening column for three days
    await settle(page);
    await toGrid(page);
    await settle(page);
    from = await centre(page, at(1, "eve"));
    const to = await centre(page, at(3, "eve"));
    const still = await page.evaluate(() => scrollY);
    lift = await finger.drag(from, to, 450);
    await expect(page.locator(".cell[data-paint]")).toHaveCount(3);
    await lift();
    expect(await page.evaluate(() => scrollY)).toBe(still);
    expect(await marked(page, "yes")).toEqual(block([1, 2, 3], ["eve"]));
    await expect(page.locator(".toast")).toContainText("涂上了 3 格有空");
    await saved(page);

    // held and let go without moving: a tap, once
    from = await centre(page, at(5, "morning"));
    lift = await finger.drag(from, from, 450, 1);
    await lift();
    await expect(cell(page, at(5, "morning"))).toHaveAttribute("data-mine", "yes");
    await page.waitForTimeout(700);
    await expect(cell(page, at(5, "morning"))).toHaveAttribute("data-mine", "yes");
  });

  test("dragged to the bottom of the window, the page scrolls along and the block grows", async ({ browser }) => {
    const page = await phone(browser);
    const { url } = await make(page, "周末火锅");
    await join(page, url, "Steve");
    await toGrid(page);
    const finger = await touches(page);
    const from = await centre(page, at(0, "eve"));
    const bottom = await page.evaluate(() => innerHeight - 6);
    const before = await page.evaluate(() => scrollY);
    const lift = await finger.drag(from, { x: from.x, y: bottom }, 450, 12);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 100);
    await lift();
    const free = await marked(page, "yes");
    expect(free.length).toBeGreaterThan(4);
    expect(free.every((n) => n % 5 === 4)).toBe(true);
  });
});

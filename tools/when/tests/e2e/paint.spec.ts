// 划过去 (2026-12-21, after When2meet's and Timeful's dragging): a swipe across the grid paints every
// cell it passes with the brush in hand; up and down scrolls the page as ever; held still first, a
// finger paints any way. A mouse paints at once. Painted cells side by side run into one shape.
import { expect, test, type Page } from "@playwright/test";
import type { Day, Part } from "../../src/engine";
import { ahead, closePhones, done, edit, on, open, plan, said, savedAs, slot } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);
const centre = async (page: Page, day: Day, part: Part) => {
  const box = (await slot(page, day, part).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
/** What is marked on the grid now. */
const marked = (page: Page) => page.locator(".grid-fill .cell").evaluateAll((els) => Object.fromEntries(els.flatMap((el) => (el.getAttribute("data-mine") === "no" ? [] : [[(el as HTMLElement).dataset.slot, el.getAttribute("data-mine") === "yes" ? 2 : 1]]))));

test("a mouse paints a block, with either brush, and takes it back", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: {} } });
  const page = await open(browser, p, "Steve");
  await edit(page);
  const drag = async (from: [Day, Part], to: [Day, Part]) => {
    const [a, b] = [await centre(page, ...from), await centre(page, ...to)];
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
  };
  // three days of noon, afternoon and evening; while it goes the bar says which, and shows them
  await drag([days[1], "noon"], [days[3], "eve"]);
  await expect(page.locator(".cell[data-under]")).toHaveCount(9);
  await expect(said(page)).toContainText("中午到晚上");
  await expect(said(page)).toContainText("有空");
  await page.mouse.up();
  await expect(page.locator(".cell[data-under]")).toHaveCount(0);
  expect(await marked(page)).toEqual(on(days, "noon:1-3 afternoon:1-3 eve:1-3"));
  await expect(said(page)).toContainText("填了 9 格");
  // side by side they are one shape: the middle one runs into all its neighbours
  await expect(slot(page, days[2], "afternoon").locator(".paint")).toHaveAttribute("data-join", "rlbtc");
  await savedAs(request, p.code, "Steve", on(days, "noon:1-3 afternoon:1-3 eve:1-3"));

  // the other brush over part of it
  await page.getByRole("radio", { name: "尽量来" }).click();
  await drag([days[2], "afternoon"], [days[3], "eve"]);
  await page.mouse.up();
  expect(await marked(page)).toEqual({ ...on(days, "noon:1-3 afternoon:1-3 eve:1-3"), ...on(days, "afternoon?:2,3 eve?:2,3") });
  await page.getByRole("button", { name: "撤销" }).click();
  expect(await marked(page)).toEqual(on(days, "noon:1-3 afternoon:1-3 eve:1-3"));

  // begun on a cell the brush would clear, a stroke clears
  await page.getByRole("radio", { name: "有空" }).click();
  await drag([days[1], "eve"], [days[3], "eve"]);
  await expect(said(page)).toContainText("去掉");
  await page.mouse.up();
  expect(await marked(page)).toEqual(on(days, "noon:1-3 afternoon:1-3"));
  await savedAs(request, p.code, "Steve", on(days, "noon:1-3 afternoon:1-3"));
});

test("what one tap fills lights up one after another", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: {} } });
  const page = await open(browser, p, "Steve");
  await edit(page);
  await page.getByRole("button", { name: "晚上都行" }).click();
  const waits = await page.locator('.cell[data-slot$=":eve"] .paint').evaluateAll((els) => els.map((el) => parseFloat((el as HTMLElement).style.animationDelay || "0")));
  expect(waits).toHaveLength(7);
  for (let i = 1; i < 7; i++) expect(waits[i]).toBeGreaterThan(waits[i - 1]);
  expect(Math.max(...waits)).toBeLessThanOrEqual(420);
});

test.describe("a finger", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "real touches are sent through Chrome's own input");

  /** Real touches, as a phone sends them: the page scrolls and long-presses as it would. */
  const finger = async (page: Page) => {
    const cdp = await page.context().newCDPSession(page);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", at?: { x: number; y: number }) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [at] : [] });
    return {
      async drag(from: { x: number; y: number }, to: { x: number; y: number }, holdMs = 0, steps = 10) {
        await send("touchStart", from);
        if (holdMs) await page.waitForTimeout(holdMs);
        for (let i = 1; i <= steps; i++) {
          await send("touchMove", { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps });
          await page.waitForTimeout(12);
        }
        return () => send("touchEnd");
      },
    };
  };

  test("across paints; up and down scrolls and paints nothing; held still first, any way paints", async ({ browser, request }) => {
    // two weeks on a small phone: there is something to scroll
    const two = ahead(14);
    const p = await plan(request, "周末火锅", { days: two });
    const page = await open(browser, p, undefined, { viewport: { width: 390, height: 664 } });
    const touch = await finger(page);

    // across the evenings, and a little down as a thumb goes: still a swipe, and the page stays put
    const [a, b] = [await centre(page, two[2], "noon"), await centre(page, two[5], "noon")];
    let lift = await touch.drag(a, { x: b.x, y: b.y + 12 });
    await expect(page.locator(".cell[data-under]")).toHaveCount(4);
    await lift();
    expect(await marked(page)).toEqual(on(two, "noon:2-5"));
    expect(await page.evaluate(() => scrollY)).toBe(0);

    // up: the page scrolls, nothing is marked
    lift = await touch.drag(a, { x: a.x + 6, y: a.y - 170 }, 0, 6);
    await lift();
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(40);
    expect(await marked(page)).toEqual(on(two, "noon:2-5"));
    await page.waitForTimeout(700);

    // held still, then down a day: three periods of it, and the page stays where it was
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(200);
    const [c, d] = [await centre(page, two[0], "morning"), await centre(page, two[0], "afternoon")];
    lift = await touch.drag(c, d, 420);
    await expect(page.locator(".cell[data-under]")).toHaveCount(3);
    await lift();
    expect(await page.evaluate(() => scrollY)).toBe(0);
    expect(await marked(page)).toEqual(on(two, "noon:2-5 morning:0 noon:0 afternoon:0"));

    // held and let go without moving is a tap, once
    lift = await touch.drag(await centre(page, two[1], "morning"), await centre(page, two[1], "morning"), 420, 1);
    await lift();
    await expect(slot(page, two[1], "morning")).toHaveAttribute("data-mine", "yes");
    await page.waitForTimeout(600);
    await expect(slot(page, two[1], "morning")).toHaveAttribute("data-mine", "yes");
    await expect(done(page)).toHaveText("填好了");
  });
});

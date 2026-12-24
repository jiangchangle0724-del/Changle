// A phone's keyboard comes up over the page: the page keeps its size, and less of it is seen. A sheet
// with a field in it stands on the keys (src/client/keys.ts, 2026-12-22: a real iPhone showed that who
// you are was asked for from behind them). There is no keyboard here, so the page is told of one.
import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";
import { ahead, closePhones, closeSheet, done, manage, on, open, phone, plan, sheet, slot, stateOf, type Plan } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(3);
type Told = { keyboard: (covers: number, above?: number) => void };

/** A phone that says how much of the page its keyboard covers, and how far down what it shows has moved. */
async function typing(browser: Browser, p: Plan, viewport: { width: number; height: number }, who?: string): Promise<Page> {
  const page = await phone(browser, { viewport });
  await covered(page);
  if (who) await page.addInitScript(([code, key]) => localStorage.setItem(`when.k.${code}`, key), [p.code, who === "host" ? p.host : p.keys[who]]);
  await page.goto(p.url);
  return page;
}
/** From the next page on, this one has a keyboard that `keyboard` brings up. */
const covered = (page: Page) =>
  page.addInitScript(() => {
    let [covers, above] = [0, 0];
    const view = Object.defineProperties(new EventTarget(), {
      height: { get: () => innerHeight - covers },
      width: { get: () => innerWidth },
      offsetTop: { get: () => above },
      offsetLeft: { value: 0 },
      scale: { value: 1 },
    });
    Object.defineProperty(window, "visualViewport", { configurable: true, value: view });
    (window as unknown as Told).keyboard = (px, moved = 0) => (([covers, above] = [px, moved]), view.dispatchEvent(new Event("resize")));
  });
const keyboard = (page: Page, covers: number, above = 0) => page.evaluate(([covers, above]) => (window as unknown as Told).keyboard(covers, above), [covers, above]);

/** The whole of it can be seen, from `from` down to `to`, once the sheet has stopped moving. */
const within = async (what: Locator, from: number, to: number) =>
  expect
    .poll(async () => {
      const box = await what.boundingBox();
      return box && (box.y >= from - 0.5 && box.y + box.height <= to + 0.5 ? "seen" : `${Math.round(box.y)}–${Math.round(box.y + box.height)}, not in ${from}–${to}`);
    }, String(what))
    .toBe("seen");
const field = (page: Page) => sheet(page).locator("input, textarea").first();
const go = (page: Page) => sheet(page).locator(".btn").last();
const foot = async (page: Page) => expect.poll(async () => sheet(page).evaluate((el) => Math.round(el.getBoundingClientRect().bottom)));

/** A page's height with a phone's bars showing, and what an iPhone's keyboard, with the row of buttons over it, covers of that. */
const PHONES = [
  { width: 390, height: 664, covers: 380 },
  { width: 375, height: 553, covers: 304 },
  { width: 320, height: 568, covers: 304 },
] as const;

for (const { covers, ...viewport } of PHONES)
  test(`who you are is asked over the keyboard, ${viewport.width} × ${viewport.height}`, async ({ browser, request }) => {
    const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0") } });
    const page = await typing(browser, p, viewport);
    await slot(page, days[0], "eve").click();
    await done(page).click();
    await expect(field(page)).toBeFocused();
    await keyboard(page, covers);
    for (const part of [sheet(page).getByRole("heading"), sheet(page).locator(".icon-btn"), field(page), go(page)]) await within(part, 0, viewport.height - covers);
    // one of the browser's own bars coming or going isn't a keyboard: the sheet is at the foot of the page again
    await keyboard(page, 50);
    await (await foot(page)).toBe(viewport.height);
    await keyboard(page, covers);
    await (await foot(page)).toBe(viewport.height - covers);
    await field(page).fill("小北");
    await go(page).click();
    await expect(page.locator(".everyone")).toBeVisible();
    await expect.poll(async () => (await stateOf(request, p.code)).people.map((x) => x.name)).toContain("小北");
  });

test("someone who isn't on the host's list sees where to write their name, under the names", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, invited: ["佳佳", "老王", "阿杰", "思思", "大刘"] });
  const page = await typing(browser, p, { width: 375, height: 553 });
  await slot(page, days[0], "eve").click();
  await done(page).click();
  await field(page).click();
  await keyboard(page, 304);
  for (const part of [sheet(page).getByText("不在上面？写你的名字"), field(page), go(page)]) await within(part, 0, 249);
});

// a small iPhone; and an Android phone, where more is left over the keys, but not enough for all of it
for (const [size, covers] of [
  [{ width: 375, height: 553 }, 304],
  [{ width: 411, height: 783 }, 312],
] as const)
  test(`so is everything else that's typed, ${size.width} × ${size.height}`, async ({ browser, request }) => {
    const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 佳佳: on(days, "eve:0") }, host: "Steve" });
    const left = size.height - covers;
    const seen = async (page: Page) => {
      await keyboard(page, covers);
      for (const part of [sheet(page).getByRole("heading"), field(page), go(page)]) await within(part, 0, left);
    };
    const shut = async (page: Page) => (await keyboard(page, 0), await closeSheet(page));

    const guest = await typing(browser, p, size);
    await guest.getByRole("button", { name: "说一句" }).click();
    await seen(guest);
    await field(guest).fill("晚上都行");
    // what it was understood as is right under it, and the phrases to add come after that
    await within(sheet(guest).locator(".say-heard .hint"), 0, left - 72);
    await expect(sheet(guest).locator(".say-heard .hint")).toContainText("填好以后");
    await shut(guest);

    const host = await typing(browser, p, size, "host");
    await expect(host.locator(".everyone")).toBeVisible();
    await manage(host, /^替人代填/);
    await seen(host);
    await shut(host);
    await manage(host, /^要请谁/);
    await seen(host);
    await field(host).fill(["佳佳", "老王", "阿杰", "思思", "大刘", "安妮"].join("\n"));
    await seen(host);
    await shut(host);
    await manage(host, /^去哪儿/);
    await seen(host);
    await shut(host);

    const other = await typing(browser, p, size, "佳佳");
    await other.getByRole("button", { name: "我是发起人" }).click();
    await seen(other);
  });

test("where the browser has moved what it shows, the sheet is in that", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, invited: ["佳佳", "老王", "阿杰", "思思", "大刘", "安妮", "小吴", "阿May"] });
  const page = await typing(browser, p, { width: 390, height: 664 });
  await slot(page, days[0], "eve").click();
  await done(page).click();
  await field(page).click();
  // 284 of the page are seen, from 200 down; then from the very foot of it
  for (const above of [200, 380]) {
    await keyboard(page, 380, above);
    await (await foot(page)).toBe(above + 284);
    for (const part of [sheet(page).getByRole("heading"), field(page), go(page)]) await within(part, above, above + 284);
  }
});

test("what went wrong is said over the keyboard too, and not over the field or its button", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days });
  const page = await typing(browser, p, { width: 375, height: 553 });
  await slot(page, days[0], "eve").click();
  await done(page).click();
  await keyboard(page, 304);
  await field(page).fill("小北");
  // no signal: the sheet says so itself, between the two (sent with the keyboard's own key, which leaves it up)
  await page.route("**/me", (route) => route.abort());
  await field(page).press("Enter");
  const told = sheet(page).getByRole("alert");
  await expect(told).toHaveText("没存上，会自动再试");
  for (const part of [field(page), told, go(page)]) await within(part, 0, 249);
  // the table is full: a notice does, over the title
  await page.unroute("**/me");
  await page.route("**/me", (route) => route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "full" }) }));
  const toast = page.locator(".toast");
  await expect(toast).toBeVisible();
  await within(toast, 0, (await field(page).boundingBox())!.y);
  await expect(told).toHaveCount(0);
});

test("a phone on its side: the field and its button side by side over the keyboard", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days });
  const page = await typing(browser, p, { width: 844, height: 340 });
  await slot(page, days[0], "eve").click();
  await done(page).click();
  // (255: an iPhone's, with Safari's bar over the page)
  for (const covers of [0, 200, 255]) {
    await keyboard(page, covers);
    for (const part of [field(page), go(page)]) await within(part, 0, 340 - covers);
  }
});

for (const { covers, ...viewport } of PHONES)
  test(`a city is typed over the keyboard, with what's found under it, ${viewport.width} × ${viewport.height}`, async ({ browser }) => {
    const page = await phone(browser, { viewport, timezoneId: "America/Vancouver" });
    await covered(page);
    await page.goto("/when/");
    await page.locator(".wheel").getByRole("button", { name: "视频聊天" }).click();
    const [title, chips] = [sheet(page).locator("h2"), sheet(page).locator(".city-list:not([data-away]) .chip")];
    await expect(go(page)).toBeVisible();
    await field(page).click();
    await keyboard(page, covers);
    const left = viewport.height - covers;
    // the question, the field and the first cities are there at once, none of them under another
    await within(title, 0, left);
    await within(field(page), 0, left);
    await within(chips.nth(1), 0, left);
    await expect.poll(async () => (await chips.nth(1).boundingBox())!.y - (await field(page).boundingBox())!.y - (await field(page).boundingBox())!.height).toBeGreaterThanOrEqual(0);
    await expect(go(page)).toBeHidden();
    await field(page).fill("哈尔");
    await expect(chips).toHaveText(["哈尔滨"]);
    await within(chips.first(), 0, left);
    // tapped, the keyboard goes, and what came of it and the button are back
    await chips.first().click();
    await expect(field(page)).not.toBeFocused();
    await keyboard(page, 0);
    await expect(sheet(page)).toContainText("你这边 7–8 点、16–23 点，大家都醒着");
    await within(go(page), 0, viewport.height);
    // a city that's tapped with nothing typed sends it away as well
    await field(page).click();
    await keyboard(page, covers);
    await chips.nth(2).click();
    await expect(field(page)).not.toBeFocused();
  });

test("where a keyboard makes the page itself smaller (WeChat), a city is typed as well", async ({ browser }) => {
  const page = await phone(browser, { viewport: { width: 390, height: 753 }, timezoneId: "America/Vancouver" });
  await page.goto("/when/");
  await page.locator(".wheel").getByRole("button", { name: "视频聊天" }).click();
  await field(page).click();
  await page.setViewportSize({ width: 390, height: 380 });
  await field(page).fill("加拿大");
  const chips = sheet(page).locator(".city-list:not([data-away]) .chip");
  await within(field(page), 0, 380);
  await within(chips.nth(3), 0, 380);
  await expect(go(page)).toBeHidden();
  await chips.nth(1).click();
  await page.setViewportSize({ width: 390, height: 753 });
  await expect(sheet(page).locator("h2 small")).toHaveText("温哥华、多伦多");
  await within(go(page), 0, 753);
});

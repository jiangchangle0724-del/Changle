// Every screen at the sizes people really have, in both languages, with the browser's text as it is
// and half as large again: nothing wider than the phone, every button a thumb's size, no word
// running out of its column. And WeChat's old browser, which won't let a page copy.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { ACTIVITIES, addDays, placesAt, vancouverDay } from "../../src/engine";
import { WECHAT, act, ahead, closePhones, closeSheet, day, done, edit, fits, on, open, plan, sheet, slot, thumbs, type Plan } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);
const NAMES = Array.from({ length: 8 }, (_, i) => `老朋友${i + 1} Long Name`);
const TITLE = "周末火锅和桌游，顺便看个电影 Hot pot and board games";
const everyone = Object.fromEntries(NAMES.map((name, i) => [name, on(days, `eve:1 noon:${i % 7} afternoon?:${(i + 3) % 7}`)]));

/** The words over the columns and beside the rows stay inside them, and so do the names on the chips. */
async function uncrowded(page: Page) {
  const crowded = await page.evaluate(() => {
    const out: string[] = [];
    for (const words of document.querySelectorAll<HTMLElement>(".grid-day-in > *, .grid-part-in > *, .cell-n, .brush, .btn, .chip, .tile, h1, h2")) {
      // (not what's only for a screen reader, nor a title that ends in "…" when it has to)
      if (words.closest("[aria-hidden=true]") || words.offsetWidth < 2 || words.classList.contains("grid-dot") || getComputedStyle(words).textOverflow === "ellipsis") continue;
      const range = document.createRange();
      range.selectNodeContents(words);
      const [is, room] = [range.getBoundingClientRect(), (words.closest(".grid-day, .grid-part, .cell") ?? words).getBoundingClientRect()];
      if (is.width > room.width + 1.5) out.push(`${words.className || words.tagName} "${words.textContent}": ${Math.round(is.width)} > ${Math.round(room.width)}`);
    }
    // what's written on the ticket stays on it, the huge date too
    for (const words of document.querySelectorAll<HTMLElement>(".ticket-card h1, .ticket-num, .ticket-side > *, .ticket-hours, .ticket-card .places li > *, .ticket-who > span, .starts-q")) {
      const range = document.createRange();
      range.selectNodeContents(words);
      const [is, card] = [range.getBoundingClientRect(), words.closest(".ticket-card")!.getBoundingClientRect()];
      if (is.width > 2 && (is.left < card.left - 0.5 || is.right > card.right + 0.5)) out.push(`${words.className || words.tagName} "${words.textContent}" leaves the ticket: ${Math.round(is.left - card.left)}, ${Math.round(card.right - is.right)}`);
    }
    return out;
  });
  expect(crowded).toEqual([]);
}
const look = async (page: Page) => {
  await fits(page);
  await thumbs(page);
  await uncrowded(page);
};
/** A phone whose browser shows text this much larger, set before the page opens, as a browser does. */
const phoneOf = async (browser: Browser, p: Plan, who: string | undefined, options: { viewport: { width: number; height: number }; locale: string }, text: string) => {
  const page = await open(browser, p, who, options);
  if (text === "100%") return page;
  await page.addInitScript((size) => {
    const set = () => document.documentElement && ((document.documentElement.style.fontSize = size), true);
    if (!set()) new MutationObserver((_, seen) => set() && seen.disconnect()).observe(document, { childList: true });
  }, text);
  await page.reload();
  await expect(page.locator(".fill, .everyone, .ticket").first()).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe("24px");
  return page;
};

for (const viewport of [
  { width: 320, height: 568 },
  { width: 390, height: 664 },
  { width: 430, height: 932 },
])
  for (const locale of ["zh-CN", "en-CA"])
    for (const text of ["100%", "150%"])
      test(`${viewport.width} × ${viewport.height}, ${locale.slice(0, 2)}, text at ${text}: every screen fits`, async ({ browser, request }) => {
        test.slow();
        const zh = locale === "zh-CN";
        const p = await plan(request, TITLE, { days, people: everyone, host: NAMES[0], invited: [...NAMES, "还没来的朋友 Someone Else"] });
        // someone new, filling in, and saying who they are
        const guest = await phoneOf(browser, p, undefined, { viewport, locale }, text);
        await look(guest);
        await slot(guest, days[1], "eve").click();
        await expect(guest.locator(".foot-link")).toBeVisible();
        await look(guest);
        await guest.locator(".foot-link").click();
        await look(guest);
        await closeSheet(guest);
        await done(guest).click();
        await expect(sheet(guest)).toBeVisible();
        await look(guest);
        await guest.context().close();
        // a guest who's done: what happens next, and telling the group, its button in sight however long the words
        const told = await phoneOf(browser, p, NAMES[1], { viewport, locale }, text);
        await look(told);
        await done(told).click();
        await expect(sheet(told).locator(".sheet-foot .btn")).toBeInViewport({ ratio: 1 });
        await look(told);
        await told.context().close();
        // the host: everyone's table and times, the tools, passing it on, a time, the ticket
        const host = await phoneOf(browser, p, "host", { viewport, locale }, text);
        await look(host);
        await edit(host);
        await look(host);
        await done(host).click();
        for (const open of [
          () => host.getByRole("button", { name: zh ? "管理" : "Manage", exact: true }).click(),
          () => host.getByRole("button", { name: zh ? "发到群里" : "Tell the group" }).click(),
          () => host.locator(".person").nth(2).click(),
          () => host.locator(".grid-all .cell[data-best]").click(),
        ]) {
          await open();
          await expect(sheet(host)).toBeVisible();
          await look(host);
          await closeSheet(host);
        }
        await act(request, p, { do: "settle", slot: `${days[1]}:eve`, from: 1170, to: 1350 });
        await expect(host.locator(".ticket")).toBeVisible();
        await look(host);
        // a friend who opens it only now, with a start time being asked about: the one thing to do is in sight
        await act(request, p, { do: "starts", times: [1170, 1200, 1230, 1260] });
        const late = await phoneOf(browser, p, undefined, { viewport, locale }, text);
        await expect(late.locator(".starts-times button")).toHaveCount(4);
        await expect(late.locator(".set-foot .btn")).toBeInViewport({ ratio: 1 });
        await look(late);
        await late.locator(".set-foot .btn").click();
        await sheet(late).locator(".who").first().click();
        await expect(sheet(late)).toHaveCount(0);
        await late.locator(".ticket-who").click();
        await expect(sheet(late).locator(".slot-mine")).toBeVisible();
        await look(late);
      });

// "Today" is the longest word over a column, and only there on the day itself.
test("today's name stays in its column on every phone, in large text too", async ({ browser, request }) => {
  const p = await plan(request, TITLE, { days: [day(0), ...ahead(6)], people: { 佳佳: on(days, "eve:1") } });
  for (const width of [320, 360, 390, 430])
    for (const locale of ["zh-CN", "en-CA"])
      for (const text of ["100%", "150%"]) {
        const page = await phoneOf(browser, p, undefined, { viewport: { width, height: 664 }, locale }, text);
        await expect(page.locator(".grid-day[data-today] small")).toHaveText(locale === "zh-CN" ? "今天" : "Today");
        await uncrowded(page);
        await page.context().close();
      }
});

// A call between places has the most to say: hours to the quarter and a new day halfway down beside
// the grid, whose clock it is over it, and every place's own time on the ticket.
const PLACES = ["vancouver", "sanfrancisco", "mexicocity", "saopaulo", "toronto", "halifax", "winnipeg"];
for (const locale of ["zh-CN", "en-CA"])
  for (const text of ["100%", "150%"])
    test(`a call between seven places, on a small phone in Nepal, ${locale.slice(0, 2)}, text at ${text}: every screen fits`, async ({ browser, request }) => {
      test.slow();
      const zh = locale === "zh-CN";
      const options = { viewport: { width: 320, height: 568 }, locale, timezoneId: "Asia/Kathmandu" };
      const p = await plan(request, TITLE, { days: ahead(6), places: PLACES, people: everyone, host: NAMES[0] });
      const guest = await phoneOf(browser, p, undefined, options, text);
      await look(guest);
      await guest.locator(".grid-fill .cell").nth(8).click();
      await guest.locator(".foot-link").click();
      await look(guest);
      await closeSheet(guest);
      await guest.locator(".whose").click();
      await look(guest);
      await guest.context().close();
      const host = await phoneOf(browser, p, "host", options, text);
      await look(host);
      for (const open of [
        () => host.getByRole("button", { name: zh ? "管理" : "Manage", exact: true }).click(),
        () => host.locator(".person").nth(2).click(),
        () => host.locator(".grid-all .cell[data-best]").click(),
      ]) {
        await open();
        await expect(sheet(host)).toBeVisible();
        await look(host);
        await closeSheet(host);
      }
      await act(request, p, { do: "settle", slot: `${days[1]}:afternoon`, from: 870, to: 1050 });
      await expect(host.locator(".ticket")).toBeVisible();
      // (whose clocks read the same share a line: Toronto and Winnipeg in winter, others in summer)
      await expect(host.locator(".places li")).toHaveCount(placesAt({ grain: "periods", places: PLACES }, "en", days[1], "afternoon", 870, 1050).length);
      await look(host);
      await act(request, p, { do: "starts", times: [870, 885, 900, 930] });
      await expect(host.locator(".starts-times button")).toHaveCount(4);
      await look(host);
    });

for (const locale of ["zh-CN", "en-CA"])
  test(`the home page fits every size, ${locale.slice(0, 2)}`, async ({ browser }) => {
    for (const viewport of [
      { width: 320, height: 568 },
      { width: 375, height: 553 },
      { width: 430, height: 932 },
      { width: 768, height: 1024 },
      { width: 1280, height: 720 },
    ]) {
      const page = await (await browser.newContext({ viewport, locale })).newPage();
      await page.goto("/when/");
      await expect(page.locator(".wheel")).toBeVisible();
      await look(page);
      // the button that makes it is in sight without scrolling
      await expect(page.locator(".home-go .btn")).toBeInViewport({ ratio: 1 });
      await page.context().close();
    }
  });

for (const locale of ["zh-CN", "en-CA"])
  for (const larger of [false, true])
    test(`a call from the turntable, and the cities it asks for, fit every size, ${locale.slice(0, 2)}${larger ? ", text at 150%" : ""}`, async ({ browser, browserName }) => {
      const zh = locale === "zh-CN";
      for (const viewport of [
        { width: 320, height: 568 },
        { width: 375, height: 553 },
        { width: 390, height: 664 },
        { width: 430, height: 932 },
        { width: 844, height: 390 },
        { width: 1024, height: 700 },
      ]) {
        const page = await (await browser.newContext({ viewport, locale, timezoneId: "America/Vancouver", reducedMotion: "reduce" })).newPage();
        // the size of letters set in the browser (Chromium can be told it), which its media queries go by too; elsewhere the page's own
        if (larger && browserName === "chromium") await (await page.context().newCDPSession(page)).send("Page.setFontSizes", { fontSizes: { standard: 24, fixed: 20 } });
        else if (larger) await page.addInitScript(() => addEventListener("DOMContentLoaded", () => (document.documentElement.style.fontSize = "150%")));
        await page.goto("/when/");
        await page.locator(".wheel").getByRole("button", { name: zh ? "视频聊天" : "Video call" }).click();
        const chip = (name: string) => sheet(page).getByRole("button", { name, exact: true }).first();
        await look(page);
        const button = sheet(page).locator(".sheet-foot .btn");
        await expect(button).toBeInViewport({ ratio: 1 });
        for (const name of zh ? ["中国", "多伦多", "伦敦", "悉尼"] : ["China", "Toronto", "London", "Sydney"]) await chip(name).click();
        await sheet(page).getByRole("button", { name: zh ? "全部城市" : "All cities" }).click();
        await look(page);
        await expect(button).toBeInViewport({ ratio: 1 });
        await sheet(page).locator("input").fill(zh ? "中国" : "canada");
        await look(page);
        await sheet(page).locator("input").fill("");
        // five places in the line, which is beside the button or over it
        await sheet(page).locator("input").blur();
        await button.click();
        await expect(page.locator(".home-places")).toBeVisible();
        await look(page);
        // (a phone on its side scrolls down to it)
        if (viewport.height > 500) await expect(page.locator(".home-go .btn")).toBeInViewport({ ratio: 1 });
        await page.context().close();
      }
    });

test("on a wide screen the whole table is in sight, and no dish lies on another or on the days", async ({ browser }) => {
  for (const viewport of [
    { width: 900, height: 620 },
    { width: 1024, height: 700 },
    { width: 1280, height: 640 },
    { width: 1280, height: 720 },
    { width: 1440, height: 900 },
  ]) {
    const page = await (await browser.newContext({ viewport, reducedMotion: "reduce" })).newPage();
    await page.goto("/when/");
    await expect(page.locator(".wheel-dish")).toHaveCount(ACTIVITIES.length);
    const { gap, left, bottom, right } = await page.evaluate(() => {
      // (each is drawn turned: its middle and its size say where its rim is)
      const dishes = [...document.querySelectorAll<HTMLElement>(".wheel-dish")].map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: (el.offsetWidth / 2) * (el.getAttribute("aria-pressed") === "true" ? 1.2 : 1) };
      });
      const gaps = dishes.flatMap((a, i) => dishes.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r));
      return {
        gap: Math.min(...gaps),
        left: Math.min(...dishes.map((d) => d.x - d.r)),
        bottom: innerHeight - Math.max(...dishes.map((d) => d.y + d.r)),
        right: document.querySelector(".cal")!.getBoundingClientRect().left - Math.max(...dishes.map((d) => d.x + d.r)),
      };
    });
    const size = `${viewport.width} × ${viewport.height}`;
    expect(gap, size).toBeGreaterThan(2);
    for (const room of [left, bottom, right]) expect(room, size).toBeGreaterThan(8);
    await page.context().close();
  }
});

for (const locale of ["zh-CN", "en-CA"])
  test(`which days are asked about is over the button at once, on a small phone too, ${locale.slice(0, 2)}`, async ({ browser }) => {
    for (const who of ["new", "been here", "from the world clock", "with the phone", "with the phone, been here"])
      for (const viewport of [
        { width: 375, height: 553 },
        { width: 320, height: 568 },
      ]) {
        const been = who.endsWith("been here");
        const call = who.startsWith("with the phone");
        // (someone new is told how it goes in one line, and at 320 wide that has the place)
        if (who === "new" && viewport.width === 320) continue;
        // (the table doesn't come in turning: the key below is for the dish that ends up in front)
        const page = await (await browser.newContext({ viewport, locale, reducedMotion: "reduce" })).newPage();
        if (been) await page.addInitScript((day) => localStorage.setItem("when.recent", JSON.stringify([{ code: "zzzzzzzz", title: "周末火锅", mine: true, at: Date.now(), settled: day, seat: false }])), addDays(vancouverDay(Date.now()), 1));
        await page.goto(who === "from the world clock" ? "/when/?c=vancouver,china,toronto" : "/when");
        await expect(page.locator(".mine a")).toHaveCount(been ? 1 : 0);
        if (call) {
          await page.locator('.wheel-dish[aria-pressed="true"]').focus();
          await page.keyboard.press("ArrowLeft");
          await expect(page.locator(".home-places")).toBeVisible();
        }
        const button = (await page.locator(call || who === "from the world clock" ? ".home-places" : ".home-go .btn").boundingBox())!.y;
        for (const pick of await page.locator(".pick").all()) {
          const box = (await pick.boundingBox())!;
          expect(box.y + box.height, `${viewport.width} × ${viewport.height}, ${who}`).toBeLessThanOrEqual(button);
        }
        await page.context().close();
      }
  });

for (const manual of [false, true])
  test(`WeChat without a clipboard: ${manual ? "a field holds the words and the link, to press and copy" : "the old way of copying works, or the field is there"}`, async ({ browser, request }) => {
    const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:1"), 阿May: on(days, "eve:1") }, host: "Steve" });
    const page = await open(browser, p, "host", { userAgent: WECHAT });
    await page.addInitScript((forceManual) => {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
      if (forceManual) document.execCommand = () => false;
    }, manual);
    await page.reload();
    await page.getByRole("button", { name: "发到群里" }).click();
    await sheet(page).getByRole("button", { name: "复制，发到群里" }).click();
    const field = sheet(page).locator(".copy-manual textarea");
    const copied = sheet(page).getByRole("button", { name: "好了，去群里粘贴" });
    if (manual) await expect(field).toBeVisible();
    else await expect(field.or(copied)).toBeVisible();
    if (await field.isVisible()) {
      await expect(field).toHaveValue(new RegExp(`^「周末火锅」\\n[\\s\\S]+/when/${p.code}\\?from=friend$`));
      await expect(field).toHaveAttribute("readonly", "");
    }
  });

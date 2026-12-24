// Every screen at the sizes people really have, in both languages, with the browser's text as it is
// and half as large again: nothing wider than the phone, every button a thumb's size, no word
// running out of its column. And WeChat's old browser, which won't let a page copy.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { placesAt } from "../../src/engine";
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
  test(`which days are asked about is over the button at once, on a small phone too, ${locale.slice(0, 2)}`, async ({ browser }) => {
    for (const who of ["new", "been here", "from the world clock"])
      for (const viewport of [
        { width: 375, height: 553 },
        { width: 320, height: 568 },
      ]) {
        const been = who === "been here";
        // (someone new is told how it goes in one line, and at 320 wide that has the place)
        if (who === "new" && viewport.width === 320) continue;
        const page = await (await browser.newContext({ viewport, locale })).newPage();
        if (been) await page.addInitScript(() => localStorage.setItem("when.recent", JSON.stringify([{ code: "zzzzzzzz", title: "周末火锅", mine: true, at: Date.now(), settled: "2026-12-26", seat: false }])));
        await page.goto(who === "from the world clock" ? "/when/?c=vancouver,china,toronto" : "/when");
        await expect(page.locator(".mine a")).toHaveCount(been ? 1 : 0);
        const button = (await page.locator(who === "from the world clock" ? ".home-places" : ".home-go .btn").boundingBox())!.y;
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

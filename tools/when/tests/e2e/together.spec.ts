// 多人实时 (2026-12-02): on everyone's screen a time someone else has just changed rings, with their
// name on the first of theirs, and they sit down at the table; when the host sets the time, everyone
// who has the page open sees it turn into the ticket, and whoever is still filling in is told.
import { expect, test } from "@playwright/test";
import { shown } from "./says";
import { ahead, closePhones, edit, hero, on, open, plan, savedAs, sit, slot } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);

test("someone else's changes ring, with their name, and they sit down; one's own don't ring", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0,1"), 阿May: {} }, host: "Steve" });
  const host = await open(browser, p, "host");
  await expect(host.locator(".cell-ping")).toHaveCount(0);
  const seat = host.locator("svg.table .seat", { hasText: "May" });
  await expect(seat).not.toHaveAttribute("data-sits");

  const guest = await open(browser, p, "阿May");
  await edit(guest);
  await slot(guest, days[1], "eve").click();
  await slot(guest, days[2], "eve").click();
  await savedAs(request, p.code, "阿May", on(days, "eve:1,2"));
  // on the host's page: a ring on each, the name on the first, and they go
  await expect(slot(host, days[1], "eve").locator(".cell-ping span")).toHaveText("阿May");
  await expect(slot(host, days[2], "eve").locator(".cell-ping")).toHaveCount(1);
  await expect(host.locator(".cell-ping")).toHaveCount(0, { timeout: 6000 });
  // the best time is the second evening now, and she sits there
  await expect(hero(host)).toContainText(shown(days[1], "eve"));
  await expect(seat).toHaveAttribute("data-sits");
  // taking one back rings too
  await slot(guest, days[2], "eve").click();
  await expect(slot(host, days[2], "eve").locator(".cell-ping")).toHaveCount(1);
  // nobody's own taps ring on their own page
  await expect(guest.locator(".cell-ping")).toHaveCount(0);
});

test("someone who sits down is seen doing it: here now, then at the table", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0") }, host: "Steve", invited: ["Steve", "佳佳"] });
  const host = await open(browser, p, "host");
  const seat = host.locator("svg.table .seat", { hasText: "佳佳" });
  await expect(seat).not.toHaveAttribute("data-sits");
  // one answer alone makes no best time
  await expect(hero(host).locator(".hero-when")).toHaveText("等大家来坐");
  await expect(hero(host).locator(".hero-who")).toHaveText("再有一个人填，最合适的时间就写在这里");
  const guest = await open(browser, p);
  await slot(guest, days[0], "eve").click();
  await sit(guest, "佳佳");
  await expect(seat).toHaveAttribute("data-sits");
  await expect(hero(host)).toContainText("人齐了");
  await expect(hero(host)).toContainText("2 个人都能来");
  await expect(host.locator(".missing p")).toHaveText("名单上的人都填了");
});

test("the time set turns into the ticket for everyone who's looking; whoever is filling in is told, and keeps their place", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:1"), 阿May: on(days, "eve:1"), 小王: on(days, "eve:1") }, host: "Steve" });
  const [host, looking, filling] = [await open(browser, p, "host"), await open(browser, p, "阿May"), await open(browser, p, "小王")];
  await edit(filling);
  await slot(filling, days[4], "noon").click();
  await savedAs(request, p.code, "小王", on(days, "eve:1 noon:4"));

  await host.getByRole("button", { name: `就定${shown(days[1], "eve")}` }).click();
  for (const page of [host, looking]) {
    await expect(page.locator(".ticket")).toBeVisible();
    await expect(page.locator(".ticket h1")).toHaveText("周末火锅");
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  }
  // someone in the middle of filling in keeps their grid, and is told, with the way to the ticket
  await expect(filling.locator(".fill")).toBeVisible();
  await expect(filling.locator(".toast")).toContainText("定了：");
  await expect(filling.locator(".toast")).toContainText("晚上");
  await filling.locator(".toast button").click();
  await expect(filling.locator(".ticket")).toBeVisible();

  // opened again, a time already set is just there: nobody is told, and no paper flies
  await looking.reload();
  await expect(looking.locator(".ticket")).toBeVisible();
  await expect(looking.locator(".set-page")).not.toHaveAttribute("data-fresh", "");
  await expect(looking.locator(".toast")).toHaveCount(0);
  await expect(looking.locator(".ticket-paper > *")).toHaveCount(0);
});

// A computer or a tablet held sideways, from 900 wide (2026-12-21): my times on the left, the table on
// the right, and people get up and sit down as I paint. Narrower than that it is one screen at a time,
// as on a phone.
import { expect, test } from "@playwright/test";
import { shown } from "./says";
import { act, ahead, closePhones, hero, on, open, plan, savedAs, sheet, slot } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);
const COMPUTER = { viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false };

test("side by side: the table changes as I paint, before I've said who I am; my grid stays in sight", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:1"), 小王: on(days, "eve:1,3") }, host: "Steve" });
  const page = await open(browser, p, undefined, COMPUTER);
  const [mine, table] = [page.locator(".fill"), page.locator(".hero")];
  const [left, right] = [(await mine.boundingBox())!, (await table.boundingBox())!];
  expect(right.x).toBeGreaterThan(left.x + left.width);
  await expect(hero(page)).toContainText(shown(days[1], "eve"));
  await expect(hero(page)).toContainText("2 个人都能来");
  await expect(page.locator("svg.table .seat[data-sits] .seat-face")).toHaveCount(2);

  // painted, and I'm at the table: another evening suits all three now
  await mine.locator(`.cell[data-slot="${days[3]}:eve"]`).click();
  await expect(hero(page)).toContainText(shown(days[1], "eve"));
  await expect(page.locator("svg.table .seat-face[data-me]")).toHaveCount(1);
  await act(request, p, { do: "proxy", name: "爸爸", answers: on(days, "eve:3") });
  await expect(hero(page)).toContainText(shown(days[3], "eve"));
  await expect(page.locator("svg.table .seat[data-sits] .seat-face")).toHaveCount(3);

  // down through everyone's times, my grid is still there; and nothing is wider than the window
  await page.evaluate(() => scrollTo(0, 400));
  await expect(mine.locator(`.cell[data-slot="${days[3]}:eve"]`)).toBeInViewport({ ratio: 1 });
  const ready = mine.getByRole("button", { name: "填好了" });
  await expect(ready).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  // done, and who I am: both stay where they are
  await ready.click();
  await sheet(page).locator("input").fill("阿May");
  await sheet(page).getByRole("button", { name: "入座" }).click();
  await savedAs(request, p.code, "阿May", on(days, "eve:3"));
  await expect(mine).toBeVisible();
  await expect(table).toBeVisible();
  await expect(page.locator(".you")).toContainText("阿May");
});

test("more weeks than fit: my times scroll inside their side, and every way of filling in is there", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days: ahead(21), people: { Steve: on(days, "eve:1") }, host: "Steve" });
  const page = await open(browser, p, undefined, COMPUTER);
  for (const name of ["晚上都行", "周末都行", "全都行", "说一句"]) {
    const chip = (await page.locator(".fill").getByRole("button", { name }).boundingBox())!;
    expect(chip.height, name).toBeGreaterThanOrEqual(44);
  }
  await page.locator(".fill").getByRole("button", { name: "晚上都行" }).click();
  await expect(page.locator(".grid-fill .cell[data-mine=yes]")).toHaveCount(21);
  await page.locator(`.grid-fill .cell[data-slot="${ahead(21)[20]}:eve"]`).scrollIntoViewIfNeeded();
  await expect(page.locator(".fill").getByRole("button", { name: "填好了" })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("the time set: the ticket comes up on the right, and my times stay on the left", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:1"), 小王: on(days, "eve:1") }, host: "Steve" });
  const page = await open(browser, p, "host", COMPUTER);
  await page.getByRole("button", { name: `就定${shown(days[1], "eve")}` }).click();
  await expect(page.locator(".ticket")).toBeVisible();
  const [left, right] = [(await page.locator(".fill").boundingBox())!, (await page.locator(".ticket").boundingBox())!];
  expect(right.x).toBeGreaterThan(left.x + left.width);
  await page.locator(".fill").locator(`.cell[data-slot="${days[2]}:noon"]`).click();
  await savedAs(request, p.code, "Steve", on(days, "eve:1 noon:2"));
});

test("a tablet held upright is one screen at a time, the table large", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:1"), 小王: on(days, "eve:1") }, host: "Steve" });
  const page = await open(browser, p, "host", { viewport: { width: 768, height: 1024 } });
  await expect(page.locator(".fill")).toHaveCount(0);
  expect((await page.locator("svg.table").boundingBox())!.width).toBeGreaterThan(400);
  await expect(page.getByRole("button", { name: /^就定/ })).toBeInViewport({ ratio: 1 });
  // turned on its side, both
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.locator(".fill")).toBeVisible();
  await expect(page.locator(".hero")).toBeVisible();
  await expect(slot(page, days[1], "eve").first()).toBeVisible();
});

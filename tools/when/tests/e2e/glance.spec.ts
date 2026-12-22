// 一眼看全部日子 (2026-12-03): once more than two weeks are asked about, everyone's times open with them as
// a small calendar, as full as the grid's cells, the best time's day starred; a tap goes to the day.
import { expect, test } from "@playwright/test";
import { dayLabel } from "../../src/engine";
import { ahead, closePhones, on, open, plan, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});

test("three weeks: a calendar of the days, as full as the grid, and a tap goes to the day", async ({ browser, request }) => {
  const days = ahead(21);
  const p = await plan(request, "年前聚一聚", { days, people: { 老张: on(days, "eve:3,12"), 阿May: on(days, "eve:12") }, host: "老张" });
  const page = await open(browser, p, "阿May");
  const glance = page.locator(".glance");
  const cell = (i: number) => glance.getByRole("button", { name: new RegExp(`^${dayLabel(days[i], "zh")}，`) });
  await expect(glance.locator(".glance-day")).toHaveCount(21);
  await expect(cell(12)).toHaveAccessibleName(`${dayLabel(days[12], "zh")}，最多 2 人有空，最好的时间在这天`);
  await expect(cell(12)).toHaveAttribute("data-full", "");
  await expect(cell(12)).toHaveAttribute("data-best", "");
  const level = (i: number) => cell(i).locator(".cup").evaluate((el) => (el as HTMLElement).style.transform);
  expect(await level(12)).toBe("translateY(0%)");
  expect(await level(3)).toBe("translateY(50%)");
  expect(await level(5)).toBe("translateY(100%)");
  await expect(cell(5)).toHaveAccessibleName(`${dayLabel(days[5], "zh")}，还没人有空`);

  // a tap goes to the day's own column
  await cell(20).click();
  await expect(page.locator(`.grid-all [data-head="${days[20]}"]`)).toBeInViewport();

  // live: another yes fills it
  const zhang = (await stateOf(request, p.code)).people.find((x) => x.name === "老张")!;
  await request.post(`/when/api/e/${p.code}/me`, { headers: { "x-when-key": p.host }, data: { id: zhang.id, name: "老张", answers: on(days, "eve:3,12 noon:5") } });
  await expect.poll(() => level(5)).toBe("translateY(50%)");
});

test("two weeks or less, there's no calendar; in English it says so in English", async ({ browser, request }) => {
  const short = await plan(request, "周末火锅", { days: ahead(14), people: { 阿May: on(ahead(14), "eve:1") } });
  const page = await open(browser, short, "阿May");
  await expect(page.locator(".grid-all")).toBeVisible();
  await expect(page.locator(".glance")).toHaveCount(0);

  const long = await plan(request, "Long one", { days: ahead(16), people: { Kim: on(ahead(16), "eve:1") } });
  const en = await open(browser, long, "Kim", { locale: "en-CA" });
  await expect(en.locator(".glance-hint")).toHaveText("The fuller, the more can come. Tap a day to go to it.");
  await expect(en.locator(".glance-day")).toHaveCount(16);
});

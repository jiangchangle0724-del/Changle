// 一眼看全部日子 (2026-12-03): once more than two weeks are asked about, "everyone" opens with them as a
// small calendar in the grid's colors, the best time's day starred; a tap goes to the day's row.
import { expect, test } from "@playwright/test";
import { addDays, dayLabel, vancouverDay } from "../../src/engine";
import { at, cell, join, make, phone } from "./helpers";

test("three weeks: a calendar of the days, as bright as the grid, and a tap goes to the day", async ({ browser }) => {
  const today = vancouverDay(Date.now());
  const days = Array.from({ length: 21 }, (_, i) => addDays(today, i));
  const host = await phone(browser);
  const { url } = await make(host, "年前聚一聚", days);
  // both can make day 12's evening; only the host day 3's
  await join(host, url, "老张");
  await cell(host, at(12, "eve")).click();
  await cell(host, at(3, "eve")).click();
  const guest = await phone(browser);
  await join(guest, url, "阿May");
  await cell(guest, at(12, "eve")).click();
  await expect(guest.locator(".glance")).toHaveCount(0);

  await guest.getByRole("button", { name: "看大家" }).click();
  const glance = guest.locator(".glance");
  await expect(glance).toBeVisible();
  await expect(glance.locator(".glance-day")).toHaveCount(21);
  const day = (i: number) => glance.locator(".glance-day").nth(i);
  await expect(day(12)).toHaveAttribute("data-heat", "4");
  await expect(day(12)).toHaveAttribute("data-best", "");
  await expect(day(12)).toHaveAccessibleName(`${dayLabel(days[12], "zh")}，最多 2 人有空，最好的时间在这天`);
  await expect(day(3)).toHaveAttribute("data-heat", "2");
  await expect(day(5)).toHaveAttribute("data-heat", "0");
  await expect(day(5)).toHaveAccessibleName(`${dayLabel(days[5], "zh")}，还没人有空`);
  await expect(day(0)).toHaveAttribute("data-today", "");

  // a tap goes to the day's row, which lights up
  await day(20).click();
  const row = guest.locator(`.grid-row[data-day="${days[20]}"]`);
  await expect(row).toHaveAttribute("data-flash", "");
  await expect(row).toBeInViewport();

  // live: another yes on day 5 lights it
  await cell(host, at(5, "noon")).click();
  await expect(day(5)).toHaveAttribute("data-heat", "2");
});

test("two weeks or less, there's no calendar; in English it says so in English", async ({ browser }) => {
  const host = await phone(browser);
  const { url } = await make(host, "周末火锅");
  await host.getByRole("button", { name: "看大家" }).click();
  await expect(host.locator(".grid-all")).toBeVisible();
  await expect(host.locator(".glance")).toHaveCount(0);

  const today = vancouverDay(Date.now());
  const long = await make(
    host,
    "Long one",
    Array.from({ length: 16 }, (_, i) => addDays(today, i)),
  );
  const en = await phone(browser, { locale: "en-CA" });
  await en.goto(long.url);
  await en.getByRole("button", { name: "Everyone" }).click();
  await expect(en.locator(".glance-hint")).toHaveText("The brighter, the more can come. Tap a day to go to it.");
  await expect(en.locator(".glance-day")).toHaveCount(16);
});

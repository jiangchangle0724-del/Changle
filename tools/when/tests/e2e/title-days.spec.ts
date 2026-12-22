// 一句话选日子 (2026-12-03): a title that names days ("下周末去徒步", "Badminton before Jan 10") puts the
// plates there by itself; once the host has moved plates by hand, it only offers to.
import { expect, test } from "@playwright/test";
import { addDays, dayLabel, daysSaid, vancouverDay } from "../../src/engine";
import { phone, sheet, stateOf } from "./helpers";

const today = vancouverDay(Date.now());
const ctx = { days: Array.from({ length: 57 }, (_, i) => addDays(today, i)), grain: "day" as const, today };

test("a title that names days asks about just those", async ({ browser }) => {
  const page = await phone(browser);
  await page.goto("/when/");
  const lit = page.locator('.cal-day[aria-pressed="true"]');
  const named = daysSaid("下周末去徒步", ctx);
  expect(named).toHaveLength(2);
  await page.locator('input[name="title"]').fill("下周末去徒步");
  await expect.poll(() => lit.evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.day))).toEqual(named);
  await expect(page.locator(".home-offer")).toHaveCount(0);

  // plates moved by hand stay where they were put: other words only offer
  const first = page.locator(`.cal-day[data-day="${named[0]}"]`);
  await first.click();
  await expect(lit).toHaveCount(1);
  await page.locator('input[name="title"]').fill("下周末去徒步，再吃个饭");
  await page.waitForTimeout(600);
  await expect(lit).toHaveCount(1);
  await page.getByRole("button", { name: "只问标题里那几天" }).click();
  await expect(lit).toHaveCount(2);
  await expect(page.locator(".home-offer")).toHaveCount(0);

  await page.getByRole("button", { name: "发给朋友" }).click();
  await expect(sheet(page)).toBeVisible();
  expect((await stateOf(page.request, page.url().split("/").pop()!)).days).toEqual(named);
});

test("a date a few weeks off brings in the days up to it", async ({ browser }) => {
  const page = await phone(browser, { locale: "en-CA" });
  await page.goto("/when/");
  // three weeks from now: past the two weeks shown at first
  const by = addDays(today, 20);
  const words = `Badminton before ${new Date(`${by}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`;
  expect(daysSaid(words, ctx)).toHaveLength(21);
  await page.locator('input[name="title"]').fill(words);
  await expect(page.locator('.cal-day[aria-pressed="true"]')).toHaveCount(21);
  await expect(page.locator(`.cal-day[aria-label="${dayLabel(by, "en")}"]`)).toHaveAttribute("aria-pressed", "true");
});

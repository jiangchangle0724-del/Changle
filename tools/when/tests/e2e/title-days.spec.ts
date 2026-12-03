// 一句话选日子 (2026-12-03): a title that names days ("下周末去徒步", "12月20号前打羽毛球") offers to ask
// about just those, and they light up as they're taken.
import { expect, test } from "@playwright/test";
import { addDays, dayLabel, daysSaid, sayDays, vancouverDay } from "../../src/engine";
import { phone } from "./helpers";

const today = vancouverDay(Date.now());
const ahead = { days: Array.from({ length: 56 }, (_, i) => addDays(today, i)), grain: "day" as const, today };

test("a title that names days offers just those, and the gathering asks about them", async ({ browser }) => {
  const page = await phone(browser);
  await page.goto("/when/");
  const title = page.locator('input[name="title"]');
  const offer = page.locator(".title-days");
  // no days in it: nothing offered
  await title.fill("吃火锅");
  await expect(offer).toHaveCount(0);

  await title.fill("下周末去徒步");
  const named = daysSaid("下周末去徒步", ahead);
  expect(named).toHaveLength(2);
  await expect(offer).toContainText(sayDays(named, ahead, "zh"));
  await offer.locator(".link-btn").click();
  // taken: just those days are lit, one after another, and the offer goes
  await expect(offer).toHaveCount(0);
  await expect(page.locator('.cal-day[aria-pressed="true"]')).toHaveCount(named.length);
  for (const day of named) await expect(page.locator(`.cal-day[aria-label="${dayLabel(day, "zh")}"]`)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".cal-day[data-lit]")).toHaveCount(named.length);
  await expect(page.locator(".hint[aria-live]")).toContainText("2");

  await page.click('button[type="submit"]');
  await expect(page.locator(".admin-code")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".grid-row[data-weekend]")).toHaveCount(2);
});

test("a date a few weeks off brings in the days up to it", async ({ browser }) => {
  const page = await phone(browser);
  await page.goto("/when/");
  await page.click(".bar-lang");
  // three weeks from now: past the two weeks shown at first
  const by = addDays(today, 20);
  const words = `Badminton before ${new Date(`${by}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`;
  await page.locator('input[name="title"]').fill(words);
  const named = daysSaid(words, ahead);
  expect(named).toHaveLength(21);
  await expect(page.locator(".title-days")).toContainText("The title names days");
  await page.locator(".title-days .link-btn").click();
  await expect(page.locator('.cal-day[aria-pressed="true"]')).toHaveCount(21);
  await expect(page.locator(`.cal-day[aria-label="${dayLabel(by, "en")}"]`)).toHaveAttribute("aria-pressed", "true");
});

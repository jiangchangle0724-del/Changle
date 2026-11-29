// 照别的聚会填 (2026-11-29): what this phone filled in for another gathering, on the days both have,
// comes over with one tap, as Crab Fit brings over someone's answers from a recent event. Only the
// slots marked free or could-move there; nothing else changes, and it can be undone.
import { expect, test } from "@playwright/test";
import { at, cell, join, make, phone, saved } from "./helpers";

test("the slots filled in for another gathering come over, and can be taken back", async ({ browser }) => {
  const steve = await phone(browser);
  const first = await make(steve, "周五火锅");
  await join(steve, first.url, "Steve");
  await cell(steve, at(1, "eve")).click();
  await cell(steve, at(2, "eve")).click();
  await cell(steve, at(2, "eve")).click();
  await saved(steve);

  // a gathering opened on another phone isn't offered; nor is any on a phone that has none
  const other = await phone(browser);
  await other.goto(first.url);
  await expect(other.locator(".quick-copy")).toHaveCount(0);

  const second = await make(steve, "周末桌游");
  await expect(steve.locator(".quick-copy")).toHaveText("照别的聚会填");
  // a gathering already filled in on the same days: Steve's own row here, with one slot of its own
  await cell(steve, at(3, "noon")).click();
  await saved(steve);
  await steve.locator(".quick-copy").click();
  await expect(steve.locator(".copy-list button")).toHaveCount(1);
  await expect(steve.locator(".copy-list button b")).toHaveText("周五火锅");
  await expect(steve.locator(".copy-list button small")).toHaveText("能搬 2 格");
  await steve.locator(".copy-list button").click();
  await expect(steve.locator(".sheet")).toHaveCount(0);
  await expect(steve.locator(".toast")).toContainText("搬过来了。");
  await expect(cell(steve, at(1, "eve"))).toHaveAttribute("data-mine", "yes");
  await expect(cell(steve, at(2, "eve"))).toHaveAttribute("data-mine", "maybe");
  await expect(cell(steve, at(3, "noon")), "what was there stays").toHaveAttribute("data-mine", "yes");
  await saved(steve);

  // taken back: only what was there before
  await steve.locator(".toast button").click();
  await expect(cell(steve, at(1, "eve"))).toHaveAttribute("data-mine", "no");
  await expect(cell(steve, at(2, "eve"))).toHaveAttribute("data-mine", "no");
  await expect(cell(steve, at(3, "noon"))).toHaveAttribute("data-mine", "yes");
  await saved(steve);

  // after a reload the other gathering is still offered, and saving it really saved it
  await steve.locator(".quick-copy").click();
  await steve.locator(".copy-list button").click();
  await saved(steve);
  await steve.reload();
  await steve.locator(".seg button").first().click();
  await expect(cell(steve, at(1, "eve"))).toHaveAttribute("data-mine", "yes");
  expect(second.code).not.toBe(first.code);

  // in English
  await steve.click(".bar-lang");
  await steve.locator(".quick-copy").click();
  await expect(steve.locator(".copy-list button small")).toHaveText("2 slots to bring over");
});

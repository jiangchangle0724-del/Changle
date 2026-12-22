// 照别的聚会填 (2026-11-29): what this phone filled in for another gathering, on the days both have, comes
// over with one tap. Only the times marked there; nothing else changes, and it can be undone.
import { expect, test } from "@playwright/test";
import { ahead, become, edit, on, open, plan, said, savedAs, sheet, slot } from "./helpers";

test("the times filled in for another gathering come over, and can be taken back", async ({ browser, request }) => {
  const days = ahead(7);
  const first = await plan(request, "周五火锅", { days, people: { Steve: on(days, "eve:1 eve?:2") } });
  const second = await plan(request, "周末桌游", { days, people: { Steve: on(days, "noon:3") } });
  // a phone that has opened no other gathering isn't offered
  const other = await open(browser, first);
  await expect(other.getByRole("button", { name: "照别的聚会填" })).toHaveCount(0);

  const steve = await open(browser, first, "Steve");
  await become(steve, second, "Steve");
  await steve.goto(second.url);
  await edit(steve);
  await steve.getByRole("button", { name: "照别的聚会填" }).click();
  await expect(sheet(steve).locator(".row-btn")).toHaveText(["周五火锅能搬 2 格"]);
  await sheet(steve).locator(".row-btn").click();
  await expect(sheet(steve)).toHaveCount(0);
  await expect(slot(steve, days[1], "eve")).toHaveAttribute("data-mine", "yes");
  await expect(slot(steve, days[2], "eve")).toHaveAttribute("data-mine", "maybe");
  await expect(slot(steve, days[3], "noon"), "what was there stays").toHaveAttribute("data-mine", "yes");
  await savedAs(request, second.code, "Steve", on(days, "noon:3 eve:1 eve?:2"));

  // taken back: only what was there before
  await expect(said(steve)).toContainText("填了 2 格");
  await steve.getByRole("button", { name: "撤销" }).click();
  await savedAs(request, second.code, "Steve", on(days, "noon:3"));

  // in English
  await steve.click(".bar-lang");
  await steve.getByRole("button", { name: "Copy from another" }).click();
  await expect(sheet(steve).locator(".row-btn small")).toHaveText("2 times to bring over");
});

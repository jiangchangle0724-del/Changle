// 只看几个人 (2026-11-29): in "everyone", tapping names makes the grid count only those people, as
// Timeful (pick some respondents) and Crab Fit (pick a person) do; the best three still count all.
import { expect, test } from "@playwright/test";
import { at, cell, join, make, phone, saved } from "./helpers";

test("the grid counts only the people picked, and goes back to everyone", async ({ browser }) => {
  const host = await phone(browser);
  const { url } = await make(host, "周末火锅");
  await join(host, url, "Steve");
  await cell(host, at(0, "eve")).click();
  await saved(host);
  for (const [name, days] of [
    ["阿May", [0, 1]],
    ["小王", [1]],
  ] as const) {
    const guest = await phone(browser);
    await join(guest, url, name);
    for (const day of days) await cell(guest, at(day, "eve")).click();
    await saved(guest);
  }

  await host.locator(".seg button").nth(1).click();
  await expect(cell(host, at(0, "eve")).locator("b")).toHaveText("2");
  await expect(cell(host, at(1, "eve")).locator("b")).toHaveText("2");
  await expect(host.locator(".cell-rank")).not.toHaveCount(0);

  await host.locator(".only-open").click();
  await expect(host.locator(".only .quick button")).toHaveText(["Steve", "阿May", "小王"]);
  await expect(host.locator(".seg + .hint")).toHaveText("点名字，格子上只算这几个人。");
  // nobody picked yet: still everyone's
  await expect(cell(host, at(0, "eve")).locator("b")).toHaveText("2");

  await host.locator(".only .quick button", { hasText: "阿May" }).click();
  await expect(host.locator(".only .quick button", { hasText: "阿May" })).toHaveAttribute("aria-pressed", "true");
  await expect(host.locator(".seg + .hint")).toHaveText("格子上只算点亮的 1 个人；最佳前三还是算大家的。");
  await expect(cell(host, at(0, "eve")).locator("b")).toHaveText("1");
  await expect(cell(host, at(1, "eve")).locator("b")).toHaveText("1");
  await expect(cell(host, at(0, "eve"))).toHaveAttribute("aria-label", /1 个人里 1 个有空$/);
  await expect(host.locator(".cell-rank"), "the best three's numbers go while some are picked").toHaveCount(0);
  await expect(host.locator(".best li")).toHaveCount(2);

  await host.locator(".only .quick button", { hasText: "小王" }).click();
  await expect(cell(host, at(0, "eve")).locator("b")).toHaveText("1");
  await expect(cell(host, at(1, "eve")).locator("b")).toHaveText("2");
  await expect(cell(host, at(1, "eve"))).toHaveAttribute("data-heat", "4");

  // back to everyone
  await host.locator(".only .link-btn").click();
  await expect(host.locator(".only")).toHaveCount(0);
  await expect(cell(host, at(0, "eve")).locator("b")).toHaveText("2");
  await expect(host.locator(".cell-rank")).not.toHaveCount(0);

  // in English
  await host.click(".bar-lang");
  await host.locator(".only-open").click();
  await expect(host.locator(".seg + .hint")).toHaveText("Tap names to count only those people on the grid.");
  await host.locator(".only .quick button", { hasText: "Steve" }).click();
  await expect(host.locator(".seg + .hint")).toHaveText("The grid counts only the 1 lit up; the best three still count everyone.");
  await expect(host.locator(".only .link-btn")).toHaveText("Everyone");
});

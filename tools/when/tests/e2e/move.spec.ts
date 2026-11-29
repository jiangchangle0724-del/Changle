// 换手机也能改 (2026-11-29): someone who filled in on one phone (or in WeChat) carries on editing the
// same row on another phone (or in Safari) with a link of their own, as Rallly's personal links and
// Crab Fit's name-and-password let people do. The link carries the key after "#k=", which the page
// takes off the address at once.
import { expect, test, type Page } from "@playwright/test";
import { at, catchCopies, cell, copied, join, make, phone, saved } from "./helpers";

/** The link "edit on another phone" copies, on this phone. */
async function myLink(page: Page): Promise<string> {
  await page.locator(".you-tools button", { hasText: "换手机也能改" }).click();
  await expect(page.locator(".sheet .qr")).toBeVisible();
  await page.locator(".sheet button", { hasText: "复制我的链接" }).click();
  const link = (await copied(page)) ?? "";
  await page.click(".sheet .icon-btn");
  return link;
}

const names = (page: Page) => page.locator(".people .person b");

test("another phone carries on with the same row, and the key leaves the address", async ({ browser }) => {
  const host = await phone(browser);
  const { url } = await make(host, "周末火锅");
  const first = await phone(browser);
  await catchCopies(first);
  await join(first, url, "阿May");
  await cell(first, at(0, "eve")).click();
  await saved(first);
  const link = await myLink(first);
  expect(link).toMatch(new RegExp(`^${url.replace(/[.?*+^$()[\]\\]/g, "\\$&")}#k=[A-Za-z0-9_-]{43}$`));

  // a second phone with no key of its own for the gathering: it simply edits 阿May's row
  const second = await phone(browser);
  await second.goto(link);
  await expect(second.locator(".toast")).toHaveText("这部手机接着改「阿May」填的");
  expect(new URL(second.url()).hash, "the key is off the address").toBe("");
  await expect(second.locator(".you b")).toHaveText("阿May");
  await second.locator(".seg button").first().click();
  await expect(cell(second, at(0, "eve"))).toHaveAttribute("data-mine", "yes");
  await cell(second, at(1, "eve")).click();
  await saved(second);
  // the same row everywhere: still one 阿May, now with two slots, on the first phone without reloading
  await expect(names(host)).toHaveText(["阿May"]);
  await expect(cell(first, at(1, "eve"))).toHaveAttribute("data-mine", "yes");
  // and the first phone still edits it too
  await cell(first, at(2, "eve")).click();
  await saved(first);
  await expect(host.locator(".people .person small").last()).toHaveText("3 格");
});

test("a phone with a row of its own asks first; a host's phone keeps its own; a link with nobody's row changes nothing", async ({ browser }) => {
  const host = await phone(browser);
  await catchCopies(host);
  const { url } = await make(host, "周末火锅");
  await join(host, url, "Steve");
  await cell(host, at(0, "eve")).click();
  await saved(host);

  const may = await phone(browser);
  await catchCopies(may);
  await join(may, url, "阿May");
  await cell(may, at(1, "eve")).click();
  await saved(may);
  const link = await myLink(may);

  // a phone that already filled in, as someone else: it asks, and staying changes nothing
  const other = await phone(browser);
  await join(other, url, "May 的 iPad");
  await cell(other, at(2, "eve")).click();
  await saved(other);
  await other.goto(link);
  await expect(other.locator(".sheet h2")).toHaveText("改谁填的？");
  await other.locator(".sheet button", { hasText: "还是「May 的 iPad」" }).click();
  await expect(other.locator(".you b")).toHaveText("May 的 iPad");
  // asked again, it takes 阿May's row: the page and its live line go on with that key
  await other.goto(link);
  await other.locator(".sheet button", { hasText: "改「阿May」填的" }).click();
  await expect(other.locator(".toast")).toHaveText("这部手机接着改「阿May」填的");
  await expect(other.locator(".you b")).toHaveText("阿May");
  await other.locator(".seg button").first().click();
  await cell(other, at(3, "eve")).click();
  await saved(other);
  await expect(cell(may, at(3, "eve"))).toHaveAttribute("data-mine", "yes");
  // and its live line listens as 阿May: a tap on her first phone shows up here without reloading
  await cell(may, at(4, "eve")).click();
  await saved(may);
  await expect(cell(other, at(4, "eve"))).toHaveAttribute("data-mine", "yes");

  // the host's phone opening 阿May's link stays the host's, with its own row
  await host.goto(link);
  await expect(host.locator(".toast")).toHaveText("这部手机是管这个聚会的，没换");
  await expect(host.locator(".you b")).toHaveText("Steve");
  await expect(host.locator(".panel-title", { hasText: "发起人" })).toBeVisible();

  // a link with a key nobody filled in with, or a broken one: nothing changes
  const nobody = await phone(browser);
  await nobody.goto(`${url}#k=${"A".repeat(43)}`);
  await expect(nobody.locator(".toast")).toHaveText("这条链接里没有谁填的，照旧");
  await nobody.goto(`${url}#k=broken`);
  await expect(nobody.locator(".event-head h1")).toHaveText("周末火锅");
  expect(new URL(nobody.url()).hash).toBe("");

  // the host's own link says it runs the gathering too; in English as well
  await host.locator(".you-tools button", { hasText: "换手机也能改" }).click();
  await expect(host.locator(".sheet .note")).toContainText("还能管这个聚会");
  await host.click(".sheet .icon-btn");
  await host.click(".bar-lang");
  await host.locator(".you-tools button", { hasText: "Edit on another phone" }).click();
  await expect(host.locator(".sheet .note")).toContainText("run the gathering");
});

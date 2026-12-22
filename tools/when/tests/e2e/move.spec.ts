// 换手机也能改 (2026-11-29): someone who filled in on one phone (or in WeChat) goes on editing the same
// row on another phone (or in Safari) with a link of their own. The link carries the key after "#k=",
// which the page takes off the address at once.
import { expect, test, type Page } from "@playwright/test";
import { ahead, catchCopies, closePhones, closeSheet, copied, edit, manage, on, open, phone, plan, savedAs, sheet, slot, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);

/** The link "edit on another phone" copies, on this phone: from my name, on my times. */
async function myLink(page: Page): Promise<string> {
  await edit(page);
  await page.locator(".you").click();
  await sheet(page).getByRole("button", { name: "换手机也能改" }).click();
  await expect(sheet(page).locator(".qr")).toBeVisible();
  await sheet(page).getByRole("button", { name: "复制我的链接" }).click();
  await expect.poll(() => copied(page)).toContain("#k=");
  const link = (await copied(page))!;
  await closeSheet(page);
  return link;
}
const whoIam = (page: Page) => page.locator(".person", { hasText: "你" }).locator("b");

test("another phone goes on with the same row, and the key leaves the address", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { 阿May: on(days, "eve:0") } });
  const first = await phone(browser);
  await catchCopies(first);
  await first.addInitScript(([code, key]) => localStorage.setItem(`when.k.${code}`, key), [p.code, p.keys["阿May"]] as const);
  await first.goto(p.url);
  const link = await myLink(first);
  expect(link).toMatch(new RegExp(`/when/${p.code}#k=[A-Za-z0-9_-]{43}$`));

  // a second phone with no key of its own for the gathering: it simply edits 阿May's row
  const second = await phone(browser);
  await second.goto(link);
  await expect(second.locator(".toast")).toHaveText("这部手机接着改「阿May」填的");
  expect(new URL(second.url()).hash, "the key is off the address").toBe("");
  await expect(whoIam(second)).toHaveText("阿May");
  await edit(second);
  await expect(slot(second, days[0], "eve")).toHaveAttribute("data-mine", "yes");
  await slot(second, days[1], "eve").click();
  await savedAs(request, p.code, "阿May", on(days, "eve:0,1"));
  // the same row everywhere, on the first phone without reloading; and that one still edits it too
  await expect(slot(first, days[1], "eve")).toHaveAttribute("data-mine", "yes");
  await slot(first, days[2], "eve").click();
  await savedAs(request, p.code, "阿May", on(days, "eve:0-2"));
  expect((await stateOf(request, p.code)).people).toHaveLength(1);
});

test("a phone with a row of its own asks first; a host's phone keeps its own; a link with nobody's row changes nothing", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 阿May: on(days, "eve:1"), "May 的 iPad": on(days, "eve:2") }, host: "Steve" });
  const link = `${p.url}#k=${p.keys["阿May"]}`;

  // a phone that already filled in, as someone else: it asks, and staying changes nothing
  const other = await open(browser, p, "May 的 iPad");
  await other.goto(link);
  await expect(sheet(other).locator("h2")).toHaveText("改谁填的？");
  await sheet(other).getByRole("button", { name: "还是「May 的 iPad」" }).click();
  await expect(whoIam(other)).toHaveText("May 的 iPad");
  // asked again, it takes 阿May's row: the page and its live line go on with that key
  await other.goto(link);
  await sheet(other).getByRole("button", { name: "改「阿May」填的" }).click();
  await expect(other.locator(".toast")).toHaveText("这部手机接着改「阿May」填的");
  await expect(whoIam(other)).toHaveText("阿May");
  await edit(other);
  await slot(other, days[3], "eve").click();
  await savedAs(request, p.code, "阿May", on(days, "eve:1,3"));
  // and its live line listens as 阿May: a change from her first phone shows up here without reloading
  const may = (await stateOf(request, p.code)).people.find((x) => x.name === "阿May")!;
  await request.post(`/when/api/e/${p.code}/me`, { headers: { "x-when-key": p.keys["阿May"] }, data: { id: may.id, name: "阿May", answers: on(days, "eve:1,3,4") } });
  await expect(slot(other, days[4], "eve")).toHaveAttribute("data-mine", "yes");

  // the host's phone opening 阿May's link stays the host's, with its own row
  const host = await open(browser, p, "host");
  await host.goto(link);
  await expect(host.locator(".toast")).toHaveText("这部手机是管这个聚会的，没换");
  await expect(whoIam(host)).toHaveText("Steve");
  await expect(host.getByRole("button", { name: "管理", exact: true })).toBeVisible();

  // a link with a key nobody filled in with, or a broken one: nothing changes
  const nobody = await phone(browser);
  await nobody.goto(`${p.url}#k=${"A".repeat(43)}`);
  await expect(nobody.locator(".toast")).toHaveText("这条链接里没有谁填的，照旧");
  await nobody.goto(`${p.url}#k=broken`);
  await expect(nobody.locator(".head h1")).toHaveText("周末火锅");
  expect(new URL(nobody.url()).hash).toBe("");

  // the host's own link says it runs the gathering too; in English as well
  await manage(host, /^在别的手机上管理/);
  await expect(sheet(host).locator(".note")).toContainText("还能管这个聚会");
  await closeSheet(host);
  await host.click(".bar-lang");
  await manage(host, /^Run it from another phone/);
  await expect(sheet(host).locator(".note")).toContainText("run the gathering");
});

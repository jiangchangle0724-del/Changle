// 连你一共几个人: the host says how many there will be, that many chairs go round the table, and the
// page knows when everyone's in (2026-12-22).
import { expect, test, type Page } from "@playwright/test";
import { act, ahead, closePhones, closeSheet, done, fits, hero, manage, on, open, plan, said, sheet, slot, stateOf, thumbs } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);
const chairs = (page: Page) => page.locator(".hero .seat-chair");
const missing = (page: Page) => page.locator(".missing p");

test("the host says how many: the chairs go round, people take them, and the last one in is asked to call the host", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { 佳佳: on(days, "eve:2") }, host: "佳佳" });
  const host = await open(browser, p, "host");
  await expect(chairs(host)).toHaveCount(0);
  await expect(host.locator(".hero .stool"), "six places while nobody knows").toHaveCount(5);
  await hero(host).getByRole("button", { name: "连你一共几个人？" }).click();
  await sheet(host).getByRole("button", { name: "4", exact: true }).click();
  await expect(sheet(host)).toHaveCount(0);
  await expect(chairs(host)).toHaveCount(3);
  await expect(host.locator(".hero .stool")).toHaveCount(0);
  await expect(hero(host)).toContainText("还差 3 个人");

  // a guest sees the free chairs, takes one, and the words for the group say how many are left
  const guest = await open(browser, p);
  await slot(guest, days[2], "eve").click();
  await done(guest).click();
  await sheet(guest).locator('input[type="text"]').fill("老王");
  await sheet(guest).getByRole("button", { name: "入座" }).click();
  for (const page of [host, guest]) {
    await expect(chairs(page)).toHaveCount(2);
    await expect(missing(page)).toHaveText("还差 2 个人");
    await expect(page).toHaveTitle("周末火锅 · 2 个人填好了，还差 2 个");
  }
  await expect(said(guest)).toHaveText("你坐下了等发起人定时间");
  await guest.locator(".missing").getByRole("button", { name: "催一下" }).click();
  await expect(sheet(guest).locator(".words-text")).toContainText("2. 老王\n还差 2 个\n现在最合适");
  await closeSheet(guest);

  // the last chairs are taken: everyone's in
  for (const [i, name] of ["小北", "阿May"].entries()) await request.post(`/when/api/e/${p.code}/me`, { headers: { "x-when-key": String(i).repeat(43) }, data: { name, answers: on(days, "eve:2") } });
  for (const page of [host, guest]) {
    await expect(chairs(page)).toHaveCount(0);
    await expect(missing(page)).toHaveText("4 个人都填了");
    await expect(hero(page)).toContainText("人齐了");
    await expect(page).toHaveTitle("周末火锅 · 大家都填好了");
  }
  await expect(said(guest)).toHaveText("大家都填好了叫发起人来定时间");
});

test("asked again under the table once two have answered; changed, taken back, or written as names behind 管理", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { 佳佳: on(days, "eve:2"), 老王: on(days, "eve:2"), 小北: on(days, "eve:2") }, host: "佳佳" });
  const host = await open(browser, p, "host");
  await expect(missing(host)).toHaveText("3 个人填好了");
  await host.locator(".missing").getByRole("button", { name: "一共几个？" }).click();
  await expect(sheet(host).locator(".counts button").first(), "no fewer chairs than people").toHaveText("3");
  await sheet(host).getByRole("button", { name: "6", exact: true }).click();
  await expect(missing(host)).toHaveText("还差 3 个人");

  await host.getByRole("button", { name: "管理", exact: true }).click();
  await expect(sheet(host).getByRole("button", { name: /^要请谁/ })).toContainText("一共 6 个人");
  await sheet(host).getByRole("button", { name: /^要请谁/ }).click();
  await expect(sheet(host).locator('.counts [aria-pressed="true"]')).toHaveText("6");
  await sheet(host).getByRole("button", { name: "不数人数" }).click();
  await expect(missing(host)).toHaveText("3 个人填好了");
  expect((await stateOf(request, p.code)).seats).toBe(0);

  // names say it better: they're a tap away, and go before the number
  await host.locator(".missing").getByRole("button", { name: "一共几个？" }).click();
  await sheet(host).getByRole("button", { name: "5", exact: true }).click();
  await manage(host, /^要请谁/);
  await sheet(host).getByRole("button", { name: "写名字，还看得到差谁" }).click();
  await sheet(host).locator("textarea").fill("佳佳、老王、小北、阿May");
  await sheet(host).getByRole("button", { name: "存好" }).click();
  await expect(missing(host)).toHaveText("还差 1 个：阿May");
  await expect(chairs(host)).toHaveCount(0);

  // and the other way: nothing written yet, only how many
  const q = await plan(request, "打麻将", { days, people: { 佳佳: on(days, "eve:2") }, host: "佳佳" });
  const other = await open(browser, q, "host");
  await manage(other, /^要请谁/);
  await sheet(other).getByRole("button", { name: "不写名字，只说几个人" }).click();
  await expect(sheet(other).locator(".counts")).toBeVisible();
});

test("坐满就自动定: the last one sits down, and the time sets itself on every page", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { 佳佳: on(days, "eve:2 noon:4"), 老王: on(days, "eve:2") }, host: "佳佳" });
  await act(request, p, { do: "edit", seats: 3 });
  const host = await open(browser, p, "host");
  const auto = host.getByRole("switch", { name: /^坐满就自动定/ });
  await expect(auto).toHaveAttribute("aria-checked", "false");
  await auto.click();
  await expect(auto).toHaveAttribute("aria-checked", "true");
  // whoever is waiting knows what happens next, and so does the group
  const wang = await open(browser, p, "老王");
  await expect(said(wang)).toHaveText("你坐下了坐满就自动定时间");
  await expect(wang.getByRole("switch")).toHaveCount(0);
  await done(wang).click();
  await expect(sheet(wang).locator(".words-text")).toContainText("还差 1 个，坐满就自动定时间");
  await closeSheet(wang);

  const last = await open(browser, p);
  await slot(last, days[2], "eve").click();
  await done(last).click();
  await sheet(last).locator('input[type="text"]').fill("小北");
  await sheet(last).getByRole("button", { name: "入座" }).click();
  // seen at the table first, then the ticket, with nothing to dismiss
  await expect(last.locator(".hero .seat[data-sits] .seat-name", { hasText: "小北" })).toBeVisible();
  for (const page of [last, wang, host]) {
    await expect(page.locator(".ticket")).toBeVisible();
    await expect(page.locator(".ticket-who")).toContainText("3 个人都能来");
  }
  await expect(last.locator(".toast")).toHaveCount(0);
  expect((await stateOf(request, p.code)).settled).toMatchObject({ day: days[2], part: "eve" });

  // the host can still choose again, and then it's theirs to set
  await host.getByRole("button", { name: "重新选时间" }).click();
  await expect(hero(host)).toContainText("人齐了");
  expect(await stateOf(request, p.code)).toMatchObject({ settled: null, auto: false });
});

test("having said how many, or who, the host is offered it in one tap; not when it's on already, nor over a sheet", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { 佳佳: on(days, "eve:2") }, host: "佳佳" });
  const host = await open(browser, p, "host");
  const toast = host.locator(".toast");
  await hero(host).getByRole("button", { name: "连你一共几个人？" }).click();
  await sheet(host).getByRole("button", { name: "5", exact: true }).click();
  await expect(toast).toContainText("一共 5 个人");
  await toast.getByRole("button", { name: "坐满就自动定" }).click();
  await expect(toast).toHaveText("坐满就自动定时间");
  await expect(host.getByRole("switch", { name: /^坐满就自动定/ })).toHaveAttribute("aria-checked", "true");
  await expect(toast).toHaveCount(0);
  // on already: nothing to offer
  await manage(host, "要请谁");
  await sheet(host).getByRole("button", { name: "3", exact: true }).click();
  await expect(chairs(host)).toHaveCount(2);
  await host.waitForTimeout(1500);
  await expect(toast).toHaveCount(0);

  // names say it as well, and a sheet opened meanwhile isn't talked over
  await act(request, p, { do: "edit", auto: false, seats: 0 });
  await manage(host, "要请谁");
  await sheet(host).locator("textarea").fill("佳佳、老王、小北");
  await sheet(host).getByRole("button", { name: "存好" }).click();
  await host.getByRole("button", { name: "管理" }).click();
  await host.waitForTimeout(1500);
  await expect(toast).toHaveCount(0);
  await closeSheet(host);
  await manage(host, "要请谁");
  await sheet(host).getByRole("button", { name: "存好" }).click();
  await expect(toast).toContainText("3 个名字");
  await expect(toast.getByRole("button", { name: "坐满就自动定" })).toBeVisible();
});

test("the one chair left is whoever's looking: a host who hasn't filled in is told so, and can", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { 老王: on(days, "eve:2"), 小北: on(days, "eve:2") } });
  await act(request, p, { do: "edit", seats: 3 });
  const host = await open(browser, p, "host");
  await host.getByRole("button", { name: "看大家的" }).first().click();
  await expect(missing(host)).toHaveText("就差你了");
  await host.locator(".missing").getByRole("button", { name: "填我的时间" }).click();
  await expect(host.locator(".fill")).toBeVisible();
  // the others see one chair free, as ever
  await expect(missing(await open(browser, p, "老王"))).toHaveText("还差 1 个人");
});

test("a guest isn't asked how many; once the time is set, the ticket says how many haven't said", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { 佳佳: on(days, "eve:2"), 老王: on(days, "eve:2") }, host: "佳佳" });
  const guest = await open(browser, p, "老王");
  await expect(missing(guest)).toHaveText("2 个人填好了");
  await expect(guest.getByRole("button", { name: /一共几个/ })).toHaveCount(0);
  await act(request, p, { do: "edit", seats: 5 });
  await expect(missing(guest)).toHaveText("还差 3 个人");
  await act(request, p, { do: "settle", slot: `${days[2]}:eve` });
  await expect(guest.locator(".ticket-who")).toContainText("还有 3 个没说");
  await guest.getByRole("button", { name: "发到群里" }).click();
  await expect(sheet(guest).locator(".words-text")).toContainText("还没说的朋友，来的话点链接说一声。");
});

test("on a wide screen whoever paints without a name yet is on a chair already, and the count waits for the name", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { 佳佳: on(days, "eve:2"), 老王: on(days, "eve:2") }, host: "佳佳" });
  await act(request, p, { do: "edit", seats: 5 });
  const guest = await open(browser, p, undefined, { viewport: { width: 1280, height: 800 } });
  await expect(chairs(guest)).toHaveCount(3);
  await guest.locator(`.fill .cell[data-slot="${days[2]}:eve"]`).click();
  await expect(chairs(guest)).toHaveCount(2);
  await expect(guest.locator(".hero .seat[data-sits] .seat-face")).toHaveCount(3);
  await expect(missing(guest)).toHaveText("还差 3 个人");
});

for (const [locale, size] of [
  ["zh-CN", "100%"],
  ["en-CA", "150%"],
] as const)
  test(`the question, the numbers and a table of twenty fit the narrowest phone, ${locale.slice(0, 2)}, text at ${size}`, async ({ browser, request }) => {
    const p = await plan(request, "Hot pot 周末火锅", { days, people: { Jia: on(days, "eve:2") }, host: "Jia" });
    const host = await open(browser, p, "host", { viewport: { width: 320, height: 568 }, locale });
    await host.addInitScript((text) => addEventListener("DOMContentLoaded", () => (document.documentElement.style.fontSize = text)), size);
    await host.reload();
    const look = async () => {
      await fits(host);
      await thumbs(host);
    };
    await expect(host.locator(".hero-ask")).toBeVisible();
    await look();
    await host.locator(".hero-ask").click();
    await expect(sheet(host)).toBeVisible();
    await look();
    await sheet(host).getByRole("button", { name: "20", exact: true }).click();
    await expect(chairs(host)).toHaveCount(19);
    await look();
  });

// 到点就自动定: with a deadline and the switch on, the best time so far is set when the deadline
// comes, whoever never answered (2026-12-22).
import { expect, test } from "@playwright/test";
import { act, ahead, closePhones, closeSheet, done, fits, hero, manage, on, open, plan, said, sheet, stateOf, thumbs } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);

test("a table that may never fill: the host adds a deadline from under the switch, and everyone is told when it sets itself", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { 佳佳: on(days, "eve:2 noon:4"), 老王: on(days, "eve:2") }, host: "佳佳" });
  await act(request, p, { do: "edit", seats: 4 });
  const host = await open(browser, p, "host");
  const auto = host.getByRole("switch", { name: /^坐满就自动定/ });
  const add = host.getByRole("button", { name: "怕有人一直不填？加个截止时间" });
  await expect(add, "only once it's waiting for everyone").toHaveCount(0);
  await auto.click();
  await add.click();
  await sheet(host).getByRole("button", { name: /^明晚/ }).click();
  await expect(sheet(host)).toHaveCount(0);
  await expect(host.locator(".toast")).toHaveText("明天 20:00 自动定时间");
  await expect(auto).toContainText("明天 20:00 还没坐满，就定最合适的");
  await expect(add).toHaveCount(0);
  await thumbs(host);
  await fits(host);

  // whoever has filled in, whoever hasn't, and the group's words
  const wang = await open(browser, p, "老王");
  await expect(said(wang)).toHaveText("你坐下了最晚明天 20:00 自动定");
  await done(wang).click();
  await expect(sheet(wang).locator(".words-text")).toContainText(/还差 2 个，坐满就自动定时间\n[^]*最晚 \d+月\d+日 周. 20:00 自动定时间，在那之前填好。\n/);
  await closeSheet(wang);
  const late = await open(browser, p);
  await expect(late.locator(".meta")).toContainText("明天 20:00 自动定时间");
  expect(await stateOf(request, p.code)).toMatchObject({ settled: null, auto: true, seats: 4 });
});

test("a deadline behind 管理 offers it in one tap; when it comes, every page turns into the ticket, and the link says so", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { 佳佳: on(days, "eve:2 noon:4"), 老王: on(days, "eve:2"), 小北: on(days, "noon:5") }, host: "佳佳" });
  const host = await open(browser, p, "host");
  await expect(host.getByRole("switch"), "nothing to wait for yet").toHaveCount(0);
  await manage(host, "截止时间");
  await sheet(host).getByRole("button", { name: /^明晚/ }).click();
  await expect(host.locator(".toast")).toContainText("明天 20:00 截止");
  const auto = host.getByRole("switch", { name: /^到点就自动定/ });
  await expect(auto).toHaveAttribute("aria-checked", "false");
  await host.locator(".toast").getByRole("button", { name: "到点就自动定" }).click();
  await expect(host.locator(".toast")).toHaveText("明天 20:00 自动定时间");
  await expect(auto).toHaveAttribute("aria-checked", "true");
  await expect(auto).toContainText("明天 20:00 定下当时最合适的");

  // the deadline comes while two pages are open; the one who can't come is still counted
  const guest = await open(browser, p, "老王");
  await expect(hero(guest)).toContainText("3 个人里 2 个有空");
  await act(request, p, { do: "edit", deadline: Date.now() + 2500 });
  for (const page of [host, guest]) {
    await expect(page.locator(".ticket")).toBeVisible({ timeout: 20_000 });
    await expect(page.locator(".ticket-who")).toContainText("3 个人里 2 个有空");
  }
  expect(await stateOf(request, p.code)).toMatchObject({ settled: { day: days[2], part: "eve" } });
  expect(await (await request.get(`/when/${p.code}`)).text(), "what the link says in a chat").toContain("时间定了");
});

test("everyone's in and free at the same time: a deadline is only a deadline, the button sets it", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { 佳佳: on(days, "eve:2"), 老王: on(days, "eve:2") }, host: "佳佳" });
  await act(request, p, { do: "edit", seats: 2 });
  const host = await open(browser, p, "host");
  await expect(hero(host)).toContainText("人齐了");
  await manage(host, "截止时间");
  await sheet(host).getByRole("button", { name: /^明晚/ }).click();
  await expect(host.locator(".toast")).toHaveText("明天 20:00 截止");
  await expect(host.getByRole("switch")).toHaveCount(0);
  expect(await stateOf(request, p.code)).toMatchObject({ settled: null, auto: false });
  // one of them can't after all: now there is something to wait for
  await request.post(`/when/api/e/${p.code}/me`, { headers: { "x-when-key": p.keys["老王"] }, data: { name: "老王", answers: on(days, "noon:4") } });
  await expect(host.getByRole("switch", { name: /^到点就自动定/ })).toHaveAttribute("aria-checked", "false");
});

test("nobody has the page open: the time is set all the same, by the first look at the latest", async ({ request }) => {
  const p = await plan(request, "周末火锅", { days, people: { 佳佳: on(days, "eve:2"), 老王: on(days, "eve:2") }, host: "佳佳" });
  const due = Date.now() + 1500;
  await act(request, p, { do: "edit", seats: 5, auto: true, deadline: due });
  expect((await stateOf(request, p.code)).settled).toBeNull();
  await new Promise((go) => setTimeout(go, 3000));
  const { settled } = await stateOf(request, p.code);
  expect(settled).toMatchObject({ day: days[2], part: "eve" });
  expect(settled!.at - due, "by its own clock, not when somebody looked").toBeLessThan(1000);
});
